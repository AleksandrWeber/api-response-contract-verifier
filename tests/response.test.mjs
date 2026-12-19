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

describe("response handling", () => {
  let schemaPath;

  beforeEach(() => {
    prepareProjectCwd();
    schemaPath = writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
  });

  test("accepts HTTP 200 with application/json", async () => {
    transport.headers = { "content-type": "application/json; charset=utf-8" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    assert.equal(result.http.status, 200);
    assert.equal(result.http.contentType, "application/json; charset=utf-8");
  });

  test("FAIL for an HTTP status other than 200", async () => {
    transport.status = 404;
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.networkAttempted, true);
    assert.equal(result.errors[0].code, "HTTP_STATUS");
    assert.equal(result.http.status, 404);
  });

  test("FAIL for an incorrect Content-Type", async () => {
    transport.headers = { "content-type": "text/plain" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "CONTENT_TYPE");
  });

  test("FAIL for an invalid JSON response body", async () => {
    transport.body = Buffer.from("not-json");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "INVALID_JSON");
  });

  test("FAIL when the response body exceeds the configured limit", async () => {
    transport.body = Buffer.alloc(32, 97);
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath, maxBytes: 16 });
    assert.equal(result.status, "FAIL");
    assert.equal(result.networkAttempted, true);
    assert.equal(result.errors[0].code, "RESPONSE_TOO_LARGE");
  });

  test("FAIL when Content-Length exceeds the configured limit", async () => {
    transport.headers = {
      "content-type": "application/json",
      "content-length": "2000000",
    };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.networkAttempted, true);
    assert.equal(result.errors[0].code, "RESPONSE_TOO_LARGE");
  });

  test("does not raise the response-size cap above 1 MiB", async () => {
    transport.headers = {
      "content-type": "application/json",
      "content-length": "1048577",
    };
    const result = await verifyContract({
      url: PUBLIC_URL,
      schemaPath,
      maxBytes: 10_000_000,
    });
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "RESPONSE_TOO_LARGE");
  });
});
