import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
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
      $schema: "https://example.invalid/unsupported-draft",
      type: "object",
    });
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.networkAttempted, false);
    assert.equal(result.errors[0].code, "UNSUPPORTED_DRAFT");
    assert.equal(transport.dnsLookupCount, 0);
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
    assert.equal(transport.dnsLookupCount, 0);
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

const DRAFT_07_URI = "http://json-schema.org/draft-07/schema#";
const DRAFT_2019_URI = "https://json-schema.org/draft/2019-09/schema";
const DRAFT_2020_URI = "https://json-schema.org/draft/2020-12/schema";

function objectSchema(extra = {}) {
  return {
    type: "object",
    required: ["id"],
    properties: { id: { type: "integer" } },
    ...extra,
  };
}

function assertNoNetwork(result) {
  assert.equal(result.status, "NOT_RUN");
  assert.equal(result.networkAttempted, false);
  assert.equal(transport.dnsLookupCount, 0);
  assert.equal(transport.requestCount, 0);
}

async function verifySchema(schema) {
  const schemaPath = writeSchema(makeTempDir(), schema);
  return verifyContract({ url: PUBLIC_URL, schemaPath });
}

describe("E1-BL-01 exact $schema URI admission", () => {
  beforeEach(() => {
    prepareProjectCwd();
  });

  test("T-E-01 omitted, empty, invalid, and non-string $schema fall back to draft-07", async () => {
    const omitted = await verifySchema(objectSchema());
    assert.equal(omitted.status, "PASS");
    assert.equal(omitted.contract.draft, DRAFT_07_URI);
    assert.equal(omitted.contract.warnings[0].code, "DRAFT_NOT_DECLARED");

    transport.reset();
    const empty = await verifySchema(objectSchema({ $schema: "" }));
    assert.equal(empty.status, "PASS");
    assert.equal(empty.contract.draft, DRAFT_07_URI);
    assert.equal(empty.contract.warnings[0].code, "DRAFT_NOT_DECLARED");

    transport.reset();
    const nonString = await verifySchema(objectSchema({ $schema: 7 }));
    assert.equal(nonString.contract.draft, DRAFT_07_URI);
    assert.equal(nonString.contract.warnings[0].code, "DRAFT_NOT_DECLARED");
    assert.notEqual(nonString.errors[0]?.code, "UNSUPPORTED_DRAFT");
    assert.equal(nonString.status, "NOT_RUN");
    assert.equal(nonString.errors[0].code, "AJV_COMPILE");
    assert.equal(nonString.networkAttempted, false);
    assert.equal(transport.dnsLookupCount, 0);
    assert.equal(transport.requestCount, 0);

    transport.reset();
    const invalid = await verifySchema(objectSchema({ $schema: { uri: DRAFT_2020_URI } }));
    assert.equal(invalid.contract.draft, DRAFT_07_URI);
    assert.equal(invalid.contract.warnings[0].code, "DRAFT_NOT_DECLARED");
    assert.notEqual(invalid.errors[0]?.code, "UNSUPPORTED_DRAFT");
    assert.equal(invalid.status, "NOT_RUN");
    assert.equal(invalid.errors[0].code, "AJV_COMPILE");
    assert.equal(invalid.networkAttempted, false);
    assert.equal(transport.dnsLookupCount, 0);
    assert.equal(transport.requestCount, 0);
  });

  test("T-E-02 exact official draft-07 URI is admitted", async () => {
    const result = await verifySchema(objectSchema({ $schema: DRAFT_07_URI }));
    assert.equal(result.status, "PASS");
    assert.equal(result.contract.status, "READY");
    assert.equal(result.contract.draft, DRAFT_07_URI);
    assert.deepEqual(result.contract.warnings, []);
  });

  test("T-E-03 exact official draft-2019-09 URI is admitted and compiles", async () => {
    const result = await verifySchema(objectSchema({ $schema: DRAFT_2019_URI }));
    assert.equal(result.status, "PASS");
    assert.equal(result.contract.status, "READY");
    assert.equal(result.contract.draft, DRAFT_2019_URI);
  });

  test("T-E-04 exact official draft-2020-12 URI is admitted and compiles", async () => {
    const result = await verifySchema(objectSchema({ $schema: DRAFT_2020_URI }));
    assert.equal(result.status, "PASS");
    assert.equal(result.contract.status, "READY");
    assert.equal(result.contract.draft, DRAFT_2020_URI);
  });

  test("T-E-05 URI matching is exact and near-matches are rejected", async () => {
    const admitted = await verifySchema(objectSchema({ $schema: DRAFT_2020_URI }));
    assert.equal(admitted.contract.status, "READY");

    transport.reset();
    const nearMatch = await verifySchema(objectSchema({
      $schema: "https://json-schema.org/draft/2020-12/schema/",
    }));
    assertNoNetwork(nearMatch);
    assert.equal(nearMatch.errors[0].code, "UNSUPPORTED_DRAFT");
  });

  test("T-E-06 unsupported non-empty string URI produces NOT_RUN / UNSUPPORTED_DRAFT", async () => {
    const result = await verifySchema(objectSchema({
      $schema: "https://json-schema.org/draft/2019-09/schema#",
    }));
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "UNSUPPORTED_DRAFT");
    assert.equal(result.contract.warnings.some((warning) => warning.code === "DRAFT_NOT_DECLARED"), false);
    assert.equal(result.networkAttempted, false);
    assert.equal(transport.dnsLookupCount, 0);
    assert.equal(transport.requestCount, 0);
  });

  test("T-E-07 HTTP, case, alias, and trailing-# variants are rejected", async () => {
    const variants = [
      "http://json-schema.org/draft/2019-09/schema",
      "http://json-schema.org/draft/2020-12/schema",
      "HTTP://json-schema.org/draft-07/schema#",
      "https://JSON-SCHEMA.org/draft/2019-09/schema",
      "https://json-schema.org/draft/2020-12/SCHEMA",
      "draft-07",
      "draft-2019-09",
      "2020-12",
      "https://json-schema.org/draft/2019-09/schema#",
      "https://json-schema.org/draft/2020-12/schema#",
    ];
    for (const uri of variants) {
      transport.reset();
      const result = await verifySchema(objectSchema({ $schema: uri }));
      assert.equal(result.status, "NOT_RUN", uri);
      assert.equal(result.errors[0].code, "UNSUPPORTED_DRAFT", uri);
      assert.equal(result.networkAttempted, false, uri);
      assert.equal(transport.dnsLookupCount, 0, uri);
      assert.equal(transport.requestCount, 0, uri);
    }
  });

  test("T-E-08 unsupported drafts fail before DNS and HTTP", async () => {
    const result = await verifySchema(objectSchema({
      $schema: "http://json-schema.org/draft-07/schema",
    }));
    assertNoNetwork(result);
    assert.equal(result.errors[0].code, "UNSUPPORTED_DRAFT");
  });

  test("T-E-09 existing draft-07 validation behavior is preserved", async () => {
    const valid = await verifySchema(DRAFT_07_SCHEMA);
    assert.equal(valid.status, "PASS");
    assert.equal(valid.contract.draft, DRAFT_07_URI);

    transport.reset();
    transport.body = Buffer.from('{"id":false}');
    const mismatch = await verifySchema(DRAFT_07_SCHEMA);
    assert.equal(mismatch.status, "FAIL");
    assert.equal(mismatch.errors[0].code, "SCHEMA");
  });
});

