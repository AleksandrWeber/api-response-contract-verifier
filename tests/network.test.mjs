import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { verifyContract } from "../scripts/verify-contract.mjs";
import { transport } from "./helpers/register-mocks.mjs";
import {
  DRAFT_07_SCHEMA,
  PUBLIC_URL,
  makeTempDir,
  prepareProjectCwd,
  writeSchema,
} from "./helpers/fixtures.mjs";

describe("network and failure behavior", () => {
  let schemaPath;

  beforeEach(() => {
    prepareProjectCwd();
    schemaPath = writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
  });

  test("FAIL and TIMEOUT after a request attempt that exceeds the timeout", async () => {
    transport.scenario = "hang";
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath, timeoutMs: 40 });
    assert.equal(result.status, "FAIL");
    assert.equal(result.networkAttempted, true);
    assert.equal(result.errors[0].code, "TIMEOUT");
  });

  test("does not raise the timeout cap above 10 seconds", async () => {
    const result = await verifyContract({
      url: PUBLIC_URL,
      schemaPath,
      timeoutMs: 50_000,
    });
    assert.equal(result.status, "PASS");
    assert.equal(transport.lastOptions.timeout, 10000);
  });

  test("FAIL and does not follow redirects", async () => {
    transport.status = 302;
    transport.headers = { location: "https://127.0.0.1/private" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.networkAttempted, true);
    assert.equal(result.errors[0].code, "REDIRECT_BLOCKED");
    assert.equal(transport.requestCount, 1);
  });

  test("FAIL and TLS_FAILED when certificate verification fails", async () => {
    transport.scenario = "error";
    transport.errorCode = "CERT_HAS_EXPIRED";
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.networkAttempted, true);
    assert.equal(result.errors[0].code, "TLS_FAILED");
    assert.equal(transport.lastOptions.rejectUnauthorized, true);
  });

  test("FAIL and REQUEST_FAILED on connection failure", async () => {
    transport.scenario = "error";
    transport.errorCode = "ECONNREFUSED";
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.networkAttempted, true);
    assert.equal(result.errors[0].code, "REQUEST_FAILED");
  });

  test("FAIL and CONNECTION_FAILED when the response ends incomplete", async () => {
    transport.complete = false;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "CONNECTION_FAILED");
  });

  test("NOT_RUN when DNS resolution fails", async () => {
    const result = await verifyContract({
      url: "https://missing.example/resource",
      schemaPath,
    });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.networkAttempted, false);
    assert.equal(result.errors[0].code, "DNS_LOOKUP_FAILED");
    assert.equal(transport.requestCount, 0);
  });

  test("NOT_RUN when DNS lookup exceeds the timeout", async () => {
    const result = await verifyContract({
      url: "https://hang-dns.example/resource",
      schemaPath,
      timeoutMs: 40,
    });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.networkAttempted, false);
    assert.equal(result.errors[0].code, "DNS_LOOKUP_FAILED");
    assert.equal(transport.requestCount, 0);
  });

  test("NOT_RUN for a blocked hostname", async () => {
    const result = await verifyContract({
      url: "https://localhost/resource",
      schemaPath,
    });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.networkAttempted, false);
    assert.equal(result.errors[0].code, "SSRF_BLOCKED");
    assert.equal(transport.requestCount, 0);
  });

  test("NOT_RUN for a blocked literal IP", async () => {
    const result = await verifyContract({
      url: "https://127.0.0.1/resource",
      schemaPath,
    });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "SSRF_BLOCKED");
    assert.equal(transport.requestCount, 0);
  });

  test("NOT_RUN when DNS resolves to a blocked address", async () => {
    const result = await verifyContract({
      url: "https://private-dns.example/resource",
      schemaPath,
    });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.networkAttempted, false);
    assert.equal(result.errors[0].code, "SSRF_BLOCKED");
    assert.equal(transport.requestCount, 0);
  });

  test("pins the HTTPS lookup to the pre-checked public address", async () => {
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    assert.equal(transport.lastOptions.method, "GET");
    assert.equal(transport.lastOptions.rejectUnauthorized, true);
    assert.deepEqual(transport.lastPinned, [{ address: "8.8.8.8", family: 4 }]);
  });
});
