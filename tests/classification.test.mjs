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

describe("result classification", () => {
  let schemaPath;

  beforeEach(() => {
    prepareProjectCwd();
    schemaPath = writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
  });

  test("PASS when HTTP 200 JSON matches the local schema", async () => {
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    assert.equal(result.networkAttempted, true);
    assert.equal(result.http.status, 200);
    assert.equal(result.validation.valid, true);
    assert.deepEqual(result.errors, []);
  });

  test("FAIL when the response does not match the schema", async () => {
    transport.body = Buffer.from('{"id":"nope"}');
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.networkAttempted, true);
    assert.equal(result.validation.valid, false);
    assert.equal(result.errors[0].code, "SCHEMA");
  });

  test("NOT_RUN when the URL is rejected before a request", async () => {
    const result = await verifyContract({ url: "http://api.example.com/resource", schemaPath });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.networkAttempted, false);
    assert.equal(result.errors[0].code, "HTTPS_REQUIRED");
    assert.equal(transport.requestCount, 0);
  });

  test("NOT_RUN when the schema is rejected before a request", async () => {
    const invalidSchema = writeSchema(makeTempDir(), "{");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath: invalidSchema });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.networkAttempted, false);
    assert.equal(result.errors[0].code, "INVALID_SCHEMA_JSON");
    assert.equal(transport.requestCount, 0);
  });

  test("FAIL after a request attempt that times out", async () => {
    transport.scenario = "hang";
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath, timeoutMs: 40 });
    assert.equal(result.status, "FAIL");
    assert.equal(result.networkAttempted, true);
    assert.equal(result.errors[0].code, "TIMEOUT");
  });
});
