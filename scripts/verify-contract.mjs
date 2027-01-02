import { createRequire } from "node:module";
import dns from "node:dns";
import fs from "node:fs";
import https from "node:https";
import net from "node:net";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const DEFAULT_TIMEOUT_MS = 10000;
const MAX_RESPONSE_BYTES = 1048576;
const MAX_SCHEMA_BYTES = 1048576;
const MAX_CONFIG_BYTES = 65536;
const CONFIG_FILENAME = "verify-contract.config.json";
const REQUIRED_AJV_VERSION = "8.20.0";
const UTF8_BOM = Buffer.from([0xef, 0xbb, 0xbf]);
const ALLOWED_CONFIG_FIELDS = new Set(["expectedStatus", "responseHeaders"]);
const PROHIBITED_EXPECTED_STATUSES = new Set([300, 301, 302, 303, 307, 308]);
const SENSITIVE_RESPONSE_HEADERS = Object.freeze([
  "authorization",
  "proxy-authorization",
  "cookie",
  "set-cookie",
  "www-authenticate",
  "proxy-authenticate",
  "x-api-key",
  "api-key",
  "x-auth-token",
  "x-csrf-token",
]);

const MESSAGES = Object.freeze({
  INVALID_URL: "The URL is not valid.",
  HTTPS_REQUIRED: "Only HTTPS URLs are supported.",
  SSRF_BLOCKED: "The target address is not allowed.",
  DNS_LOOKUP_FAILED: "The host could not be resolved.",
  REDIRECT_BLOCKED: "Redirects are not allowed.",
  TIMEOUT: "The request timed out.",
  RESPONSE_TOO_LARGE: "The response is larger than 1 MiB.",
  CONNECTION_FAILED: "The connection failed.",
  REQUEST_FAILED: "The HTTP request failed.",
  TLS_FAILED: "The TLS certificate could not be verified.",
  NODE_UNSUPPORTED: "Node.js 18 or newer is required.",
  AJV_MISSING: "ajv@8.20.0 is not installed in this project's node_modules. Install it with: npm install ajv@8.20.0",
  AJV_VERSION: "Installed ajv is not 8.20.0. Install ajv@8.20.0 in the project root: npm install ajv@8.20.0",
  AJV_PATH: "AJV must be installed in this project's own node_modules. A copy from another directory cannot be used. Install it with: npm install ajv@8.20.0",
  CONTENT_TYPE: "The Content-Type is not application/json.",
  CONFIG_INVALID: "The configuration file is not valid.",
  INVALID_JSON: "The response body is not valid JSON.",
  FILE_READ: "The schema file could not be read.",
  INVALID_SCHEMA_JSON: "The schema file is not valid JSON.",
  SCHEMA_NOT_OBJECT: "The schema document is not a JSON object.",
  UNSUPPORTED_DRAFT: "The schema draft is not supported.",
  EXTERNAL_REF: "External schema references are not supported.",
  UNRESOLVED_REF: "A local schema reference could not be resolved.",
  AJV_COMPILE: "The schema is not compatible with the verifier.",
});

const TLS_FAILURE_CODES = new Set([
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "UNABLE_TO_GET_ISSUER_CERT",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "CERT_HAS_EXPIRED",
  "CERT_NOT_YET_VALID",
  "CERT_SIGNATURE_FAILURE",
  "CERT_REVOKED",
  "ERR_TLS_CERT_ALTNAME_INVALID",
  "ERR_TLS_CERT_ALTNAME_FORMAT",
]);

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const DRAFT_07 = "http://json-schema.org/draft-07/schema#";
const DRAFT_2019_09 = "https://json-schema.org/draft/2019-09/schema";
const DRAFT_2020_12 = "https://json-schema.org/draft/2020-12/schema";
const ADMITTED_DRAFTS = new Set([DRAFT_07, DRAFT_2019_09, DRAFT_2020_12]);
const SENSITIVE_QUERY_KEYS = new Set([
  "api_key", "apikey", "api-key", "x-api-key", "key", "access_token", "token",
  "password", "passwd", "pwd", "secret", "auth", "authorization", "bearer",
  "signature", "sig", "jwt", "session", "cookie", "credential", "client_secret",
]);

const blockedAddresses = new net.BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24],
  ["224.0.0.0", 4], ["240.0.0.0", 4],
]) {
  blockedAddresses.addSubnet(address, prefix, "ipv4");
}
for (const [address, prefix] of [
  ["::", 128], ["::1", 128], ["::", 96], ["64:ff9b::", 96], ["64:ff9b:1::", 48],
  ["100::", 64], ["2001::", 32], ["2001:db8::", 32], ["2002::", 16], ["fc00::", 7],
  ["fe80::", 10], ["fec0::", 10], ["ff00::", 8],
]) {
  blockedAddresses.addSubnet(address, prefix, "ipv6");
}

function addressType(ip) {
  const kind = net.isIP(ip);
  if (kind === 4) return "ipv4";
  if (kind === 6) return "ipv6";
  return "";
}

function isBlockedAddress(ip) {
  const type = addressType(ip);
  if (!type) return true;
  return blockedAddresses.check(ip, type);
}

function contained(parentReal, childReal) {
  const relative = path.relative(parentReal, childReal);
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative));
}

function boundedTimeout(value) {
  if (!Number.isInteger(value) || value <= 0) return DEFAULT_TIMEOUT_MS;
  return Math.min(value, DEFAULT_TIMEOUT_MS);
}

