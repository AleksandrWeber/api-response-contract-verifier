import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, test } from "node:test";
import {
  SENSITIVE_NAMES,
  assertCliRejected,
  assertNoNetwork,
  assertNoSecrets,
  cleanupRootConfig,
  collectOutputs,
  formatReport,
  readProductionSensitiveHeaderList,
  runCli,
  setupRootConfigTest,
  transport,
  verifyContract,
  writeConfig,
  PUBLIC_URL,
  ROOT,
} from "./helpers/increment-c.mjs";

const CLI_PASS_SENTINELS = [
  "cli-pass-authorization-7f3a91",
  "cli-pass-proxy-authorization-7f3a91",
  "cli-pass-cookie-7f3a91",
  "cli-pass-set-cookie-7f3a91",
  "cli-pass-www-authenticate-7f3a91",
  "cli-pass-proxy-authenticate-7f3a91",
  "cli-pass-x-api-key-7f3a91",
  "cli-pass-api-key-7f3a91",
  "cli-pass-x-auth-token-7f3a91",
  "cli-pass-x-csrf-token-7f3a91",
  "cli-pass-unconfigured-7f3a91",
];

const CLI_FAIL_SENTINELS = [
  "cli-expected-header-value-9c2e44",
  "cli-actual-header-value-9c2e44",
  "cli-expected-auth-value-9c2e44",
  "cli-actual-auth-value-9c2e44",
  "cli-fail-unconfigured-9c2e44",
];

function matchingHeaders(extra = {}) {
  return { "content-type": "application/json", ...extra };
}

