import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, test } from "node:test";
import { verifyContract } from "../scripts/verify-contract.mjs";
import { transport } from "./helpers/register-mocks.mjs";
import {
  DRAFT_07_SCHEMA,
  PUBLIC_URL,
  ROOT,
  SCRIPT,
  makeTempDir,
  prepareProjectCwd,
  writeSchema,
} from "./helpers/fixtures.mjs";

describe("preflight and production policy", () => {
  let schemaPath;
  const originalCwd = ROOT;

  beforeEach(() => {
    prepareProjectCwd();
    schemaPath = writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
  });

  afterEach(() => {
    process.chdir(originalCwd);
  });

  test("NOT_RUN when AJV is missing from the project", async () => {
    const emptyProject = makeTempDir("api-rcv-no-ajv-");
    fs.writeFileSync(path.join(emptyProject, "package.json"), JSON.stringify({ name: "empty" }));
    process.chdir(emptyProject);
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.networkAttempted, false);
    assert.equal(result.errors[0].code, "AJV_MISSING");
    assert.equal(transport.requestCount, 0);
  });

  test("NOT_RUN when AJV is not version 8.20.0", async () => {
    const project = makeTempDir("api-rcv-wrong-ajv-");
    fs.writeFileSync(path.join(project, "package.json"), JSON.stringify({ name: "wrong-ajv" }));
    fs.mkdirSync(path.join(project, "node_modules/ajv"), { recursive: true });
    fs.writeFileSync(
      path.join(project, "node_modules/ajv/package.json"),
      JSON.stringify({ name: "ajv", version: "8.17.1" }),
    );
    process.chdir(project);
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "AJV_VERSION");
    assert.equal(transport.requestCount, 0);
  });

  test("rejects metadata hostnames before DNS", async () => {
    const result = await verifyContract({
      url: "https://metadata.google.internal/resource",
      schemaPath,
    });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "SSRF_BLOCKED");
    assert.equal(transport.requestCount, 0);
  });

  test("rejects private IPv4 literals", async () => {
    const result = await verifyContract({
      url: "https://192.168.1.10/resource",
      schemaPath,
    });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "SSRF_BLOCKED");
  });

  test("rejects non-HTTPS schemes other than http as INVALID_URL", async () => {
    const result = await verifyContract({
      url: "file:///etc/passwd",
      schemaPath,
    });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "INVALID_URL");
  });
});

const DRAFT_07_URI = "http://json-schema.org/draft-07/schema#";
const DRAFT_2019_URI = "https://json-schema.org/draft/2019-09/schema";
const DRAFT_2020_URI = "https://json-schema.org/draft/2020-12/schema";

function dialectSchema(uri, extra = {}) {
  return {
    $schema: uri,
    type: "object",
    required: ["id"],
    properties: { id: { type: "integer" } },
    ...extra,
  };
}

async function verifySchema(schema) {
  const schemaPath = writeSchema(makeTempDir(), schema);
  return verifyContract({ url: PUBLIC_URL, schemaPath });
}