function boundedBytes(value) {
  if (!Number.isInteger(value) || value <= 0) return MAX_RESPONSE_BYTES;
  return Math.min(value, MAX_RESPONSE_BYTES);
}

function nodeIsSupported() {
  const major = Number.parseInt(process.versions.node, 10);
  return Number.isInteger(major) && major >= 18;
}

function hostnameFromUrl(url) {
  let hostname = url.hostname;
  if (hostname.startsWith("[") && hostname.endsWith("]")) hostname = hostname.slice(1, -1);
  while (hostname.endsWith(".")) hostname = hostname.slice(0, -1);
  return hostname;
}

function isBlockedHostname(hostname) {
  const name = hostname.toLowerCase();
  return name === "localhost" || name === "localhost.localdomain" || name === "metadata.google.internal" || name === "metadata.goog" || name.endsWith(".localhost");
}

function isSensitiveQueryKey(key) {
  return SENSITIVE_QUERY_KEYS.has(String(key).toLowerCase());
}

function redactParamString(raw) {
  if (!raw || !raw.includes("=")) return raw;
  const params = new URLSearchParams(raw);
  let changed = false;
  for (const key of [...new Set(params.keys())]) {
    if (isSensitiveQueryKey(key)) {
      params.set(key, "REDACTED");
      changed = true;
    }
  }
  return changed ? params.toString() : raw;
}

function redactHash(hash) {
  if (!hash) return hash;
  const body = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!body.includes("=")) return hash.startsWith("#") ? hash : `#${body}`;
  const redactedBody = body.split("?").map((part) => redactParamString(part)).join("?");
  return `#${redactedBody}`;
}

function redactUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    return "[invalid-url]";
  }
  url.username = "";
  url.password = "";
  for (const key of [...url.searchParams.keys()]) {
    if (isSensitiveQueryKey(key)) url.searchParams.set(key, "REDACTED");
  }
  url.hash = redactHash(url.hash);
  return url.toString();
}

function dependencyFailure(code) {
  return { ok: false, code, message: MESSAGES[code] };
}

function loadAjv() {
  const projectRoot = path.resolve(process.cwd());
  let projectReal;
  try {
    projectReal = fs.realpathSync(projectRoot);
  } catch {
    return dependencyFailure("AJV_MISSING");
  }
  const packageJson = path.join(projectRoot, "package.json");
  const nodeModulesPath = path.join(projectRoot, "node_modules");
  const ajvPath = path.join(nodeModulesPath, "ajv");
  const manifestPath = path.join(ajvPath, "package.json");
  if (!fs.existsSync(packageJson) || !fs.existsSync(manifestPath)) {
    return dependencyFailure("AJV_MISSING");
  }
  let nodeModulesReal;
  let ajvReal;
  try {
    nodeModulesReal = fs.realpathSync(nodeModulesPath);
    ajvReal = fs.realpathSync(ajvPath);
  } catch {
    return dependencyFailure("AJV_MISSING");
  }
  if (!contained(projectReal, nodeModulesReal) || !contained(nodeModulesReal, ajvReal)) {
    return dependencyFailure("AJV_PATH");
  }
  let manifestVersion;
  try {
    manifestVersion = JSON.parse(fs.readFileSync(manifestPath, "utf8")).version;
  } catch {
    return dependencyFailure("AJV_MISSING");
  }
  if (manifestVersion !== REQUIRED_AJV_VERSION) {
    return { ok: false, code: "AJV_VERSION", message: MESSAGES.AJV_VERSION, version: manifestVersion };
  }
  try {
    const require = createRequire(packageJson);
    const resolvedReal = fs.realpathSync(require.resolve("ajv"));
    if (!contained(ajvReal, resolvedReal)) return dependencyFailure("AJV_PATH");
    const resolved2019 = fs.realpathSync(require.resolve("ajv/dist/2019"));
    const resolved2020 = fs.realpathSync(require.resolve("ajv/dist/2020"));
    const resolvedAnchor = fs.realpathSync(require.resolve("ajv/dist/compile/resolve"));
    if (!contained(ajvReal, resolved2019) || !contained(ajvReal, resolved2020) || !contained(ajvReal, resolvedAnchor)) {
      return dependencyFailure("AJV_PATH");
    }
    const loadedVersion = require("ajv/package.json").version;
    if (loadedVersion !== REQUIRED_AJV_VERSION) {
      return { ok: false, code: "AJV_VERSION", message: MESSAGES.AJV_VERSION, version: loadedVersion, resolved: resolvedReal };
    }
    const Ajv = require("ajv");
    const Ajv2019 = require("ajv/dist/2019");
    const Ajv2020 = require("ajv/dist/2020");
    const anchorResolve = require("ajv/dist/compile/resolve");
    if (typeof Ajv !== "function" || typeof Ajv2019 !== "function" || typeof Ajv2020 !== "function") {
      return dependencyFailure("AJV_MISSING");
    }
    if (
      typeof anchorResolve.getSchemaRefs !== "function"
      || typeof anchorResolve.normalizeId !== "function"
      || typeof anchorResolve.getFullPath !== "function"
    ) {
      return dependencyFailure("AJV_MISSING");
    }
    return {
      ok: true,
      Ajv,
      Ajv2019,
      Ajv2020,
      anchorResolve,
      version: loadedVersion,
      resolved: resolvedReal,
      realpath: resolvedReal,
    };
  } catch {
    return dependencyFailure("AJV_MISSING");
  }
}

function schemaError(code) {
  return { code, message: MESSAGES[code] };
}

