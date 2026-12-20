import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import {
  assertCliRejected,
  assertNoNetwork,
  cleanupRootConfig,
  formatReport,
  runCli,
  setupRootConfigTest,
  transport,
  verifyContract,
  writeConfig,
  PUBLIC_URL,
  ROOT,
} from "./helpers/increment-c.mjs";

describe("Increment C status, Content-Type, and redirect invariants", () => {
  let schemaPath;

  beforeEach(() => {
    schemaPath = setupRootConfigTest();
  });

  afterEach(() => {
    cleanupRootConfig();
  });

  test("T-C-04-01 default path text/plain is FAIL / CONTENT_TYPE", async () => {
    transport.headers = { "content-type": "text/plain" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "CONTENT_TYPE");
  });

  test("T-C-04-02 configured path text/plain is FAIL / CONTENT_TYPE", async () => {
    writeConfig(ROOT, { expectedStatus: 200 });
    transport.headers = { "content-type": "text/plain" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.errors[0].code, "CONTENT_TYPE");
  });

  test("T-C-04-03 application/json with charset remains accepted", async () => {
    transport.headers = { "content-type": "application/json; charset=utf-8" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
  });

  test("T-C-04-04 Content-Type override field rejected", async () => {
    writeConfig(ROOT, { contentType: "text/plain" });
    assertNoNetwork(await verifyContract({ url: PUBLIC_URL, schemaPath }));
    cleanupRootConfig();
    schemaPath = setupRootConfigTest();
    writeConfig(ROOT, { expectedContentType: "text/plain" });
    assertNoNetwork(await verifyContract({ url: PUBLIC_URL, schemaPath }));
    await assertCliRejected(schemaPath);
  });

  test("T-C-04-05 configured success still requires application/json", async () => {
    writeConfig(ROOT, { expectedStatus: 201 });
    transport.status = 201;
    transport.headers = { "content-type": "text/plain" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "CONTENT_TYPE");
  });

  test("T-C-04-06 content-type header assertion does not override the fixed media-type rule", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "content-type", value: "text/plain" }],
    });
    transport.headers = { "content-type": "text/plain" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.errors[0].code, "CONTENT_TYPE");
    assert.equal(result.errors.some((error) => error.code === "RESPONSE_HEADER"), false);
  });

  test("T-C-04-07 status failure does not evaluate or report Content-Type", async () => {
    transport.status = 404;
    transport.headers = { "content-type": "text/plain" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.deepEqual(result.errors.map((error) => error.code), ["HTTP_STATUS"]);
  });

  test("T-C-04-08 Content-Type failure skips header assertions, JSON, and schema", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "abc" }],
    });
    transport.headers = { "content-type": "text/plain" };
    transport.body = Buffer.from("not-json");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.deepEqual(result.errors.map((error) => error.code), ["CONTENT_TYPE"]);
    assert.equal(result.validation, null);
  });

  test("T-C-05-01 absent config keeps expected status 200", async () => {
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    transport.status = 201;
    const mismatch = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(mismatch.errors[0].message, "The HTTP status is 201; the expected status is 200.");
  });

  test("T-C-05-02 omitted expectedStatus keeps expected status 200", async () => {
    writeConfig(ROOT, { responseHeaders: [] });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
  });

  test("T-C-05-03 expectedStatus 201 with HTTP 201 can PASS", async () => {
    writeConfig(ROOT, { expectedStatus: 201 });
    transport.status = 201;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
  });

  test("T-C-05-04 expectedStatus 201 with HTTP 200 is FAIL / HTTP_STATUS", async () => {
    writeConfig(ROOT, { expectedStatus: 201 });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "HTTP_STATUS");
  });

  test("T-C-05-05 expectedStatus 200 preserves current 200 rule", async () => {
    writeConfig(ROOT, { expectedStatus: 200 });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
  });

  test("T-C-05-06 JSON array expectedStatus rejected", async () => {
    writeConfig(ROOT, { expectedStatus: [200, 201] });
    assertNoNetwork(await verifyContract({ url: PUBLIC_URL, schemaPath }));
    await assertCliRejected(schemaPath);
  });

  test("T-C-05-07 non-integer expectedStatus values rejected", async () => {
    for (const expectedStatus of [{ status: 201 }, "201", true, null, 201.5]) {
      cleanupRootConfig();
      schemaPath = setupRootConfigTest();
      writeConfig(ROOT, { expectedStatus });
      assertNoNetwork(await verifyContract({ url: PUBLIC_URL, schemaPath }));
    }
    await assertCliRejected(schemaPath);
  });

  test("T-C-05-08 configured 201 still requires JSON and schema match", async () => {
    writeConfig(ROOT, { expectedStatus: 201 });
    transport.status = 201;
    transport.body = Buffer.from('{"id":"nope"}');
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "SCHEMA");
  });

  test("T-C-05-09 two-argument CLI unchanged with expectedStatus present", async () => {
    writeConfig(ROOT, { expectedStatus: 201 });
    const cli = await runCli({ args: [PUBLIC_URL, schemaPath], scenario: "status-201" });
    assert.equal(cli.code, 0);
    assert.match(cli.stdout, /HTTP status: 201/);
    assert.match(cli.stdout, /Final result: PASS/);
    const extra = await runCli({
      args: [PUBLIC_URL, schemaPath, "verify-contract.config.json"],
      scenario: "status-201",
    });
    assert.equal(extra.code, 2);
  });

  test("T-C-05-10 expectedStatus 200 and 599 admitted", async () => {
    writeConfig(ROOT, { expectedStatus: 200 });
    assert.equal((await verifyContract({ url: PUBLIC_URL, schemaPath })).status, "PASS");
    writeConfig(ROOT, { expectedStatus: 599 });
    transport.status = 599;
    assert.equal((await verifyContract({ url: PUBLIC_URL, schemaPath })).status, "PASS");
  });

  test("T-C-05-11 expectedStatus below 200 or above 599 rejected", async () => {
    for (const expectedStatus of [199, 0, -1, 600]) {
      cleanupRootConfig();
      schemaPath = setupRootConfigTest();
      writeConfig(ROOT, { expectedStatus });
      assertNoNetwork(await verifyContract({ url: PUBLIC_URL, schemaPath }));
    }
    await assertCliRejected(schemaPath);
  });

  test("T-C-05-12 prohibited expectedStatus values rejected", async () => {
    for (const expectedStatus of [300, 301, 302, 303, 307, 308]) {
      cleanupRootConfig();
      schemaPath = setupRootConfigTest();
      writeConfig(ROOT, { expectedStatus });
      assertNoNetwork(await verifyContract({ url: PUBLIC_URL, schemaPath }));
    }
    await assertCliRejected(schemaPath);
  });

  test("T-C-05-13 expectedStatus 304 admitted but is not overall PASS by itself", async () => {
    writeConfig(ROOT, { expectedStatus: 304 });
    transport.status = 304;
    transport.headers = { "content-type": "text/plain" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.notEqual(result.status, "PASS");
    assert.equal(result.errors[0].code, "CONTENT_TYPE");
  });

  test("T-C-05-14 status mismatch remains FAIL / HTTP_STATUS", async () => {
    writeConfig(ROOT, { expectedStatus: 201 });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "HTTP_STATUS");
  });

  test("T-C-05-15 HTTP_STATUS message identifies actual and expected status", async () => {
    writeConfig(ROOT, { expectedStatus: 201 });
    transport.body = Buffer.from('{"id":1,"token":"status-secret"}');
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.errors[0].message, "The HTTP status is 200; the expected status is 201.");
    assert.equal(formatReport(result).includes("status-secret"), false);
  });

  test("T-C-05-16 status failure skips Content-Type, headers, JSON, and schema", async () => {
    writeConfig(ROOT, {
      expectedStatus: 201,
      responseHeaders: [{ name: "X-Request-Id", value: "abc" }],
    });
    transport.headers = { "content-type": "text/plain" };
    transport.body = Buffer.from("not-json");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.deepEqual(result.errors.map((error) => error.code), ["HTTP_STATUS"]);
    assert.equal(result.validation, null);
  });

  test("T-C-05-17 expectedStatus 304 with actual 304 still requires application/json", async () => {
    writeConfig(ROOT, { expectedStatus: 304 });
    transport.status = 304;
    transport.headers = { "content-type": "text/plain" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.notEqual(result.status, "PASS");
    assert.equal(result.errors[0].code, "CONTENT_TYPE");
  });

  test("T-C-05-18 expectedStatus 304 still requires JSON parsing and schema validation", async () => {
    writeConfig(ROOT, { expectedStatus: 304 });
    transport.status = 304;
    transport.body = Buffer.from("");
    const empty = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.notEqual(empty.status, "PASS");
    transport.body = Buffer.from("not-json");
    const invalid = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(invalid.errors[0].code, "INVALID_JSON");
    transport.body = Buffer.from('{"id":"nope"}');
    const schemaFail = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(schemaFail.status, "FAIL");
    assert.equal(schemaFail.errors[0].code, "SCHEMA");
    assert.equal(schemaFail.validation.valid, false);
  });

  test("T-C-05-19 range-valid status 204 does not skip later stages", async () => {
    writeConfig(ROOT, { expectedStatus: 204 });
    transport.status = 204;
    transport.headers = { "content-type": "text/plain" };
    const typeFail = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(typeFail.errors[0].code, "CONTENT_TYPE");
    transport.headers = { "content-type": "application/json" };
    transport.body = Buffer.from("not-json");
    const jsonFail = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(jsonFail.errors[0].code, "INVALID_JSON");
  });

  test("T-C-06-01 default-path redirect matrix remains FAIL / REDIRECT_BLOCKED", async () => {
    for (const status of [301, 302, 303, 307, 308]) {
      transport.status = status;
      transport.headers = { location: "https://127.0.0.1/private", "content-type": "application/json" };
      const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assert.equal(result.errors[0].code, "REDIRECT_BLOCKED");
    }
  });

  test("T-C-06-02 configured admissible expectedStatus still blocks redirects", async () => {
    writeConfig(ROOT, { expectedStatus: 201 });
    for (const status of [301, 302, 303, 307, 308]) {
      transport.status = status;
      transport.headers = { location: "https://127.0.0.1/private", "content-type": "application/json" };
      const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assert.equal(result.errors[0].code, "REDIRECT_BLOCKED");
    }
  });

  test("T-C-06-03 expected-status override never PASSes a blocked redirect", async () => {
    writeConfig(ROOT, { expectedStatus: 201 });
    transport.status = 301;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.notEqual(result.status, "PASS");
    assert.equal(result.errors[0].code, "REDIRECT_BLOCKED");
  });

  test("T-C-06-04 redirect request count remains 1", async () => {
    writeConfig(ROOT, { expectedStatus: 200 });
    transport.status = 302;
    transport.headers = { location: "https://api.example.com/next", "content-type": "application/json" };
    await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(transport.requestCount, 1);
  });

  test("T-C-06-05 default-path HTTP 300 remains FAIL / HTTP_STATUS", async () => {
    transport.status = 300;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.errors[0].code, "HTTP_STATUS");
  });

  test("T-C-06-06 configured-path HTTP 300 remains FAIL / HTTP_STATUS", async () => {
    writeConfig(ROOT, { expectedStatus: 200 });
    transport.status = 300;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.errors[0].code, "HTTP_STATUS");
  });

  test("T-C-06-07 HTTP 300 is not classified as REDIRECT_BLOCKED", async () => {
    writeConfig(ROOT, { expectedStatus: 201 });
    transport.status = 300;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.errors[0].code, "HTTP_STATUS");
    assert.notEqual(result.errors[0].code, "REDIRECT_BLOCKED");
  });

  test("T-C-06-08 blocked redirect list remains 301/302/303/307/308", async () => {
    writeConfig(ROOT, { expectedStatus: 304 });
    transport.status = 304;
    const allowed = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(allowed.status, "PASS");
    transport.status = 305;
    const other = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(other.errors[0].code, "HTTP_STATUS");
  });

  test("T-C-06-09 prohibited expectedStatus never reaches a live 300 or redirect response", async () => {
    writeConfig(ROOT, { expectedStatus: 302 });
    transport.status = 302;
    assertNoNetwork(await verifyContract({ url: PUBLIC_URL, schemaPath }));
    await assertCliRejected(schemaPath);
  });

  test("T-C-06-10 blocked redirect does not enter later evaluation stages", async () => {
    writeConfig(ROOT, {
      responseHeaders: [{ name: "X-Request-Id", value: "abc" }],
    });
    transport.status = 302;
    transport.headers = { location: "https://127.0.0.1/private", "content-type": "text/plain" };
    transport.body = Buffer.from("not-json");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.deepEqual(result.errors.map((error) => error.code), ["REDIRECT_BLOCKED"]);
    assert.equal(result.http, null);
    assert.equal(result.validation, null);
  });

  test("T-C-06-11 HTTP 300 uses HTTP_STATUS message with actual 300 and skips later stages", async () => {
    transport.status = 300;
    transport.headers = { "content-type": "text/plain" };
    transport.body = Buffer.from("not-json");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.errors[0].message, "The HTTP status is 300; the expected status is 200.");
    assert.deepEqual(result.errors.map((error) => error.code), ["HTTP_STATUS"]);
    assert.equal(result.validation, null);
  });
});