describe("E1-BL-02 AJV dialect compiler selection", () => {
  const originalCwd = ROOT;

  beforeEach(() => {
    prepareProjectCwd();
  });

  afterEach(() => {
    process.chdir(originalCwd);
  });

  test("T-E-10 AJV is resolved from the buyer project's installed dependencies", async () => {
    const result = await verifySchema(dialectSchema(DRAFT_07_URI));
    assert.equal(result.status, "PASS");
    assert.equal(result.ajv.version, "8.20.0");
    assert.match(result.ajv.resolved, /node_modules[/\\]ajv[/\\]/);
    assert.equal(result.ajv.resolved.startsWith(fs.realpathSync(path.join(ROOT, "node_modules/ajv"))), true);
  });

  test("T-E-11 installed AJV version is exactly 8.20.0", async () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "node_modules/ajv/package.json"), "utf8"));
    assert.equal(manifest.version, "8.20.0");
    const result = await verifySchema(dialectSchema(DRAFT_2019_URI));
    assert.equal(result.ajv.version, "8.20.0");
  });

  test("T-E-12 draft-07 uses the default Ajv compiler", async () => {
    const accepted = await verifySchema(dialectSchema(DRAFT_07_URI));
    assert.equal(accepted.status, "PASS");
    assert.equal(accepted.contract.draft, DRAFT_07_URI);

    transport.reset();
    const dialectKeyword = await verifySchema(dialectSchema(DRAFT_07_URI, {
      unevaluatedProperties: false,
    }));
    assert.equal(dialectKeyword.status, "NOT_RUN");
    assert.equal(dialectKeyword.errors[0].code, "AJV_COMPILE");
    assert.equal(dialectKeyword.networkAttempted, false);
    assert.equal(transport.dnsLookupCount, 0);
    assert.equal(transport.requestCount, 0);
  });

  test("T-E-13 draft-2019-09 uses the Ajv2019 compiler", async () => {
    const result = await verifySchema(dialectSchema(DRAFT_2019_URI, {
      unevaluatedProperties: false,
    }));
    assert.equal(result.status, "PASS");
    assert.equal(result.contract.status, "READY");
    assert.equal(result.contract.draft, DRAFT_2019_URI);

    transport.reset();
    const prefixItems = await verifySchema({
      $schema: DRAFT_2019_URI,
      type: "array",
      prefixItems: [{ type: "string" }],
      minItems: 1,
      maxItems: 1,
    });
    assert.equal(prefixItems.status, "NOT_RUN");
    assert.equal(prefixItems.errors[0].code, "AJV_COMPILE");
    assert.equal(prefixItems.networkAttempted, false);
    assert.equal(transport.dnsLookupCount, 0);
    assert.equal(transport.requestCount, 0);
  });

  test("T-E-14 draft-2020-12 uses the Ajv2020 compiler", async () => {
    const result = await verifySchema(dialectSchema(DRAFT_2020_URI, {
      unevaluatedProperties: false,
    }));
    assert.equal(result.status, "PASS");
    assert.equal(result.contract.status, "READY");
    assert.equal(result.contract.draft, DRAFT_2020_URI);

    const prefixSchema = {
      $schema: DRAFT_2020_URI,
      type: "array",
      prefixItems: [{ type: "string" }],
      minItems: 1,
      maxItems: 1,
    };
    transport.reset();
    transport.body = Buffer.from('["ok"]');
    const prefixPass = await verifySchema(prefixSchema);
    assert.equal(prefixPass.status, "PASS");
    assert.equal(prefixPass.contract.status, "READY");
    assert.equal(prefixPass.contract.draft, DRAFT_2020_URI);

    transport.reset();
    transport.body = Buffer.from("[1]");
    const prefixFail = await verifySchema(prefixSchema);
    assert.equal(prefixFail.status, "FAIL");
    assert.equal(prefixFail.errors[0].code, "SCHEMA");
    assert.equal(prefixFail.validation.errors[0].keyword, "type");
  });

  test("T-E-15 selected compilers retain strict mode and reject unknown keywords", async () => {
    const source = fs.readFileSync(SCRIPT, "utf8");
    assert.match(source, /new Compiler\(\{ strict: true, allErrors: true \}\)/);
    assert.equal(source.includes("compileAsync"), false);
    assert.equal(source.includes("loadSchema"), false);

    for (const uri of [DRAFT_07_URI, DRAFT_2019_URI, DRAFT_2020_URI]) {
      const result = await verifySchema(dialectSchema(uri, { notAKeyword: true }));
      assert.equal(result.status, "NOT_RUN", uri);
      assert.equal(result.networkAttempted, false, uri);
      assert.equal(result.errors[0].code, "AJV_COMPILE", uri);
      assert.equal(transport.dnsLookupCount, 0, uri);
      assert.equal(transport.requestCount, 0, uri);
    }

    assert.equal(fs.existsSync(path.join(ROOT, "node_modules/ajv-formats")), false);
    const sourceWithoutFormats = fs.readFileSync(SCRIPT, "utf8");
    assert.equal(sourceWithoutFormats.includes("ajv-formats"), false);

    for (const uri of [DRAFT_07_URI, DRAFT_2019_URI, DRAFT_2020_URI]) {
      transport.reset();
      const formatSchema = await verifySchema({
        $schema: uri,
        type: "string",
        format: "email",
      });
      assert.equal(formatSchema.status, "NOT_RUN", uri);
      assert.equal(formatSchema.errors[0].code, "AJV_COMPILE", uri);
      assert.equal(formatSchema.networkAttempted, false, uri);
      assert.equal(transport.dnsLookupCount, 0, uri);
      assert.equal(transport.requestCount, 0, uri);
    }
  });

  test("T-E-16 compiler entry points remain contained in the buyer-project AJV package", async () => {
    const ajvRoot = fs.realpathSync(path.join(ROOT, "node_modules/ajv"));
    for (const relative of ["dist/ajv.js", "dist/2019.js", "dist/2020.js"]) {
      const resolved = fs.realpathSync(path.join(ajvRoot, relative));
      assert.equal(resolved.startsWith(ajvRoot), true, relative);
    }
    const source = fs.readFileSync(SCRIPT, "utf8");
    assert.match(source, /require\.resolve\("ajv\/dist\/2019"\)/);
    assert.match(source, /require\.resolve\("ajv\/dist\/2020"\)/);
    assert.match(source, /contained\(ajvReal, resolved2019\)/);
    assert.match(source, /contained\(ajvReal, resolved2020\)/);

    const project = makeTempDir("api-rcv-escaped-ajv-dialect-");
    fs.writeFileSync(path.join(project, "package.json"), JSON.stringify({ name: "escaped-ajv" }));
    const copiedAjv = path.join(project, "node_modules/ajv");
    fs.cpSync(path.join(ROOT, "node_modules/ajv"), copiedAjv, { recursive: true });
    const escapedEntry = path.join(copiedAjv, "dist/2019.js");
    fs.rmSync(escapedEntry);
    fs.symlinkSync(fs.realpathSync(path.join(ROOT, "node_modules/ajv/dist/2019.js")), escapedEntry);
    process.chdir(project);
    const schemaPath = writeSchema(makeTempDir(), dialectSchema(DRAFT_2019_URI));
    const escaped = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(escaped.status, "NOT_RUN");
    assert.equal(escaped.errors[0].code, "AJV_PATH");
    assert.equal(escaped.networkAttempted, false);
    assert.equal(transport.dnsLookupCount, 0);
    assert.equal(transport.requestCount, 0);
  });

  test("T-E-17 compiler selection does not fall back to another AJV version", async () => {
    const project = makeTempDir("api-rcv-wrong-ajv-dialect-");
    fs.writeFileSync(path.join(project, "package.json"), JSON.stringify({ name: "wrong-ajv" }));
    fs.mkdirSync(path.join(project, "node_modules/ajv"), { recursive: true });
    fs.writeFileSync(
      path.join(project, "node_modules/ajv/package.json"),
      JSON.stringify({ name: "ajv", version: "8.17.1" }),
    );
    process.chdir(project);
    const schemaPath = writeSchema(makeTempDir(), dialectSchema(DRAFT_2020_URI));
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "AJV_VERSION");
    assert.equal(result.networkAttempted, false);
    assert.equal(transport.dnsLookupCount, 0);
    assert.equal(transport.requestCount, 0);
  });

  test("T-E-18 invalid compiler resolution fails closed before DNS and HTTP", async () => {
    const emptyProject = makeTempDir("api-rcv-no-ajv-dialect-");
    fs.writeFileSync(path.join(emptyProject, "package.json"), JSON.stringify({ name: "empty" }));
    process.chdir(emptyProject);
    const schemaPath = writeSchema(makeTempDir(), dialectSchema(DRAFT_2019_URI));
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "AJV_MISSING");
    assert.equal(result.networkAttempted, false);
    assert.equal(transport.dnsLookupCount, 0);
    assert.equal(transport.requestCount, 0);

    const draft07Keyword = await (async () => {
      process.chdir(ROOT);
      return verifySchema(dialectSchema(DRAFT_07_URI, { prefixItems: [{ type: "string" }] }));
    })();
    assert.equal(draft07Keyword.status, "NOT_RUN");
    assert.equal(draft07Keyword.errors[0].code, "AJV_COMPILE");
  });
});