function hasExternalRef(value, seen, depth) {
  if (!value || typeof value !== "object") return false;
  if (depth > 40 || seen.has(value)) return false;
  seen.add(value);
  if (Array.isArray(value)) return value.some((item) => hasExternalRef(item, seen, depth + 1));
  if (typeof value.$ref === "string" && !value.$ref.startsWith("#")) return true;
  return Object.values(value).some((item) => hasExternalRef(item, seen, depth + 1));
}

const E2_CONSTRUCTS = Object.freeze([
  "$dynamicRef",
  "$dynamicAnchor",
  "$recursiveRef",
  "$recursiveAnchor",
]);

const SCHEMA_VALUE_KEYWORDS = new Set([
  "additionalItems",
  "additionalProperties",
  "unevaluatedItems",
  "unevaluatedProperties",
  "contains",
  "propertyNames",
  "not",
  "if",
  "then",
  "else",
  "contentSchema",
  "items",
]);

const SCHEMA_ARRAY_KEYWORDS = new Set([
  "allOf",
  "anyOf",
  "oneOf",
  "prefixItems",
]);

const SCHEMA_MAP_KEYWORDS = new Set([
  "$defs",
  "definitions",
  "properties",
  "patternProperties",
  "dependentSchemas",
  "dependencies",
]);

function isSchemaObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function supportsE2Isolation(draft) {
  return draft === DRAFT_2019_09 || draft === DRAFT_2020_12;
}

function enqueueSchema(stack, value, depth) {
  if (isSchemaObject(value)) stack.push({ schema: value, depth });
}

const APPROVED_E2_KEYWORDS = Object.freeze({
  [DRAFT_2020_12]: Object.freeze(["$dynamicRef", "$dynamicAnchor"]),
  [DRAFT_2019_09]: Object.freeze(["$recursiveRef", "$recursiveAnchor"]),
});

function emptyE2Compatibility() {
  return { recognizedApproved: [], unapproved: [] };
}

function enqueueNestedSchemas(stack, schema, depth) {
  const nextDepth = depth + 1;
  for (const [key, value] of Object.entries(schema)) {
    if (SCHEMA_VALUE_KEYWORDS.has(key)) {
      if (Array.isArray(value)) {
        for (const item of value) enqueueSchema(stack, item, nextDepth);
      } else {
        enqueueSchema(stack, value, nextDepth);
      }
      continue;
    }
    if (SCHEMA_ARRAY_KEYWORDS.has(key) && Array.isArray(value)) {
      for (const item of value) enqueueSchema(stack, item, nextDepth);
      continue;
    }
    if (SCHEMA_MAP_KEYWORDS.has(key) && isSchemaObject(value)) {
      for (const nested of Object.values(value)) {
        if (key === "dependencies" && Array.isArray(nested)) continue;
        enqueueSchema(stack, nested, nextDepth);
      }
    }
  }
}

function emptyE2Scan() {
  return { keywords: [], references: [], anchors: [] };
}

const E2_INTERNAL = Object.freeze({
  LOCAL_TARGET_PRESENT: "LOCAL_TARGET_PRESENT",
  MISSING_LOCAL_TARGET: "MISSING_LOCAL_TARGET",
  EXTERNAL_HTTPS: "EXTERNAL_HTTPS",
  FILE_FORM: "FILE_FORM",
  NON_HTTPS_EXTERNAL: "NON_HTTPS_EXTERNAL",
  INVALID_REFERENCE_VALUE: "INVALID_REFERENCE_VALUE",
  NON_HASH_RECURSIVE_REF: "NON_HASH_RECURSIVE_REF",
});

function uriReferenceScheme(value) {
  const match = /^([A-Za-z][A-Za-z0-9+.-]*):/.exec(value);
  return match ? match[1].toLowerCase() : null;
}

function decodePointerToken(token) {
  return token.replace(/~1/g, "/").replace(/~0/g, "~");
}

function decodeUriFragment(fragment) {
  try {
    return decodeURIComponent(fragment);
  } catch {
    return null;
  }
}

function jsonPointerExists(document, pointer) {
  if (pointer === "") return true;
  if (!pointer.startsWith("/")) return false;
  let current = document;
  const seen = new Set();
  for (const rawToken of pointer.slice(1).split("/")) {
    if (current === null || typeof current !== "object") return false;
    if (seen.has(current)) return true;
    seen.add(current);
    const token = decodePointerToken(rawToken);
    if (Array.isArray(current)) {
      if (!/^(0|[1-9][0-9]*)$/.test(token)) return false;
      const index = Number(token);
      if (index >= current.length) return false;
      current = current[index];
      continue;
    }
    if (!Object.prototype.hasOwnProperty.call(current, token)) return false;
    current = current[token];
  }
  return true;
}

function classifyDynamicRef(value, schema, localAnchors) {
  if (typeof value !== "string") return E2_INTERNAL.INVALID_REFERENCE_VALUE;
  if (value === "") return E2_INTERNAL.LOCAL_TARGET_PRESENT;
  if (value.startsWith("#")) {
    const fragment = decodeUriFragment(value.slice(1));
    if (fragment === null) return E2_INTERNAL.INVALID_REFERENCE_VALUE;
    if (fragment === "") return E2_INTERNAL.LOCAL_TARGET_PRESENT;
    if (fragment.startsWith("/")) {
      return jsonPointerExists(schema, fragment)
        ? E2_INTERNAL.LOCAL_TARGET_PRESENT
        : E2_INTERNAL.MISSING_LOCAL_TARGET;
    }
    return localAnchors.has(fragment)
      ? E2_INTERNAL.LOCAL_TARGET_PRESENT
      : E2_INTERNAL.MISSING_LOCAL_TARGET;
  }
  const scheme = uriReferenceScheme(value);
  if (scheme === "https") return E2_INTERNAL.EXTERNAL_HTTPS;
  if (scheme) return E2_INTERNAL.NON_HTTPS_EXTERNAL;
  return E2_INTERNAL.FILE_FORM;
}

