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

describe("schema validation", () => {
  beforeEach(() => {
    prepareProjectCwd();
  });

  test("accepts a valid draft-07 schema and matching response", async () => {
    const schemaPath = writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    assert.equal(result.contract.status, "READY");
    assert.equal(result.contract.draft, "http://json-schema.org/draft-07/schema#");
  });

  test("FAIL on schema mismatch", async () => {
    const schemaPath = writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
    transport.body = Buffer.from('{"id":false}');
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "SCHEMA");
    assert.equal(result.validation.errors[0].keyword, "type");
  });

  test("NOT_RUN for an invalid JSON schema file", async () => {
    const schemaPath = writeSchema(makeTempDir(), "{not-json");
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.networkAttempted, false);
    assert.equal(result.errors[0].code, "INVALID_SCHEMA_JSON");
    assert.equal(transport.requestCount, 0);
  });

  test("NOT_RUN for an unsupported $schema draft", async () => {
    const schemaPath = writeSchema(makeTempDir(), {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
    });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.networkAttempted, false);
    assert.equal(result.errors[0].code, "UNSUPPORTED_DRAFT");
    assert.equal(transport.requestCount, 0);
  });

  test("NOT_RUN for an external $ref", async () => {
    const schemaPath = writeSchema(makeTempDir(), {
      $schema: "http://json-schema.org/draft-07/schema#",
      $ref: "https://example.com/external.schema.json",
    });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.networkAttempted, false);
    assert.equal(result.errors[0].code, "EXTERNAL_REF");
    assert.equal(transport.requestCount, 0);
  });

  test("NOT_RUN for an unresolved local $ref", async () => {
    const schemaPath = writeSchema(makeTempDir(), {
      $schema: "http://json-schema.org/draft-07/schema#",
      $ref: "#/$defs/missing",
    });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.networkAttempted, false);
    assert.equal(result.errors[0].code, "UNRESOLVED_REF");
    assert.equal(transport.requestCount, 0);
  });

  test("accepts a local $ref and $defs", async () => {
    const schemaPath = writeSchema(makeTempDir(), {
      $schema: "http://json-schema.org/draft-07/schema#",
      $defs: {
        id: { type: "integer" },
      },
      type: "object",
      required: ["id"],
      properties: {
        id: { $ref: "#/$defs/id" },
      },
    });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    assert.equal(result.contract.status, "READY");
  });

  test("NOT_RUN when the schema file is missing", async () => {
    const result = await verifyContract({
      url: PUBLIC_URL,
      schemaPath: "/tmp/api-rcv-missing-schema.json",
    });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.networkAttempted, false);
    assert.equal(result.errors[0].code, "FILE_READ");
    assert.equal(transport.requestCount, 0);
  });

  test("NOT_RUN when the schema document is not an object", async () => {
    const schemaPath = writeSchema(makeTempDir(), ["not", "an", "object"]);
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "SCHEMA_NOT_OBJECT");
    assert.equal(transport.requestCount, 0);
  });
});
