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

function jsonBodyOfSize(size) {
  const prefix = '{"id":1,"pad":"';
  const suffix = '"}';
  const padLength = size - Buffer.byteLength(prefix + suffix);
  if (padLength < 0) throw new Error("Requested body size is too small.");
  return Buffer.from(prefix + "a".repeat(padLength) + suffix);
}

describe("response-size boundary regression", () => {
  let schemaPath;

  beforeEach(() => {
    prepareProjectCwd();
    schemaPath = writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
  });

  test("accepts a response of exactly 1,048,576 bytes", async () => {
    transport.body = jsonBodyOfSize(1048576);
    transport.headers = { "content-type": "application/json" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(transport.body.length, 1048576);
    assert.equal(result.status, "PASS");
    assert.equal(result.networkAttempted, true);
  });

  test("rejects a response of 1,048,577 bytes", async () => {
    transport.body = jsonBodyOfSize(1048577);
    transport.headers = { "content-type": "application/json" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(transport.body.length, 1048577);
    assert.equal(result.status, "FAIL");
    assert.equal(result.networkAttempted, true);
    assert.equal(result.errors[0].code, "RESPONSE_TOO_LARGE");
  });

  test("rejects an oversized streamed response without Content-Length", async () => {
    transport.body = jsonBodyOfSize(1048577);
    transport.headers = { "content-type": "application/json" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "RESPONSE_TOO_LARGE");
  });

  test("rejects a multi-chunk streamed response whose cumulative size exceeds 1,048,576 bytes", async () => {
    const body = jsonBodyOfSize(1048577);
    const firstChunk = body.subarray(0, 600000);
    const secondChunk = body.subarray(600000);
    assert.equal(firstChunk.length <= 1048576, true);
    assert.equal(secondChunk.length <= 1048576, true);
    assert.equal(firstChunk.length + secondChunk.length, 1048577);

    transport.body = [firstChunk, secondChunk];
    transport.headers = { "content-type": "application/json" };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.networkAttempted, true);
    assert.equal(result.errors[0].code, "RESPONSE_TOO_LARGE");
  });

  test("rejects an invalid Content-Length", async () => {
    transport.headers = {
      "content-type": "application/json",
      "content-length": "12ab",
    };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.networkAttempted, true);
    assert.equal(result.errors[0].code, "RESPONSE_TOO_LARGE");
  });

  test("does not allow caller configuration to raise the 1 MiB hard cap", async () => {
    transport.body = jsonBodyOfSize(1048577);
    transport.headers = { "content-type": "application/json" };
    const result = await verifyContract({
      url: PUBLIC_URL,
      schemaPath,
      maxBytes: 10_000_000,
    });
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "RESPONSE_TOO_LARGE");
  });
});