function classifyRecursiveRef(value) {
  return value === "#" ? E2_INTERNAL.LOCAL_TARGET_PRESENT : E2_INTERNAL.NON_HASH_RECURSIVE_REF;
}

function classifyE2Reference(keyword, value, schema, localAnchors) {
  if (keyword === "$recursiveRef") return classifyRecursiveRef(value);
  return classifyDynamicRef(value, schema, localAnchors);
}

function scanE2KeywordsAndReferencesInternal(schema) {
  const result = emptyE2Scan();
  if (!isSchemaObject(schema)) return result;
  const found = new Set();
  const localAnchors = new Set();
  const seen = new Set();
  const stack = [{ schema, depth: 0 }];
  while (stack.length > 0) {
    const { schema: current, depth } = stack.pop();
    if (!isSchemaObject(current) || seen.has(current)) continue;
    seen.add(current);
    if (typeof current.$anchor === "string") localAnchors.add(current.$anchor);
    if (typeof current.$dynamicAnchor === "string") localAnchors.add(current.$dynamicAnchor);
    for (const keyword of E2_CONSTRUCTS) {
      if (!Object.prototype.hasOwnProperty.call(current, keyword)) continue;
      found.add(keyword);
      const value = current[keyword];
      if (keyword === "$dynamicRef" || keyword === "$recursiveRef") {
        result.references.push({ keyword, value, depth });
      } else {
        result.anchors.push({ keyword, value });
      }
    }
    enqueueNestedSchemas(stack, current, depth);
  }
  result.keywords = E2_CONSTRUCTS.filter((keyword) => found.has(keyword));
  result.references = result.references.map((entry) => ({
    ...entry,
    classification: classifyE2Reference(entry.keyword, entry.value, schema, localAnchors),
  }));
  return result;
}

export function scanE2KeywordsAndReferences(schema) {
  const result = scanE2KeywordsAndReferencesInternal(schema);
  return {
    keywords: result.keywords,
    anchors: result.anchors,
    references: result.references.map(({ keyword, value, classification }) => ({
      keyword,
      value,
      classification,
    })),
  };
}

function hasAcS107ExternalDynamicRef(draft, schema) {
  if (draft !== DRAFT_2020_12) return false;
  return scanE2KeywordsAndReferencesInternal(schema).references.some((entry) => (
    entry.keyword === "$dynamicRef"
    && entry.depth <= 40
    && (entry.classification === E2_INTERNAL.EXTERNAL_HTTPS || entry.classification === E2_INTERNAL.FILE_FORM)
  ));
}

function hasAcS110MissingLocalDynamicRef(draft, schema) {
  if (draft !== DRAFT_2020_12) return false;
  return scanE2KeywordsAndReferencesInternal(schema).references.some((entry) => (
    entry.keyword === "$dynamicRef"
    && entry.classification === E2_INTERNAL.MISSING_LOCAL_TARGET
  ));
}

function collectE2Constructs(schema) {
  return new Set(scanE2KeywordsAndReferences(schema).keywords);
}

function classifyE2Compatibility(draft, schema) {
  const found = collectE2Constructs(schema);
  const approved = new Set(APPROVED_E2_KEYWORDS[draft] || []);
  const recognizedApproved = [];
  const unapproved = [];
  for (const keyword of E2_CONSTRUCTS) {
    if (!found.has(keyword)) continue;
    if (approved.has(keyword)) recognizedApproved.push(keyword);
    else unapproved.push(keyword);
  }
  return { recognizedApproved, unapproved };
}

function hasE2Construct(schema) {
  return collectE2Constructs(schema).size > 0;
}

function failedSchema(status, code, draft, e2Compatibility = emptyE2Compatibility()) {
  return {
    status,
    source: "explicit",
    draft,
    schemaValid: false,
    ajvCompatible: false,
    errors: [schemaError(code)],
    warnings: [],
    confirmed: false,
    validate: null,
    e2Compatibility,
  };
}

function compilerForDraft(draft, loaded) {
  if (draft === DRAFT_2019_09) return loaded.Ajv2019;
  if (draft === DRAFT_2020_12) return loaded.Ajv2020;
  return loaded.Ajv;
}

const STANDARD_ANCHOR = /^[a-z_][-a-z0-9._]*$/i;

function supportsStandardAnchor(draft) {
  return draft === DRAFT_2019_09 || draft === DRAFT_2020_12;
}

function schemasConflict(left, right) {
  return left !== undefined && left !== right;
}

