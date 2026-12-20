import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { formatReport, verifyContract } from "../../scripts/verify-contract.mjs";
import { transport } from "./register-mocks.mjs";
import {
  DRAFT_07_SCHEMA,
  PUBLIC_URL,
  ROOT,
  makeTempDir,
  prepareProjectCwd,
  removeLeftoverConfigFiles,
  runCli,
  writeConfig,
  writeSchema,
} from "./fixtures.mjs";

export const SENSITIVE_NAMES = [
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
];

export const PROPOSED_ADMISSION_CODES = [
  "CONFIG_UNREADABLE",
  "CONFIG_NOT_FILE",
  "CONFIG_SYMLINK",
  "CONFIG_BOM",
  "CONFIG_NAME_MISMATCH",
  "CONFIG_TOO_LARGE",
  "CONFIG_INVALID_JSON",
  "CONFIG_NOT_OBJECT",
  "CONFIG_UNKNOWN_FIELD",
  "CONFIG_INVALID_TYPE",
  "CONFIG_INVALID_VALUE",
  "CONFIG_REMOTE_REF",
];

export function setupRootConfigTest() {
  prepareProjectCwd();
  return writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
}

export function cleanupRootConfig() {
  removeLeftoverConfigFiles(ROOT);
  prepareProjectCwd();
}

export function filesystemIsCaseSensitive(directory) {
  const probe = path.join(directory, "ApiRcvCaseProbe");
  fs.writeFileSync(probe, "probe");
  const sensitive = !fs.existsSync(path.join(directory, "apircvcaseprobe"));
  fs.rmSync(probe, { force: true });
  return sensitive;
}

export async function runConfigured({ schemaPath, config, headers, rawHeaders, status, body } = {}) {
  if (config !== undefined) writeConfig(ROOT, config);
  if (headers) transport.headers = headers;
  if (rawHeaders) transport.rawHeaders = rawHeaders;
  if (status !== undefined) transport.status = status;
  if (body !== undefined) transport.body = Buffer.isBuffer(body) ? body : Buffer.from(body);
  return verifyContract({ url: PUBLIC_URL, schemaPath });
}

export function readProductionSensitiveHeaderList() {
  const source = fs.readFileSync(path.join(ROOT, "scripts/verify-contract.mjs"), "utf8");
  const match = source.match(/const SENSITIVE_RESPONSE_HEADERS = Object\.freeze\(\[([\s\S]*?)\]\);/);
  assert.ok(match, "production SENSITIVE_RESPONSE_HEADERS list was not found");
  return [...match[1].matchAll(/"([^"]+)"/g)].map((item) => item[1]);
}

export function assertNoNetwork(result) {
  assert.equal(result.status, "NOT_RUN");
  assert.equal(result.networkAttempted, false);
  assert.equal(transport.dnsLookupCount, 0);
  assert.equal(transport.requestCount, 0);
  assert.equal(result.errors[0].code, "CONFIG_INVALID");
}

export async function assertCliRejected(schemaPath, cwd = ROOT) {
  const cli = await runCli({
    args: [PUBLIC_URL, schemaPath],
    cwd,
    scenario: "pass",
  });
  assert.equal(cli.code, 2);
  assert.match(cli.stdout, /Final result: NOT_RUN/);
  assert.match(cli.stdout, /Network attempt: no/);
  assert.match(cli.stdout, /Error code: CONFIG_INVALID/);
  return cli;
}

export function assertNoSecrets(haystacks, secrets) {
  for (const haystack of haystacks) {
    const text = typeof haystack === "string" ? haystack : JSON.stringify(haystack);
    for (const secret of secrets) {
      assert.equal(text.includes(secret), false, `secret leaked: ${secret}`);
    }
  }
}

export function collectOutputs(result, cli) {
  return [
    formatReport(result),
    JSON.stringify(result),
    cli ? cli.stdout : "",
    cli ? cli.stderr : "",
  ];
}

export { formatReport, verifyContract, transport, PUBLIC_URL, ROOT, writeConfig, writeSchema, runCli, makeTempDir };