const EXTERNAL_HTTPS_REF = "https://example.com/external.schema.json";
const FILE_FORM_REF = "other.json";

function assertExternalRefIsolation(result) {
  assert.equal(result.status, "NOT_RUN");
  assert.equal(result.contract.status, "UNSUPPORTED");
  assert.equal(result.errors[0].code, "EXTERNAL_REF");
  assert.equal(result.networkAttempted, false);
  assert.equal(transport.dnsLookupCount, 0);
  assert.equal(transport.requestCount, 0);
}

async function verifyWithReadSpy(schemaPath) {
  const reads = [];
  const originalReadFileSync = fs.readFileSync;
  fs.readFileSync = function patchedReadFileSync(filePath, ...rest) {
    reads.push(String(filePath));
    return originalReadFileSync.call(this, filePath, ...rest);
  };
  try {
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    return { result, reads };
  } finally {
    fs.readFileSync = originalReadFileSync;
  }
}

describe("E1-BL-03 external $ref rejection and network isolation", () => {
  beforeEach(() => {
    prepareProjectCwd();
  });

  test("T-E-44 Draft-07 HTTPS external $ref is EXTERNAL_REF before DNS and HTTP", async () => {
    const result = await verifySchema({
      $schema: DRAFT_07_URI,
      $ref: EXTERNAL_HTTPS_REF,
    });
    assertExternalRefIsolation(result);
    assert.equal(result.contract.draft, DRAFT_07_URI);
  });

  test("T-E-45 Draft-2019-09 HTTPS external $ref is EXTERNAL_REF before DNS and HTTP", async () => {
    const result = await verifySchema({
      $schema: DRAFT_2019_URI,
      $ref: EXTERNAL_HTTPS_REF,
    });
    assertExternalRefIsolation(result);
    assert.equal(result.contract.draft, DRAFT_2019_URI);
  });

  test("T-E-46 Draft-2020-12 HTTPS external $ref is EXTERNAL_REF before DNS and HTTP", async () => {
    const result = await verifySchema({
      $schema: DRAFT_2020_URI,
      $ref: EXTERNAL_HTTPS_REF,
    });
    assertExternalRefIsolation(result);
    assert.equal(result.contract.draft, DRAFT_2020_URI);
  });

  test("T-E-47 Draft-07 file-form $ref is EXTERNAL_REF and does not load other.json", async () => {
    const directory = makeTempDir();
    const otherPath = writeSchema(directory, {
      $schema: DRAFT_07_URI,
      type: "object",
      required: ["id"],
      properties: { id: { type: "integer" } },
    }, FILE_FORM_REF);
    const schemaPath = writeSchema(directory, {
      $schema: DRAFT_07_URI,
      $ref: FILE_FORM_REF,
    });
    const otherBefore = fs.readFileSync(otherPath, "utf8");
    const { result, reads } = await verifyWithReadSpy(schemaPath);
    assertExternalRefIsolation(result);
    assert.equal(result.contract.draft, DRAFT_07_URI);
    assert.equal(fs.existsSync(otherPath), true);
    assert.equal(fs.readFileSync(otherPath, "utf8"), otherBefore);
    assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(schemaPath)), true);
    assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(otherPath)), false);
  });

  test("T-E-48 Draft-2019-09 file-form $ref is EXTERNAL_REF and does not load other.json", async () => {
    const directory = makeTempDir();
    const otherPath = writeSchema(directory, {
      $schema: DRAFT_2019_URI,
      type: "object",
      required: ["id"],
      properties: { id: { type: "integer" } },
    }, FILE_FORM_REF);
    const schemaPath = writeSchema(directory, {
      $schema: DRAFT_2019_URI,
      $ref: FILE_FORM_REF,
    });
    const otherBefore = fs.readFileSync(otherPath, "utf8");
    const { result, reads } = await verifyWithReadSpy(schemaPath);
    assertExternalRefIsolation(result);
    assert.equal(result.contract.draft, DRAFT_2019_URI);
    assert.equal(fs.existsSync(otherPath), true);
    assert.equal(fs.readFileSync(otherPath, "utf8"), otherBefore);
    assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(schemaPath)), true);
    assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(otherPath)), false);
  });

  test("T-E-49 Draft-2020-12 file-form $ref is EXTERNAL_REF and does not load other.json", async () => {
    const directory = makeTempDir();
    const otherPath = writeSchema(directory, {
      $schema: DRAFT_2020_URI,
      type: "object",
      required: ["id"],
      properties: { id: { type: "integer" } },
    }, FILE_FORM_REF);
    const schemaPath = writeSchema(directory, {
      $schema: DRAFT_2020_URI,
      $ref: FILE_FORM_REF,
    });
    const otherBefore = fs.readFileSync(otherPath, "utf8");
    const { result, reads } = await verifyWithReadSpy(schemaPath);
    assertExternalRefIsolation(result);
    assert.equal(result.contract.draft, DRAFT_2020_URI);
    assert.equal(fs.existsSync(otherPath), true);
    assert.equal(fs.readFileSync(otherPath, "utf8"), otherBefore);
    assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(schemaPath)), true);
    assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(otherPath)), false);
  });
});