function registerRootAnchor(ajv, resolveApi, schema, baseId, localRefs) {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) return;
  const anchor = schema.$anchor;
  if (typeof anchor !== "string") return;
  if (!STANDARD_ANCHOR.test(anchor)) throw new Error(`invalid anchor "${anchor}"`);
  const { schemaId, uriResolver } = ajv.opts;
  const schId = resolveApi.normalizeId(schema[schemaId] || baseId);
  const pathPrefix = resolveApi.getFullPath(uriResolver, schId, false);
  let ref = `#${anchor}`;
  if (schId) ref = resolveApi.normalizeId(uriResolver.resolve(schId, ref));
  if (schemasConflict(localRefs[ref], schema)) {
    throw new Error(`reference "${ref}" resolves to more than one schema`);
  }
  const existing = ajv.refs[ref];
  if (typeof existing === "string" && existing !== pathPrefix) {
    throw new Error(`reference "${ref}" resolves to more than one schema`);
  }
  if (existing && typeof existing === "object" && schemasConflict(existing.schema, schema)) {
    throw new Error(`reference "${ref}" resolves to more than one schema`);
  }
  // Root anchors with $id resolve to an absolute URI. Store the root schema in
  // localRefs under that same key so AJV can wrap it as a SchemaEnv. A path
  // prefix alone is not a JSON Pointer and would not resolve to the root.
  localRefs[ref] = schema;
}

function compileWithRootAnchorRegistration(ajv, schema, resolveApi) {
  const originalGetSchemaRefs = resolveApi.getSchemaRefs;
  resolveApi.getSchemaRefs = function patchedGetSchemaRefs(sch, baseId) {
    const localRefs = originalGetSchemaRefs.call(this, sch, baseId);
    registerRootAnchor(this, resolveApi, sch, baseId, localRefs);
    return localRefs;
  };
  try {
    return ajv.compile(schema);
  } finally {
    resolveApi.getSchemaRefs = originalGetSchemaRefs;
  }
}

function prepareSchema(schemaPath, loaded) {
  let text;
  try {
    const stat = fs.statSync(schemaPath);
    if (!stat.isFile() || stat.size > MAX_SCHEMA_BYTES) return failedSchema("ERROR", "FILE_READ", null);
    text = fs.readFileSync(schemaPath, "utf8");
  } catch {
    return failedSchema("ERROR", "FILE_READ", null);
  }
  let schema;
  try {
    schema = JSON.parse(text);
  } catch {
    return failedSchema("INVALID", "INVALID_SCHEMA_JSON", null);
  }
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) {
    return failedSchema("INVALID", "SCHEMA_NOT_OBJECT", null);
  }
  const declared = typeof schema.$schema === "string" ? schema.$schema : null;
  const warnings = [];
  let draft = declared;
  if (!declared) {
    draft = DRAFT_07;
    warnings.push({ code: "DRAFT_NOT_DECLARED", message: "The schema does not declare a draft. draft-07 is assumed." });
  } else if (!ADMITTED_DRAFTS.has(declared)) {
    return { ...failedSchema("UNSUPPORTED", "UNSUPPORTED_DRAFT", draft), warnings };
  }
  if (hasExternalRef(schema, new Set(), 0)) {
    return { ...failedSchema("UNSUPPORTED", "EXTERNAL_REF", draft), warnings };
  }
  const e2Compatibility = classifyE2Compatibility(draft, schema);
  if (e2Compatibility.unapproved.length > 0) {
    return { ...failedSchema("INVALID", "AJV_COMPILE", draft, e2Compatibility), warnings };
  }
  if (hasAcS107ExternalDynamicRef(draft, schema)) {
    return { ...failedSchema("UNSUPPORTED", "EXTERNAL_REF", draft), warnings };
  }
  if (hasAcS110MissingLocalDynamicRef(draft, schema)) {
    return { ...failedSchema("INVALID", "UNRESOLVED_REF", draft, e2Compatibility), warnings };
  }
  if (supportsE2Isolation(draft) && hasE2Construct(schema)) {
    return { ...failedSchema("INVALID", "AJV_COMPILE", draft, e2Compatibility), warnings };
  }
  let before;
  try {
    before = JSON.stringify(schema);
  } catch {
    return { ...failedSchema("INVALID", "AJV_COMPILE", draft, e2Compatibility), warnings };
  }
  try {
    const Compiler = compilerForDraft(draft, loaded);
    const ajv = new Compiler({ strict: true, allErrors: true });
    const prepared = structuredClone(schema);
    let validate;
    if (supportsStandardAnchor(draft)) {
      ajv.addKeyword("$anchor");
      validate = compileWithRootAnchorRegistration(ajv, prepared, loaded.anchorResolve);
    } else {
      validate = ajv.compile(prepared);
    }
    if (JSON.stringify(schema) !== before) return failedSchema("INVALID", "AJV_COMPILE", draft, e2Compatibility);
    return {
      status: "READY",
      source: "explicit",
      draft,
      schemaValid: true,
      ajvCompatible: true,
      errors: [],
      warnings,
      confirmed: false,
      validate,
      e2Compatibility,
    };
  } catch (error) {
    const unresolved = error instanceof Error && /can(?:'t|not) resolve reference/i.test(error.message);
    return { ...failedSchema("INVALID", unresolved ? "UNRESOLVED_REF" : "AJV_COMPILE", draft, e2Compatibility), warnings };
  }
}

function publicContract(prepared) {
  return {
    status: prepared.status,
    source: prepared.source,
    draft: prepared.draft,
    schemaValid: prepared.schemaValid,
    ajvCompatible: prepared.ajvCompatible,
    errors: prepared.errors,
    warnings: prepared.warnings,
    confirmed: false,
    e2Compatibility: prepared.e2Compatibility || emptyE2Compatibility(),
  };
}