describe("Increment C header protection and assertions", () => {
  let schemaPath;

  beforeEach(() => {
    schemaPath = setupRootConfigTest();
  });

  afterEach(() => {
    cleanupRootConfig();
  });

  test("T-C-07-01 built-in list equals the ten approved names", () => {
    // List equality is a completeness check only. Runtime non-disclosure is
    // verified separately by the sentinel-output tests below.
    const productionNames = readProductionSensitiveHeaderList();
    assert.deepEqual(productionNames, SENSITIVE_NAMES);
    assert.equal(productionNames.length, 10);
    assert.equal(new Set(productionNames).size, 10);
  });

  test("T-C-07-02 mixed-case sensitive names are treated as sensitive", async () => {
    transport.headers = matchingHeaders({
      Authorization: "secret-auth",
      "SET-COOKIE": "secret-cookie",
    });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    const report = formatReport(result);
    const cli = await runCli({ args: [PUBLIC_URL, schemaPath], scenario: "headers-pass-sentinels" });
    assert.equal(result.status, "PASS");
    assert.equal(cli.code, 0);
    assertNoSecrets(collectOutputs(result, cli), ["secret-auth", "secret-cookie", ...CLI_PASS_SENTINELS]);
  });

  test("T-C-07-03 sentinel value for each approved name is absent from all output channels", async () => {
    const headers = matchingHeaders();
    const secrets = [];
    for (const name of SENSITIVE_NAMES) {
      const secret = `sentinel-${name}`;
      headers[name] = secret;
      secrets.push(secret);
    }
    transport.headers = headers;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    const cli = await runCli({ args: [PUBLIC_URL, schemaPath], scenario: "headers-pass-sentinels" });
    assert.equal(cli.code, 0);
    assertNoSecrets(collectOutputs(result, cli), [...secrets, ...CLI_PASS_SENTINELS]);
  });

  test("T-C-07-04 valid config cannot change redaction behavior", async () => {
    writeConfig(ROOT, { expectedStatus: 200, responseHeaders: [] });
    transport.headers = matchingHeaders({ authorization: "keep-secret" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    const cli = await runCli({ args: [PUBLIC_URL, schemaPath], scenario: "headers-pass-sentinels" });
    assert.equal(result.status, "PASS");
    assert.equal(cli.code, 0);
    assertNoSecrets(collectOutputs(result, cli), ["keep-secret", ...CLI_PASS_SENTINELS]);
  });

  test("T-C-07-05 redaction-bypass field rejected", async () => {
    for (const field of ["sensitiveHeaders", "redactHeaders", "disableHeaderRedaction"]) {
      cleanupRootConfig();
      schemaPath = setupRootConfigTest();
      writeConfig(ROOT, { [field]: [] });
      assertNoNetwork(await verifyContract({ url: PUBLIC_URL, schemaPath }));
    }
    await assertCliRejected(schemaPath);
  });

  test("T-C-07-06 formatted report contains no complete header collection", async () => {
    transport.headers = matchingHeaders({ "x-request-id": "visible-id", "x-extra": "extra-value" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    const report = formatReport(result);
    assert.equal(report.includes("x-extra"), false);
    assert.equal(report.includes("extra-value"), false);
    assert.equal(JSON.stringify(result).includes("rawHeaders"), false);
  });

  test("T-C-07-07 unconfigured header values are absent from output", async () => {
    transport.headers = matchingHeaders({ "x-unconfigured": "unconfigured-secret" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    const cli = await runCli({ args: [PUBLIC_URL, schemaPath], scenario: "headers-pass-sentinels" });
    assert.equal(cli.code, 0);
    assertNoSecrets(collectOutputs(result, cli), ["unconfigured-secret", "cli-pass-unconfigured-7f3a91"]);
  });

  test("T-C-07-08 existing query and fragment redaction tests remain green", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?api_key=abcd1234&limit=1",
      schemaPath,
    });
    assert.equal(result.url.includes("abcd1234"), false);
    assert.match(result.url, /api_key=REDACTED/);
  });

  test("T-C-07-09 header name may appear; sensitive value does not", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "Authorization", value: "expected-secret" }],
    });
    transport.headers = matchingHeaders({ authorization: "actual-secret" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    const report = formatReport(result);
    writeConfig(ROOT, {
      responseHeaders: [{ name: "Authorization", value: "cli-expected-auth-value-9c2e44" }],
    });
    const cli = await runCli({ args: [PUBLIC_URL, schemaPath], scenario: "header-assert-fail" });
    assert.equal(result.status, "FAIL");
    assert.equal(cli.code, 1);
    assert.match(report, /Authorization/);
    assert.match(cli.stdout, /Authorization/);
    assert.match(cli.stdout, /Error code: RESPONSE_HEADER/);
    assertNoSecrets(collectOutputs(result, cli), ["expected-secret", "actual-secret", ...CLI_FAIL_SENTINELS]);
  });

  test("T-C-07-10 sensitive-header protection remains active for assertion targets", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "x-api-key", value: "expected-key" }],
    });
    transport.headers = matchingHeaders({ "x-api-key": "expected-key" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    writeConfig(ROOT, {
      responseHeaders: [{ name: "x-api-key", value: "cli-expected-key-4b11c0" }],
    });
    const cli = await runCli({ args: [PUBLIC_URL, schemaPath], scenario: "header-sensitive-pass" });
    assert.equal(result.status, "PASS");
    assert.equal(cli.code, 0);
    assert.match(cli.stdout, /Final result: PASS/);
    assertNoSecrets(collectOutputs(result, cli), ["expected-key", "cli-expected-key-4b11c0"]);
  });

  test("T-C-07-11 multiple Set-Cookie sentinel values remain unpublished", async () => {
    transport.rawHeaders = [
      "content-type", "application/json",
      "Set-Cookie", "cookie-one-secret",
      "Set-Cookie", "cookie-two-secret",
    ];
    transport.headers = matchingHeaders({ "set-cookie": ["cookie-one-secret", "cookie-two-secret"] });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    const cli = await runCli({ args: [PUBLIC_URL, schemaPath], scenario: "header-set-cookie" });
    assert.equal(cli.code, 0);
    assertNoSecrets(
      collectOutputs(result, cli),
      ["cookie-one-secret", "cookie-two-secret", "cli-cookie-one-4b11c0", "cli-cookie-two-4b11c0"],
    );
  });

  test("T-C-08-01 omitted responseHeaders applies no header assertion", async () => {
    writeConfig(ROOT, { expectedStatus: 200 });
    transport.headers = matchingHeaders({ "x-request-id": "anything" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
  });

  test("T-C-08-02 unconfigured headers are not asserted", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "abc" }],
    });
    transport.headers = matchingHeaders({ "x-request-id": "abc", "x-other": "zzz" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
  });

  test("T-C-08-03 configured X-Request-Id matches response x-request-id", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "abc" }],
    });
    transport.headers = matchingHeaders({ "x-request-id": "abc" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
  });

  test("T-C-08-04 exact value match can PASS", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "Cache-Control", value: "no-store" }],
    });
    transport.headers = matchingHeaders({ "cache-control": "no-store" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
  });

  test("T-C-08-05 missing configured header FAILs", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "abc" }],
    });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.match(result.errors[0].message, /X-Request-Id is missing/);
  });

  test("T-C-08-06 mismatched configured value FAILs", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "abc" }],
    });
    transport.headers = matchingHeaders({ "x-request-id": "xyz" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.match(result.errors[0].message, /does not match expected value/);
  });

  test("T-C-08-07 matching headers plus matching status, type, JSON, and schema PASS", async () => {
    writeConfig(ROOT, {
      expectedStatus: 201,
      responseHeaders: [
        { name: "X-Request-Id", value: "abc" },
        { name: "Cache-Control", value: "no-store" },
      ],
    });
    transport.status = 201;
    transport.headers = matchingHeaders({ "x-request-id": "abc", "cache-control": "no-store" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
  });

  test("T-C-08-08 substring, case-folded, and extended values FAIL", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "Cache-Control", value: "no-store" }],
    });
    for (const actual of ["no-store, max-age=0", "No-Store", " no-store", "no-store "]) {
      transport.headers = matchingHeaders({ "cache-control": actual });
      const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assert.equal(result.status, "FAIL");
    }
  });

  test("T-C-08-09 failure output names the header and failure category", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "abc" }],
    });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    const report = formatReport(result);
    assert.match(report, /X-Request-Id/);
    assert.match(report, /missing/);
  });

  test("T-C-08-10 expected header value absent from failure output and reports", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "expected-secret-id" }],
    });
    transport.headers = matchingHeaders({ "x-request-id": "other-id" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "cli-expected-header-value-9c2e44" }],
    });
    const cli = await runCli({ args: [PUBLIC_URL, schemaPath], scenario: "header-assert-fail" });
    assert.equal(cli.code, 1);
    assert.match(cli.stdout, /Error code: RESPONSE_HEADER/);
    assertNoSecrets(collectOutputs(result, cli), ["expected-secret-id", ...CLI_FAIL_SENTINELS]);
  });

  test("T-C-08-11 actual header value absent from failure output and reports", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "expected-id" }],
    });
    transport.headers = matchingHeaders({ "x-request-id": "actual-secret-id" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "cli-expected-header-value-9c2e44" }],
    });
    const cli = await runCli({ args: [PUBLIC_URL, schemaPath], scenario: "header-assert-fail" });
    assert.equal(cli.code, 1);
    assert.match(cli.stdout, /Error code: RESPONSE_HEADER/);
    assertNoSecrets(collectOutputs(result, cli), ["actual-secret-id", ...CLI_FAIL_SENTINELS]);
  });

  test("T-C-08-12 complete header collection absent from failure output", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "abc" }],
    });
    transport.headers = matchingHeaders({ "x-other": "collection-secret" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "cli-expected-header-value-9c2e44" }],
    });
    const cli = await runCli({ args: [PUBLIC_URL, schemaPath], scenario: "header-assert-fail" });
    assert.equal(cli.code, 1);
    assertNoSecrets(collectOutputs(result, cli), ["collection-secret", "rawHeaders", ...CLI_FAIL_SENTINELS]);
  });

  test("T-C-08-13 invalid responseHeaders entries rejected", async () => {
    const invalid = [
      [{ name: "X-Request-Id" }],
      [{ name: "", value: "abc" }],
      [{ name: "X-Request-Id", value: "" }],
      [{ name: 1, value: "abc" }],
      [{ name: "X-Request-Id", value: "abc", extra: true }],
      ["not-an-object"],
    ];
    for (const responseHeaders of invalid) {
      cleanupRootConfig();
      schemaPath = setupRootConfigTest();
      writeConfig(ROOT, { responseHeaders });
      assertNoNetwork(await verifyContract({ url: PUBLIC_URL, schemaPath }));
    }
    await assertCliRejected(schemaPath);
  });

  test("T-C-08-14 sensitive-header assertion compares internally and does not print secrets", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "authorization", value: "expected-secret" }],
    });
    transport.headers = matchingHeaders({ authorization: "actual-secret" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    writeConfig(ROOT, {
      responseHeaders: [{ name: "authorization", value: "cli-expected-auth-value-9c2e44" }],
    });
    const cli = await runCli({ args: [PUBLIC_URL, schemaPath], scenario: "header-assert-fail" });
    assert.equal(result.status, "FAIL");
    assert.equal(cli.code, 1);
    assert.match(cli.stdout, /Error code: RESPONSE_HEADER/);
    assertNoSecrets(collectOutputs(result, cli), ["expected-secret", "actual-secret", ...CLI_FAIL_SENTINELS]);
  });

  test("T-C-08-15 duplicate header names rejected", async () => {
    writeConfig(ROOT, {
      responseHeaders: [
        { name: "X-Request-Id", value: "a" },
        { name: "x-request-id", value: "b" },
      ],
    });
    assertNoNetwork(await verifyContract({ url: PUBLIC_URL, schemaPath }));
    await assertCliRejected(schemaPath);
  });

  test("T-C-08-16 non-array responseHeaders rejected", async () => {
    writeConfig(ROOT, { responseHeaders: { name: "X-Request-Id", value: "abc" } });
    assertNoNetwork(await verifyContract({ url: PUBLIC_URL, schemaPath }));
    cleanupRootConfig();
    schemaPath = setupRootConfigTest();
    writeConfig(ROOT, { responseHeaders: "X-Request-Id" });
    assertNoNetwork(await verifyContract({ url: PUBLIC_URL, schemaPath }));
    await assertCliRejected(schemaPath);
  });

  test("T-C-08-17 responseHeaders empty array admitted and applies no assertions", async () => {
    writeConfig(ROOT, { responseHeaders: [] });
    transport.headers = matchingHeaders({ "x-request-id": "anything" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
  });

  test("T-C-08-18 assertion comparison uses separate rawHeaders values and does not comma-join", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Dup", value: "one" }],
    });
    transport.headers = matchingHeaders({ "x-dup": "one, two" });
    transport.rawHeaders = ["content-type", "application/json", "X-Dup", "one", "X-Dup", "two"];
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
  });

  test("T-C-08-19 ordinary single-value header exact match can PASS", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Dup", value: "one" }],
    });
    transport.rawHeaders = ["content-type", "application/json", "X-Dup", "one"];
    transport.headers = matchingHeaders({ "x-dup": "one" });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
  });

  test("T-C-08-20 ordinary multi-value header fails closed and does not use the joined headers string", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Dup", value: "one, two" }],
    });
    transport.headers = matchingHeaders({ "x-dup": "one, two" });
    transport.rawHeaders = ["content-type", "application/json", "X-Dup", "one", "X-Dup", "two"];
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.match(result.errors[0].message, /multiple values/);
    assertNoSecrets([formatReport(result), JSON.stringify(result)], ["one, two"]);
  });

  test("T-C-08-21 multiple Set-Cookie values remain separate and are not joined with commas", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "Set-Cookie", value: "cookie-two" }],
    });
    transport.headers = matchingHeaders({ "set-cookie": ["cookie-one", "cookie-two"] });
    transport.rawHeaders = [
      "content-type", "application/json",
      "Set-Cookie", "cookie-one",
      "Set-Cookie", "cookie-two",
    ];
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
  });

  test("T-C-08-22 Set-Cookie assertion passes on any exact separate match and does not split commas", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "Set-Cookie", value: "a=1, b=2" }],
    });
    transport.rawHeaders = ["content-type", "application/json", "Set-Cookie", "a=1, b=2"];
    transport.headers = matchingHeaders({ "set-cookie": ["a=1, b=2"] });
    const matched = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(matched.status, "PASS");

    writeConfig(ROOT, {
      responseHeaders: [{ name: "Set-Cookie", value: "cookie-three" }],
    });
    transport.rawHeaders = [
      "content-type", "application/json",
      "Set-Cookie", "cookie-one",
      "Set-Cookie", "cookie-two",
    ];
    transport.headers = matchingHeaders({ "set-cookie": ["cookie-one", "cookie-two"] });
    const missed = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(missed.status, "FAIL");
    assertNoSecrets([formatReport(missed), JSON.stringify(missed)], ["cookie-one", "cookie-two", "cookie-three"]);
  });

  test("T-C-08-23 multi-value header failures do not print values or the complete collection", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Dup", value: "expected-dup" }],
    });
    transport.headers = matchingHeaders({ "x-dup": "actual-one, actual-two", "x-other": "other-secret" });
    transport.rawHeaders = [
      "content-type", "application/json",
      "X-Dup", "actual-one",
      "X-Dup", "actual-two",
      "X-Other", "other-secret",
    ];
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Dup", value: "cli-expected-dup-1d88aa" }],
    });
    const cli = await runCli({ args: [PUBLIC_URL, schemaPath], scenario: "header-multi-fail" });
    assert.equal(cli.code, 1);
    assert.match(cli.stdout, /Error code: RESPONSE_HEADER/);
    assertNoSecrets(
      collectOutputs(result, cli),
      [
        "expected-dup",
        "actual-one",
        "actual-two",
        "other-secret",
        "cli-expected-dup-1d88aa",
        "cli-actual-one-1d88aa",
        "cli-actual-two-1d88aa",
        "cli-other-secret-1d88aa",
      ],
    );
  });

  test("T-C-08-24 header assertions run only after HTTP status and Content-Type pass", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "abc" }],
    });
    transport.status = 404;
    let result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.deepEqual(result.errors.map((error) => error.code), ["HTTP_STATUS"]);
    transport.status = 200;
    transport.headers = { "content-type": "text/plain" };
    result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.deepEqual(result.errors.map((error) => error.code), ["CONTENT_TYPE"]);
  });

  test("T-C-08-25 header-assertion failure skips JSON parsing and schema validation", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "abc" }],
    });
    transport.body = Buffer.from("not-json");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.errors[0].code, "RESPONSE_HEADER");
    assert.equal(result.errors.some((error) => error.code === "INVALID_JSON"), false);
    assert.equal(result.validation, null);
  });

  test("T-C-09-01 existing 115-test regression suite remains the baseline command", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    for (const file of [
      "classification", "cli", "network", "preflight", "reporting", "response",
      "schema", "ssrf-matrix", "dns-pinning", "tls-verification", "redirect-matrix",
      "size-boundary", "redaction-regression", "deep-external-ref",
      "increment-c-config", "increment-c-status", "increment-c-headers",
    ]) {
      assert.match(manifest.scripts.test, new RegExp(`tests/${file}\\.test\\.mjs`));
    }
    assert.match(manifest.scripts.test, /--experimental-test-module-mocks/);
    assert.match(manifest.scripts.test, /--import \.\/tests\/helpers\/register-mocks\.mjs/);
    assert.match(manifest.scripts.test, /--test-concurrency=1/);
  });

  test("T-C-09-02 existing suite files remain listed", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    for (const file of [
      "cli", "classification", "response", "reporting", "schema", "network",
      "ssrf-matrix", "dns-pinning", "tls-verification", "redirect-matrix",
      "size-boundary", "redaction-regression", "deep-external-ref", "preflight",
    ]) {
      assert.match(manifest.scripts.test, new RegExp(`tests/${file}\\.test\\.mjs`));
    }
  });

  test("T-C-09-03 default two-argument invocation still means GET, 200, JSON, and draft-07", async () => {
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    assert.equal(transport.lastOptions.method, "GET");
    assert.equal(result.http.status, 200);
    assert.equal(result.contract.draft, "http://json-schema.org/draft-07/schema#");
  });

  test("T-C-09-04 security controls remain enabled", async () => {
    const blocked = await verifyContract({ url: "https://localhost/resource", schemaPath });
    assert.equal(blocked.errors[0].code, "SSRF_BLOCKED");
    transport.scenario = "hang";
    const timed = await verifyContract({ url: PUBLIC_URL, schemaPath, timeoutMs: 40 });
    assert.equal(timed.errors[0].code, "TIMEOUT");
  });

  test("T-C-09-05 existing query and fragment redaction remain green", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?token=abcd#api_key=secret",
      schemaPath,
    });
    assert.equal(result.url.includes("abcd"), false);
    assert.equal(formatReport(result).includes("secret"), false);
  });

  test("T-C-09-06 leftover current-working-directory config cannot silently change the baseline", async () => {
    writeConfig(ROOT, { expectedStatus: 201 });
    cleanupRootConfig();
    schemaPath = setupRootConfigTest();
    transport.status = 201;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.errors[0].code, "HTTP_STATUS");
    assert.equal(fs.existsSync(path.join(ROOT, "verify-contract.config.json")), false);
  });

  test("T-C-09-07 no unauthorized documentation files are required by this suite", () => {
    assert.equal(fs.existsSync(path.join(ROOT, "README.md")), true);
    assert.equal(fs.existsSync(path.join(ROOT, "SKILL.md")), true);
  });

  test("T-C-09-08 mocked suite success is not proof of real DNS pinning or TLS handshake", () => {
    const mocks = fs.readFileSync(path.join(ROOT, "tests/helpers/register-mocks.mjs"), "utf8");
    const pinning = fs.readFileSync(path.join(ROOT, "tests/dns-pinning.test.mjs"), "utf8");
    const tls = fs.readFileSync(path.join(ROOT, "tests/tls-verification.test.mjs"), "utf8");
    assert.match(mocks, /mock\.module\("node:dns"/);
    assert.match(mocks, /mock\.module\("node:https"/);
    assert.match(mocks, /does not perform actual/);
    assert.match(pinning, /mocked DNS and HTTPS transport/);
    assert.match(pinning, /do not prove real HTTPS/);
    assert.match(tls, /from "\.\/helpers\/register-mocks\.mjs"/);
    assert.match(tls, /transport\.lastOptions\.rejectUnauthorized/);
  });

  test("T-C-09-09 invalid-configuration tests assert NOT_RUN and zero network", async () => {
    writeConfig(ROOT, "{");
    assertNoNetwork(await verifyContract({ url: PUBLIC_URL, schemaPath }));
    await assertCliRejected(schemaPath);
  });

  test("T-C-09-10 evaluation-order tests prove later stages are skipped", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "abc" }],
    });
    transport.status = 500;
    transport.headers = { "content-type": "text/plain" };
    transport.body = Buffer.from("not-json");
    const statusFail = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.deepEqual(statusFail.errors.map((error) => error.code), ["HTTP_STATUS"]);
  });

  test("T-C-09-11 network preflight still runs before contract evaluation", async () => {
    writeConfig(ROOT, { expectedStatus: 201 });
    const result = await verifyContract({ url: "https://localhost/resource", schemaPath });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "SSRF_BLOCKED");
    assert.equal(transport.requestCount, 0);
  });
});
