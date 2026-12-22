import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, test } from "node:test";
import {
  PROPOSED_ADMISSION_CODES,
  assertCliRejected,
  assertNoNetwork,
  assertNoSecrets,
  cleanupRootConfig,
  collectOutputs,
  filesystemIsCaseSensitive,
  formatReport,
  runCli,
  runConfigured,
  setupRootConfigTest,
  transport,
  verifyContract,
  writeConfig,
  PUBLIC_URL,
  ROOT,
} from "./helpers/increment-c.mjs";
import {
  DRAFT_07_SCHEMA,
  makeTempDir,
  prepareIsolatedProjectCwd,
  prepareProjectCwd,
  writeSchema,
} from "./helpers/fixtures.mjs";

describe("Increment C configuration discovery and admission", () => {
  let schemaPath;

  beforeEach(() => {
    schemaPath = setupRootConfigTest();
  });

  afterEach(() => {
    cleanupRootConfig();
  });

  test("T-C-01-01 two-argument invocation still accepted", async () => {
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    const cli = await runCli({ args: [PUBLIC_URL, schemaPath], scenario: "pass" });
    assert.equal(cli.code, 0);
  });

  test("T-C-01-02 extra CLI argument rejected", async () => {
    const cli = await runCli({
      args: [PUBLIC_URL, schemaPath, "verify-contract.config.json"],
      scenario: "pass",
    });
    assert.equal(cli.code, 2);
    assert.match(cli.stdout, /Usage: node verify-contract.mjs <https-url> <schema-file>/);
  });

  test("T-C-01-03 absent config performs one mocked HTTPS GET", async () => {
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    assert.equal(transport.requestCount, 1);
    assert.equal(transport.lastOptions.method, "GET");
  });

  test("T-C-01-04 absent config, HTTP 200 required", async () => {
    transport.status = 201;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "HTTP_STATUS");
  });

  test("T-C-01-05 absent config, application/json required", async () => {
    transport.headers = { "content-type": "text/plain" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.errors[0].code, "CONTENT_TYPE");
  });

  test("T-C-01-06 absent config PASS path", async () => {
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    assert.equal(result.http.status, 200);
  });

  test("T-C-01-07 absent config, HTTP 404 is FAIL / HTTP_STATUS", async () => {
    transport.status = 404;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "HTTP_STATUS");
  });

  test("T-C-01-08 absent config needs no extra flag, environment variable, or parent file", async () => {
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    assert.equal(fs.existsSync(path.join(ROOT, "verify-contract.config.json")), false);
  });

  test("T-C-01-09 default-path HTTP_STATUS message identifies actual status and expected status 200", async () => {
    transport.status = 404;
    transport.body = Buffer.from('{"id":1,"token":"status-secret"}');
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.errors[0].message, "The HTTP status is 404; the expected status is 200.");
    assert.equal(result.errors[0].message.includes("status-secret"), false);
    assert.equal(formatReport(result).includes("status-secret"), false);
  });

  test("T-C-01-10 default-path status failure skips Content-Type, JSON, and schema", async () => {
    transport.status = 404;
    transport.headers = { "content-type": "text/plain" };
    transport.body = Buffer.from("not-json");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.deepEqual(result.errors.map((error) => error.code), ["HTTP_STATUS"]);
    assert.equal(result.validation, null);
  });

  test("T-C-02-01 exact filename discovered", async () => {
    writeConfig(ROOT, { expectedStatus: 201 });
    transport.status = 201;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
  });

  test("T-C-02-02 discovery uses current working directory", async () => {
    const cwd = prepareIsolatedProjectCwd();
    const isolatedSchema = writeSchema(cwd, DRAFT_07_SCHEMA);
    writeConfig(cwd, { expectedStatus: 201 });
    transport.status = 201;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath: isolatedSchema });
    assert.equal(result.status, "PASS");
  });

  test("T-C-02-03 parent-directory config ignored", async () => {
    const parent = makeTempDir("api-rcv-parent-");
    writeConfig(parent, { expectedStatus: 201 });
    const child = path.join(parent, "child");
    fs.mkdirSync(child);
    fs.writeFileSync(path.join(child, "package.json"), fs.readFileSync(path.join(ROOT, "package.json")));
    fs.cpSync(path.join(ROOT, "node_modules"), path.join(child, "node_modules"), { recursive: true });
    const isolatedSchema = writeSchema(child, DRAFT_07_SCHEMA);
    process.chdir(child);
    transport.reset();
    transport.status = 200;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath: isolatedSchema });
    assert.equal(result.status, "PASS");
    transport.status = 201;
    const mismatch = await verifyContract({ url: PUBLIC_URL, schemaPath: isolatedSchema });
    assert.equal(mismatch.errors[0].code, "HTTP_STATUS");
  });

  test("T-C-02-04 unrelated near-name file ignored", async () => {
    writeConfig(ROOT, { expectedStatus: 201 }, "verify-contract.config.json.bak");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    fs.rmSync(path.join(ROOT, "verify-contract.config.json.bak"), { force: true });
  });

  test("T-C-02-05 third CLI argument rejected", async () => {
    const cli = await runCli({
      args: [PUBLIC_URL, schemaPath, path.join(ROOT, "verify-contract.config.json")],
      scenario: "pass",
    });
    assert.equal(cli.code, 2);
  });

  test("T-C-02-06 remote or URL configuration source is not loaded", async () => {
    writeConfig(ROOT, { configUrl: "https://evil.example/config.json" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assertNoNetwork(result);
    await assertCliRejected(schemaPath);
  });

  test("T-C-02-07 present current-working-directory file is the discovery hit", async () => {
    writeConfig(ROOT, { expectedStatus: 204 });
    transport.status = 204;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
  });

  test("T-C-02-08 discovery performs no network request", async () => {
    writeConfig(ROOT, "{");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assertNoNetwork(result);
    await assertCliRejected(schemaPath);
  });

  test("T-C-02-09 case-mismatched expected filename rejected on a case-sensitive filesystem", async (t) => {
    if (!filesystemIsCaseSensitive(ROOT)) {
      t.skip("filesystem does not distinguish case");
      return;
    }
    writeConfig(ROOT, { expectedStatus: 200 }, "Verify-Contract.config.json");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assertNoNetwork(result);
    await assertCliRejected(schemaPath);
  });

  test("T-C-03-01 present config validated before DNS and HTTPS", async () => {
    writeConfig(ROOT, { expectedStatus: "201" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assertNoNetwork(result);
    await assertCliRejected(schemaPath);
  });

  test("T-C-03-02 exactly 65536-byte valid config admitted", async () => {
    const json = '{"expectedStatus":200}';
    const padded = json + " ".repeat(65536 - Buffer.byteLength(json));
    assert.equal(Buffer.byteLength(padded), 65536);
    writeConfig(ROOT, padded);
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
  });

  test("T-C-03-03 65537-byte config rejected", async () => {
    const json = '{"expectedStatus":200}';
    const padded = json + " ".repeat(65537 - Buffer.byteLength(json));
    writeConfig(ROOT, padded);
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assertNoNetwork(result);
    await assertCliRejected(schemaPath);
  });

  test("T-C-03-04 malformed JSON rejected", async () => {
    writeConfig(ROOT, "{");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assertNoNetwork(result);
    await assertCliRejected(schemaPath);
  });

  test("T-C-03-05 unknown field rejected", async () => {
    for (const field of ["contentType", "expectedStatuses", "sensitiveHeaders", "configUrl"]) {
      cleanupRootConfig();
      schemaPath = setupRootConfigTest();
      writeConfig(ROOT, { [field]: "nope" });
      const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assertNoNetwork(result);
    }
    await assertCliRejected(schemaPath);
  });

  test("T-C-03-06 invalid field types rejected", async () => {
    for (const expectedStatus of ["201", [201], { status: 201 }, true, null, 201.5]) {
      cleanupRootConfig();
      schemaPath = setupRootConfigTest();
      writeConfig(ROOT, { expectedStatus });
      const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assertNoNetwork(result);
    }
    writeConfig(ROOT, { responseHeaders: { name: "x", value: "y" } });
    assertNoNetwork(await verifyContract({ url: PUBLIC_URL, schemaPath }));
    await assertCliRejected(schemaPath);
  });

  test("T-C-03-07 non-object JSON root rejected", async () => {
    writeConfig(ROOT, "[]");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assertNoNetwork(result);
    await assertCliRejected(schemaPath);
  });

  test("T-C-03-08 config cannot trigger remote load or network access", async () => {
    writeConfig(ROOT, { expectedStatus: 200, $ref: "https://evil.example/config.json" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assertNoNetwork(result);
    await assertCliRejected(schemaPath);
  });

  test("T-C-03-09 existing 1 MiB schema-limit tests remain green", async () => {
    const schemaJson = JSON.stringify(DRAFT_07_SCHEMA);
    const permitted = `${schemaJson}${" ".repeat(1048576 - Buffer.byteLength(schemaJson))}`;
    assert.equal(Buffer.byteLength(permitted), 1048576);
    const permittedPath = writeSchema(makeTempDir(), permitted);
    assert.equal(fs.statSync(permittedPath).size, 1048576);
    const permittedResult = await verifyContract({ url: PUBLIC_URL, schemaPath: permittedPath });
    assert.equal(permittedResult.errors.some((error) => error.code === "FILE_READ"), false);
    assert.equal(permittedResult.contract?.status, "READY");

    transport.reset();
    const oversized = `${permitted} `;
    assert.equal(Buffer.byteLength(oversized), 1048577);
    const oversizedPath = writeSchema(makeTempDir(), oversized);
    assert.equal(fs.statSync(oversizedPath).size, 1048577);
    const oversizedResult = await verifyContract({ url: PUBLIC_URL, schemaPath: oversizedPath });
    assert.equal(oversizedResult.status, "NOT_RUN");
    assert.equal(oversizedResult.errors[0].code, "FILE_READ");
    assert.equal(oversizedResult.networkAttempted, false);
    assert.equal(transport.dnsLookupCount, 0);
    assert.equal(transport.requestCount, 0);
  });

  test("T-C-03-10 existing 1 MiB response-limit tests remain green", async () => {
    transport.headers = {
      "content-type": "application/json",
      "content-length": "1048577",
    };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.errors[0].code, "RESPONSE_TOO_LARGE");
  });

  test("T-C-03-11 rejected config returns NOT_RUN, exit 2, no network", async () => {
    writeConfig(ROOT, "{");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assertNoNetwork(result);
    await assertCliRejected(schemaPath);
  });

  test("T-C-03-12 empty object admitted and default path preserved", async () => {
    writeConfig(ROOT, {});
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    transport.status = 201;
    const mismatch = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(mismatch.errors[0].code, "HTTP_STATUS");
  });

  test("T-C-03-13 invalid configuration initiates no HTTP request and no DNS lookup", async () => {
    writeConfig(ROOT, { unknown: true });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assertNoNetwork(result);
    await assertCliRejected(schemaPath);
  });

  test("T-C-03-14 unreadable configuration file rejected", async (t) => {
    if (typeof process.getuid === "function" && process.getuid() === 0) {
      t.skip("root can read mode 000 files");
      return;
    }
    const configPath = writeConfig(ROOT, { expectedStatus: 200 });
    fs.chmodSync(configPath, 0);
    try {
      const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assertNoNetwork(result);
      await assertCliRejected(schemaPath);
    } finally {
      fs.chmodSync(configPath, 0o644);
    }
  });

  test("T-C-03-15 directory at expected path rejected", async () => {
    fs.mkdirSync(path.join(ROOT, "verify-contract.config.json"));
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assertNoNetwork(result);
    await assertCliRejected(schemaPath);
  });

  test("T-C-03-16 symbolic link at expected path rejected and not followed", async () => {
    const target = path.join(makeTempDir(), "real-config.json");
    fs.writeFileSync(target, JSON.stringify({ expectedStatus: 201 }));
    fs.symlinkSync(target, path.join(ROOT, "verify-contract.config.json"));
    transport.status = 201;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assertNoNetwork(result);
    await assertCliRejected(schemaPath);
  });

  test("T-C-03-17 UTF-8 BOM rejected", async () => {
    writeConfig(ROOT, Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('{"expectedStatus":200}')]));
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assertNoNetwork(result);
    await assertCliRejected(schemaPath);
  });

  test("T-C-03-18 admission failure output contains no configuration contents or sensitive values", async () => {
    const secret = "config-secret-value";
    writeConfig(ROOT, `{"expectedStatus":200,"token":"${secret}"}`);
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    const cli = await assertCliRejected(schemaPath);
    assertNoNetwork(result);
    assertNoSecrets(collectOutputs(result, cli), [secret, "token"]);
  });

  test("T-C-03-19 recommended admission codes remain a proposal", async () => {
    writeConfig(ROOT, "{");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assertNoNetwork(result);
    assert.equal(result.errors[0].code, "CONFIG_INVALID");
    assert.equal(PROPOSED_ADMISSION_CODES.includes(result.errors[0].code), false);
    const cli = await assertCliRejected(schemaPath);
    assert.match(cli.stdout, /Error code: CONFIG_INVALID/);
    const source = fs.readFileSync(path.join(ROOT, "scripts/verify-contract.mjs"), "utf8");
    for (const code of PROPOSED_ADMISSION_CODES) {
      assert.equal(source.includes(code), false);
    }
    assert.equal(source.includes("CONFIG_INVALID"), true);
  });
});