function withDeadline(promise, timeoutMs) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error("timeout");
      error.code = "ETIMEOUT";
      reject(error);
    }, timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function evaluateTarget(rawUrl, timeoutMs) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    return { ok: false, code: "INVALID_URL" };
  }
  if (url.username || url.password) return { ok: false, code: "INVALID_URL" };
  if (url.protocol === "http:") return { ok: false, code: "HTTPS_REQUIRED" };
  if (url.protocol !== "https:") return { ok: false, code: "INVALID_URL" };
  const hostname = hostnameFromUrl(url);
  if (!hostname) return { ok: false, code: "INVALID_URL" };
  const ipType = addressType(hostname);
  if (ipType) {
    if (isBlockedAddress(hostname)) return { ok: false, code: "SSRF_BLOCKED" };
    return { ok: true, url, hostname, addresses: [{ address: hostname, family: ipType === "ipv6" ? 6 : 4 }] };
  }
  if (isBlockedHostname(hostname) || !hostname.includes(".")) {
    return { ok: false, code: isBlockedHostname(hostname) ? "SSRF_BLOCKED" : "INVALID_URL" };
  }
  let records;
  try {
    records = await withDeadline(dns.promises.lookup(hostname, { all: true, verbatim: true }), timeoutMs);
  } catch {
    return { ok: false, code: "DNS_LOOKUP_FAILED" };
  }
  if (!Array.isArray(records) || records.length === 0) return { ok: false, code: "DNS_LOOKUP_FAILED" };
  const addresses = [];
  for (const record of records) {
    const family = record.family === 6 ? 6 : record.family === 4 ? 4 : 0;
    if (!family || isBlockedAddress(record.address)) return { ok: false, code: "SSRF_BLOCKED" };
    addresses.push({ address: record.address, family });
  }
  return { ok: true, url, hostname, addresses };
}

function headerValue(value) {
  if (Array.isArray(value)) return value[0] || "";
  return typeof value === "string" ? value : "";
}

function httpStatusMessage(actualStatus, expectedStatus) {
  return `The HTTP status is ${actualStatus}; the expected status is ${expectedStatus}.`;
}

function configFailure() {
  return { ok: false, code: "CONFIG_INVALID", message: MESSAGES.CONFIG_INVALID };
}

function collectRawHeaderValues(rawHeaders, configuredName) {
  const wanted = String(configuredName).toLowerCase();
  const values = [];
  if (!Array.isArray(rawHeaders)) return values;
  for (let index = 0; index < rawHeaders.length; index += 2) {
    const name = rawHeaders[index];
    if (typeof name === "string" && name.toLowerCase() === wanted) {
      const value = rawHeaders[index + 1];
      values.push(typeof value === "string" ? value : "");
    }
  }
  return values;
}

function headerAssertionError(name, category) {
  if (category === "missing") {
    return { code: "RESPONSE_HEADER", message: `Response header ${name} is missing.` };
  }
  if (category === "multi") {
    return { code: "RESPONSE_HEADER", message: `Response header ${name} has multiple values.` };
  }
  return { code: "RESPONSE_HEADER", message: `Response header ${name} does not match expected value.` };
}

function evaluateHeaderAssertions(rawHeaders, assertions) {
  const errors = [];
  for (const assertion of assertions) {
    const values = collectRawHeaderValues(rawHeaders, assertion.name);
    if (values.length === 0) {
      errors.push(headerAssertionError(assertion.name, "missing"));
      continue;
    }
    if (values.length === 1) {
      if (values[0] !== assertion.value) errors.push(headerAssertionError(assertion.name, "mismatch"));
      continue;
    }
    if (assertion.name.toLowerCase() === "set-cookie") {
      if (!values.some((value) => value === assertion.value)) {
        errors.push(headerAssertionError(assertion.name, "mismatch"));
      }
      continue;
    }
    errors.push(headerAssertionError(assertion.name, "multi"));
  }
  return errors;
}

function findCaseMismatchedConfigName(cwd) {
  let entries;
  try {
    entries = fs.readdirSync(cwd);
  } catch {
    return null;
  }
  const expected = CONFIG_FILENAME.toLowerCase();
  return entries.find((entry) => entry.toLowerCase() === expected && entry !== CONFIG_FILENAME) || null;
}

function admitConfigDocument(document) {
  if (!document || typeof document !== "object" || Array.isArray(document)) return configFailure();
  for (const key of Object.keys(document)) {
    if (!ALLOWED_CONFIG_FIELDS.has(key)) return configFailure();
  }
  let expectedStatus = 200;
  if (Object.prototype.hasOwnProperty.call(document, "expectedStatus")) {
    const value = document.expectedStatus;
    if (!Number.isInteger(value) || value < 200 || value > 599 || PROHIBITED_EXPECTED_STATUSES.has(value)) {
      return configFailure();
    }
    expectedStatus = value;
  }
  let responseHeaders = [];
  if (Object.prototype.hasOwnProperty.call(document, "responseHeaders")) {
    const entries = document.responseHeaders;
    if (!Array.isArray(entries)) return configFailure();
    const seen = new Set();
    for (const entry of entries) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) return configFailure();
      const keys = Object.keys(entry);
      if (keys.length !== 2 || !keys.includes("name") || !keys.includes("value")) return configFailure();
      if (typeof entry.name !== "string" || typeof entry.value !== "string") return configFailure();
      if (entry.name.length === 0 || entry.value.length === 0) return configFailure();
      const normalized = entry.name.toLowerCase();
      if (seen.has(normalized)) return configFailure();
      seen.add(normalized);
      responseHeaders.push({ name: entry.name, value: entry.value });
    }
  }
  return { ok: true, expectedStatus, responseHeaders };
}

function loadRuntimeConfig(cwd = process.cwd()) {
  const configPath = path.join(cwd, CONFIG_FILENAME);
  let stat;
  try {
    stat = fs.lstatSync(configPath);
  } catch (error) {
    if (error && error.code === "ENOENT") {
      if (findCaseMismatchedConfigName(cwd)) return configFailure();
      return { ok: true, expectedStatus: 200, responseHeaders: [] };
    }
    return configFailure();
  }
  if (stat.isSymbolicLink() || !stat.isFile() || stat.size > MAX_CONFIG_BYTES) return configFailure();
  let bytes;
  try {
    bytes = fs.readFileSync(configPath);
  } catch {
    return configFailure();
  }
  if (bytes.length > MAX_CONFIG_BYTES) return configFailure();
  if (bytes.length >= 3 && bytes.subarray(0, 3).equals(UTF8_BOM)) return configFailure();
  let document;
  try {
    document = JSON.parse(bytes.toString("utf8"));
  } catch {
    return configFailure();
  }
  return admitConfigDocument(document);
}

function mediaType(value) {
  return headerValue(value).split(";")[0].trim().toLowerCase();
}

function createPinnedLookup(addresses) {
  return (hostname, options, callback) => {
    if (typeof options === "function") {
      callback = options;
      options = {};
    }
    const mapped = addresses.map((entry) => ({ address: entry.address, family: entry.family }));
    if (options.all) callback(null, mapped);
    else callback(null, mapped[0].address, mapped[0].family);
  };
}

function safeGet({ target, timeoutMs, maxBytes }) {
  if (target.url.protocol !== "https:") {
    return Promise.resolve({ ok: false, code: "HTTPS_REQUIRED", message: MESSAGES.HTTPS_REQUIRED });
  }
  const agent = new https.Agent({ keepAlive: false });
  return new Promise((resolve) => {
    let settled = false;
    let timer;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      agent.destroy();
      resolve(value);
    };
    const fail = (code) => finish({ ok: false, code, message: MESSAGES[code] });
    const hostname = target.hostname;
    const options = {
      protocol: "https:",
      hostname,
      method: "GET",
      path: `${target.url.pathname}${target.url.search}`,
      headers: { accept: "application/json" },
      lookup: createPinnedLookup(target.addresses),
      agent,
      timeout: timeoutMs,
      rejectUnauthorized: true,
    };
    if (target.url.port) options.port = target.url.port;
    if (net.isIP(hostname) === 0) options.servername = hostname;
    const req = https.request(options, (res) => {
      if (REDIRECT_STATUSES.has(res.statusCode)) {
        fail("REDIRECT_BLOCKED");
        res.destroy();
        return;
      }
      const lengthHeader = res.headers["content-length"];
      if (lengthHeader !== undefined) {
        const length = Array.isArray(lengthHeader) ? "" : String(lengthHeader);
        if (!/^\d{1,16}$/.test(length) || Number(length) > maxBytes) {
          fail("RESPONSE_TOO_LARGE");
          res.destroy();
          return;
        }
      }
      const chunks = [];
      let received = 0;
      res.on("data", (chunk) => {
        received += chunk.length;
        if (received > maxBytes) {
          fail("RESPONSE_TOO_LARGE");
          res.destroy();
          return;
        }
        chunks.push(chunk);
      });
      res.on("end", () => {
        if (!res.complete) {
          fail("CONNECTION_FAILED");
          return;
        }
        finish({
          ok: true,
          status: res.statusCode || 0,
          contentType: headerValue(res.headers["content-type"]),
          rawHeaders: Array.isArray(res.rawHeaders) ? res.rawHeaders.slice() : [],
          body: Buffer.concat(chunks),
        });
      });
    });
    timer = setTimeout(() => {
      fail("TIMEOUT");
      req.destroy();
    }, timeoutMs);
    req.on("timeout", () => {
      fail("TIMEOUT");
      req.destroy();
    });
    req.on("error", (error) => {
      fail(TLS_FAILURE_CODES.has(error.code) ? "TLS_FAILED" : "REQUEST_FAILED");
    });
    req.end();
  });
}

function safeAjvError(error) {
  const safe = {
    instancePath: error.instancePath || "/",
    keyword: error.keyword,
    message: error.message,
  };
  if (typeof error.schemaPath === "string") safe.schemaPath = error.schemaPath;
  return safe;
}

function baseResult({ loaded, contract, status, networkAttempted, http, validation, errors, url }) {
  return {
    status,
    url: redactUrl(url),
    ajv: {
      version: loaded.version || null,
      resolved: loaded.resolved || null,
      realpath: loaded.realpath || null,
    },
    contract: contract ? publicContract(contract) : null,
    http,
    validation,
    errors,
    networkAttempted,
  };
}

export async function verifyContract({ url, schemaPath, timeoutMs, maxBytes }) {
  const timeout = boundedTimeout(timeoutMs);
  const bytes = boundedBytes(maxBytes);
  if (!nodeIsSupported()) {
    return baseResult({
      loaded: {},
      contract: null,
      status: "NOT_RUN",
      networkAttempted: false,
      http: null,
      validation: null,
      errors: [schemaError("NODE_UNSUPPORTED")],
      url,
    });
  }
  const loaded = loadAjv();
  if (!loaded.ok) {
    return baseResult({
      loaded,
      contract: null,
      status: "NOT_RUN",
      networkAttempted: false,
      http: null,
      validation: null,
      errors: [{ code: loaded.code, message: loaded.message }],
      url,
    });
  }
  const contract = prepareSchema(schemaPath, loaded);
  if (contract.status !== "READY") {
    return baseResult({
      loaded,
      contract,
      status: "NOT_RUN",
      networkAttempted: false,
      http: null,
      validation: null,
      errors: contract.errors,
      url,
    });
  }
  const runtimeConfig = loadRuntimeConfig();
  if (!runtimeConfig.ok) {
    return baseResult({
      loaded,
      contract,
      status: "NOT_RUN",
      networkAttempted: false,
      http: null,
      validation: null,
      errors: [{ code: runtimeConfig.code, message: runtimeConfig.message }],
      url,
    });
  }
  const target = await evaluateTarget(url, timeout);
  if (!target.ok) {
    return baseResult({
      loaded,
      contract,
      status: "NOT_RUN",
      networkAttempted: false,
      http: null,
      validation: null,
      errors: [{ code: target.code, message: MESSAGES[target.code] }],
      url,
    });
  }
  const response = await safeGet({ target, timeoutMs: timeout, maxBytes: bytes });
  if (!response.ok) {
    return baseResult({
      loaded,
      contract,
      status: "FAIL",
      networkAttempted: true,
      http: null,
      validation: null,
      errors: [{ code: response.code, message: response.message }],
      url,
    });
  }
  if (response.status !== runtimeConfig.expectedStatus) {
    const httpErrors = [{
      code: "HTTP_STATUS",
      message: httpStatusMessage(response.status, runtimeConfig.expectedStatus),
    }];
    return baseResult({
      loaded,
      contract,
      status: "FAIL",
      networkAttempted: true,
      http: { status: response.status, contentType: response.contentType, errors: httpErrors },
      validation: null,
      errors: httpErrors,
      url,
    });
  }
  if (mediaType(response.contentType) !== "application/json") {
    const httpErrors = [schemaError("CONTENT_TYPE")];
    return baseResult({
      loaded,
      contract,
      status: "FAIL",
      networkAttempted: true,
      http: { status: response.status, contentType: response.contentType, errors: httpErrors },
      validation: null,
      errors: httpErrors,
      url,
    });
  }
  const headerErrors = evaluateHeaderAssertions(response.rawHeaders, runtimeConfig.responseHeaders);
  const http = { status: response.status, contentType: response.contentType, errors: headerErrors };
  if (headerErrors.length > 0) {
    return baseResult({
      loaded,
      contract,
      status: "FAIL",
      networkAttempted: true,
      http,
      validation: null,
      errors: headerErrors,
      url,
    });
  }
  let parsed;
  try {
    parsed = JSON.parse(response.body.toString("utf8"));
  } catch {
    return baseResult({
      loaded,
      contract,
      status: "FAIL",
      networkAttempted: true,
      http,
      validation: null,
      errors: [schemaError("INVALID_JSON")],
      url,
    });
  }
  const valid = contract.validate(parsed) === true;
  const validation = {
    valid,
    errors: valid ? [] : (contract.validate.errors || []).map(safeAjvError),
  };
  return baseResult({
    loaded,
    contract,
    status: valid ? "PASS" : "FAIL",
    networkAttempted: true,
    http,
    validation,
    errors: valid ? [] : validation.errors.map((error) => ({ code: "SCHEMA", message: error.message })),
    url,
  });
}

export function formatReport(result) {
  const lines = [
    `Request URL: ${redactUrl(result.url)}`,
    "HTTP method: GET",
    `HTTP status: ${result.http ? result.http.status : "not available"}`,
    `Content-Type: ${result.http && result.http.contentType ? result.http.contentType : "not available"}`,
    `Contract status: ${result.contract ? result.contract.status : "not available"}`,
    `Contract validation: ${result.validation ? (result.validation.valid ? "PASS" : "FAIL") : "not run"}`,
    `Validation errors: ${result.validation ? result.validation.errors.length : 0}`,
  ];
  if (result.validation) {
    for (const error of result.validation.errors) {
      lines.push(`- instancePath ${error.instancePath}; schemaPath ${error.schemaPath || ""}; keyword ${error.keyword}; message ${error.message}`);
    }
  }
  for (const error of result.errors || []) {
    if (error.code === "SCHEMA") continue;
    lines.push(`Error code: ${error.code}`);
    lines.push(`Error: ${error.message}`);
  }
  lines.push(`AJV version: ${result.ajv && result.ajv.version ? result.ajv.version : "not loaded"}`);
  lines.push(`Network attempt: ${result.networkAttempted ? "yes" : "no"}`);
  lines.push("PASS applies only to this response and this local contract.");
  lines.push(`Final result: ${result.status}`);
  return lines.join("\n");
}

function isDirectExecution() {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return fs.realpathSync(entry) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return pathToFileURL(path.resolve(entry)).href === import.meta.url;
  }
}

async function main() {
  const url = process.argv[2];
  const schemaPath = process.argv[3];
  if (!url || !schemaPath || process.argv.length !== 4) {
    console.log("Usage: node verify-contract.mjs <https-url> <schema-file>");
    process.exitCode = 2;
    return;
  }
  const result = await verifyContract({ url, schemaPath });
  console.log(formatReport(result));
  process.exitCode = result.status === "PASS" ? 0 : result.status === "FAIL" ? 1 : 2;
}

if (isDirectExecution()) main();
