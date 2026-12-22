import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, test } from "node:test";
import { verifyContract } from "../scripts/verify-contract.mjs";
import { transport } from "./helpers/register-mocks.mjs";
import {
  DRAFT_07_SCHEMA,
  PUBLIC_URL,
  SCRIPT,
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

const ANCHOR_DRAFTS = [
  ["Draft 2019-09", DRAFT_2019_URI],
  ["Draft 2020-12", DRAFT_2020_URI],
];

function rootAnchorSchema(uri, extra = {}) {
  return {
    $schema: uri,
    $anchor: "user",
    type: "object",
    required: ["id"],
    properties: {
      id: { type: "integer" },
      self: { $ref: "#user" },
    },
    ...extra,
  };
}

function nestedAnchorSchema(uri) {
  return {
    $schema: uri,
    type: "object",
    required: ["item"],
    properties: {
      item: { $ref: "#node" },
    },
    $defs: {
      node: { $anchor: "node", type: "string" },
    },
  };
}

function assertFailedAnchorIsolation(result, code) {
  assert.equal(result.status, "NOT_RUN");
  assert.equal(result.networkAttempted, false);
  assert.equal(result.errors[0].code, code);
  assert.equal(transport.dnsLookupCount, 0);
  assert.equal(transport.requestCount, 0);
}

describe("E1-BL-04 standard $anchor support", () => {
  beforeEach(() => {
    prepareProjectCwd();
  });

  test("T-E-19 valid root-level $anchor declaration and in-document $ref resolution", async () => {
    for (const [label, uri] of ANCHOR_DRAFTS) {
      transport.reset();
      const declared = await verifySchema({
        $schema: uri,
        $anchor: "user",
        type: "object",
        required: ["id"],
        properties: { id: { type: "integer" } },
      });
      assert.equal(declared.status, "PASS", label);
      assert.equal(declared.contract.status, "READY", label);
      assert.equal(declared.contract.draft, uri, label);

      transport.reset();
      transport.body = Buffer.from('{"id":1,"self":{"id":2}}');
      const resolved = await verifySchema(rootAnchorSchema(uri));
      assert.equal(resolved.status, "PASS", label);
      assert.equal(resolved.contract.status, "READY", label);

      transport.reset();
      transport.body = Buffer.from('{"id":1,"self":{"id":"bad"}}');
      const mismatched = await verifySchema(rootAnchorSchema(uri));
      assert.equal(mismatched.status, "FAIL", label);
      assert.equal(mismatched.errors[0].code, "SCHEMA", label);

      transport.reset();
      transport.body = Buffer.from('{"id":1,"copy":1}');
      const pointer = await verifySchema({
        $schema: uri,
        $anchor: "user",
        type: "object",
        required: ["id"],
        properties: {
          id: { type: "integer" },
          copy: { $ref: "#/properties/id" },
        },
      });
      assert.equal(pointer.status, "PASS", `${label} JSON Pointer`);

      transport.reset();
      transport.body = Buffer.from('{"id":1,"self":{"id":2}}');
      const withId = await verifySchema(rootAnchorSchema(uri, { $id: "https://example.test/contract" }));
      assert.equal(withId.status, "PASS", `${label} $id`);
    }
  });

  test("T-E-20 valid nested $anchor declaration and in-document $ref resolution", async () => {
    for (const [label, uri] of ANCHOR_DRAFTS) {
      transport.reset();
      transport.body = Buffer.from('{"item":"ok"}');
      const resolved = await verifySchema(nestedAnchorSchema(uri));
      assert.equal(resolved.status, "PASS", label);
      assert.equal(resolved.contract.status, "READY", label);
      assert.equal(resolved.contract.draft, uri, label);

      transport.reset();
      transport.body = Buffer.from('{"item":1}');
      const mismatched = await verifySchema(nestedAnchorSchema(uri));
      assert.equal(mismatched.status, "FAIL", label);
      assert.equal(mismatched.errors[0].code, "SCHEMA", label);
    }
  });

  test("T-E-21 unresolved standard $anchor and local JSON Pointer references", async () => {
    for (const [label, uri] of ANCHOR_DRAFTS) {
      transport.reset();
      const missingAnchor = await verifySchema({
        $schema: uri,
        $ref: "#missingAnchor",
      });
      assertFailedAnchorIsolation(missingAnchor, "UNRESOLVED_REF");
      assert.equal(missingAnchor.contract.draft, uri, label);

      transport.reset();
      const missingPointer = await verifySchema({
        $schema: uri,
        $ref: "#/$defs/missing",
      });
      assertFailedAnchorIsolation(missingPointer, "UNRESOLVED_REF");
      assert.equal(missingPointer.contract.draft, uri, label);
    }
  });

  test("T-E-22 strict mode, $anchor registration, and unknown-keyword rejection", async () => {
    const source = fs.readFileSync(SCRIPT, "utf8");
    assert.match(source, /new Compiler\(\{ strict: true, allErrors: true \}\)/);
    assert.match(source, /ajv\.addKeyword\("\$anchor"\)/);
    assert.equal(source.includes("strict: false"), false);
    assert.equal(source.includes("strictSchema: false"), false);
    assert.equal(source.includes("compileAsync"), false);
    assert.equal(source.includes("loadSchema"), false);
    assert.equal(source.includes('ajv.addKeyword("$dynamicAnchor")'), false);
    assert.equal(source.includes('ajv.addKeyword("$dynamicRef")'), false);
    assert.equal(source.includes('ajv.addKeyword("$recursiveAnchor")'), false);
    assert.equal(source.includes('ajv.addKeyword("$recursiveRef")'), false);

    for (const [label, uri] of ANCHOR_DRAFTS) {
      transport.reset();
      const unknown = await verifySchema({
        $schema: uri,
        $anchor: "user",
        type: "object",
        required: ["id"],
        properties: { id: { type: "integer" } },
        notARealKeyword: true,
      });
      assertFailedAnchorIsolation(unknown, "AJV_COMPILE");
      assert.equal(unknown.contract.draft, uri, label);
    }
  });

  test("T-E-23 standard anchor syntax, invalid values, and duplicate anchors", async () => {
    for (const [label, uri] of ANCHOR_DRAFTS) {
      transport.reset();
      const validName = await verifySchema({
        $schema: uri,
        $anchor: "user",
        type: "object",
        required: ["id"],
        properties: { id: { type: "integer" } },
      });
      assert.equal(validName.status, "PASS", label);

      for (const invalid of ["1bad", "", "has space"]) {
        transport.reset();
        const result = await verifySchema({
          $schema: uri,
          $anchor: invalid,
          type: "string",
        });
        assertFailedAnchorIsolation(result, "AJV_COMPILE");
      }

      transport.reset();
      const nonString = await verifySchema({
        $schema: uri,
        $anchor: 12,
        type: "string",
      });
      assertFailedAnchorIsolation(nonString, "AJV_COMPILE");

      transport.reset();
      const duplicate = await verifySchema({
        $schema: uri,
        $anchor: "user",
        type: "object",
        $defs: {
          other: { $anchor: "user", type: "string" },
        },
      });
      assertFailedAnchorIsolation(duplicate, "AJV_COMPILE");
    }
  });

  test("T-E-24 Draft-07 compiler and validation behavior remain unchanged", async () => {
    const source = fs.readFileSync(SCRIPT, "utf8");
    assert.match(source, /function compilerForDraft\(draft, loaded\) \{\n  if \(draft === DRAFT_2019_09\) return loaded\.Ajv2019;\n  if \(draft === DRAFT_2020_12\) return loaded\.Ajv2020;\n  return loaded\.Ajv;\n\}/);
    assert.match(source, /if \(supportsStandardAnchor\(draft\)\) \{\n      ajv\.addKeyword\("\$anchor"\);/);

    transport.reset();
    const valid = await verifySchema(DRAFT_07_SCHEMA);
    assert.equal(valid.status, "PASS");
    assert.equal(valid.contract.draft, DRAFT_07_URI);

    transport.reset();
    const localRef = await verifySchema({
      $schema: DRAFT_07_URI,
      $defs: { id: { type: "integer" } },
      type: "object",
      required: ["id"],
      properties: { id: { $ref: "#/$defs/id" } },
    });
    assert.equal(localRef.status, "PASS");

    transport.reset();
    const draft07Anchor = await verifySchema({
      $schema: DRAFT_07_URI,
      $anchor: "user",
      type: "object",
      required: ["id"],
      properties: { id: { type: "integer" } },
    });
    assertFailedAnchorIsolation(draft07Anchor, "AJV_COMPILE");
    assert.equal(draft07Anchor.contract.draft, DRAFT_07_URI);
  });

  test("T-E-25 $anchor preflight isolation, target traffic, and schema-retrieval prohibition", async () => {
    for (const [label, uri] of ANCHOR_DRAFTS) {
      transport.reset();
      const unresolved = await verifySchema({
        $schema: uri,
        $anchor: "user",
        $ref: "#missingAnchor",
      });
      assertFailedAnchorIsolation(unresolved, "UNRESOLVED_REF");

      transport.reset();
      const invalid = await verifySchema({
        $schema: uri,
        $anchor: "1bad",
        type: "string",
      });
      assertFailedAnchorIsolation(invalid, "AJV_COMPILE");

      transport.reset();
      transport.body = Buffer.from('{"id":1,"self":{"id":2}}');
      const success = await verifySchema(rootAnchorSchema(uri));
      assert.equal(success.status, "PASS", label);
      assert.equal(success.contract.status, "READY", label);
      assert.equal(success.networkAttempted, true, label);
      assert.equal(transport.dnsLookupCount > 0, true, label);
      assert.equal(transport.requestCount > 0, true, label);

      transport.reset();
      const external = await verifySchema({
        $schema: uri,
        $anchor: "user",
        $ref: "https://example.com/external.schema.json",
      });
      assertExternalRefIsolation(external);

      const directory = makeTempDir();
      const otherPath = writeSchema(directory, {
        $schema: uri,
        type: "string",
      }, "other.json");
      const schemaPath = writeSchema(directory, {
        $schema: uri,
        $anchor: "user",
        $ref: "other.json",
      });
      const otherBefore = fs.readFileSync(otherPath, "utf8");
      transport.reset();
      const { result, reads } = await verifyWithReadSpy(schemaPath);
      assertExternalRefIsolation(result);
      assert.equal(fs.readFileSync(otherPath, "utf8"), otherBefore);
      assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(schemaPath)), true);
      assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(otherPath)), false);

      const localDirectory = makeTempDir();
      const localSchemaPath = writeSchema(localDirectory, rootAnchorSchema(uri));
      transport.reset();
      transport.body = Buffer.from('{"id":1,"self":{"id":2}}');
      const localReads = [];
      const originalReadFileSync = fs.readFileSync;
      fs.readFileSync = function patchedReadFileSync(filePath, ...rest) {
        localReads.push(String(filePath));
        return originalReadFileSync.call(this, filePath, ...rest);
      };
      try {
        const localSuccess = await verifyContract({ url: PUBLIC_URL, schemaPath: localSchemaPath });
        assert.equal(localSuccess.status, "PASS", label);
        assert.equal(localReads.some((entry) => path.resolve(entry) === path.resolve(localSchemaPath)), true);
        assert.equal(localReads.every((entry) => {
          const resolved = path.resolve(entry);
          return resolved === path.resolve(localSchemaPath)
            || resolved.endsWith(`${path.sep}package.json`)
            || resolved.includes(`${path.sep}node_modules${path.sep}ajv${path.sep}`);
        }), true, label);
      } finally {
        fs.readFileSync = originalReadFileSync;
      }
    }
  });
});

function assertE2Isolation(result, draft) {
  assert.equal(result.status, "NOT_RUN");
  assert.equal(result.errors[0].code, "AJV_COMPILE");
  assert.equal(result.networkAttempted, false);
  assert.equal(transport.dnsLookupCount, 0);
  assert.equal(transport.requestCount, 0);
  assert.equal(result.contract.draft, draft);
  assert.equal(result.contract.status, "INVALID");
}

describe("E1-TD-01 temporary E2 construct isolation", () => {
  beforeEach(() => {
    prepareProjectCwd();
  });

  test("T-TD-01-01 $dynamicRef in an applicable Draft 2020-12 schema is isolated before network", async () => {
    const result = await verifySchema({
      $schema: DRAFT_2020_URI,
      $dynamicRef: "#node",
      $defs: {
        node: { $anchor: "node", type: "string" },
      },
    });
    assertE2Isolation(result, DRAFT_2020_URI);
  });

  test("T-TD-01-02 $dynamicAnchor in an applicable Draft 2020-12 schema is isolated before network", async () => {
    const result = await verifySchema({
      $schema: DRAFT_2020_URI,
      $dynamicAnchor: "node",
      type: "object",
      required: ["id"],
      properties: { id: { type: "integer" } },
    });
    assertE2Isolation(result, DRAFT_2020_URI);
  });

  test("T-TD-01-03 $recursiveRef in an applicable Draft 2019-09 schema is isolated before network", async () => {
    const result = await verifySchema({
      $schema: DRAFT_2019_URI,
      $recursiveRef: "#",
      $recursiveAnchor: true,
    });
    assertE2Isolation(result, DRAFT_2019_URI);
  });

  test("T-TD-01-04 $recursiveAnchor in an applicable Draft 2019-09 schema is isolated before network", async () => {
    const result = await verifySchema({
      $schema: DRAFT_2019_URI,
      $recursiveAnchor: true,
      type: "object",
      required: ["id"],
      properties: { id: { type: "integer" } },
    });
    assertE2Isolation(result, DRAFT_2019_URI);
  });

  test("T-TD-01-05 nested E2 constructs in applicable subschemas are isolated", async () => {
    const nestedCases = [
      ["2020 properties", DRAFT_2020_URI, {
        $schema: DRAFT_2020_URI,
        type: "object",
        properties: {
          child: { $dynamicRef: "#node" },
        },
      }],
      ["2020 $defs", DRAFT_2020_URI, {
        $schema: DRAFT_2020_URI,
        $defs: {
          node: { $dynamicAnchor: "node", type: "string" },
        },
        $ref: "#/$defs/node",
      }],
      ["2020 prefixItems", DRAFT_2020_URI, {
        $schema: DRAFT_2020_URI,
        type: "array",
        prefixItems: [{ $dynamicRef: "#node" }],
      }],
      ["2020 allOf", DRAFT_2020_URI, {
        $schema: DRAFT_2020_URI,
        allOf: [{ type: "object" }, { $dynamicAnchor: "node" }],
      }],
      ["2019 items", DRAFT_2019_URI, {
        $schema: DRAFT_2019_URI,
        type: "array",
        items: { $recursiveRef: "#" },
      }],
      ["2019 additionalProperties", DRAFT_2019_URI, {
        $schema: DRAFT_2019_URI,
        type: "object",
        additionalProperties: { $recursiveAnchor: true },
      }],
      ["2019 dependentSchemas", DRAFT_2019_URI, {
        $schema: DRAFT_2019_URI,
        type: "object",
        dependentSchemas: {
          id: { $recursiveRef: "#" },
        },
      }],
      ["2019 if/then", DRAFT_2019_URI, {
        $schema: DRAFT_2019_URI,
        if: { type: "object" },
        then: { $recursiveAnchor: true },
      }],
    ];

    for (const [label, draft, schema] of nestedCases) {
      transport.reset();
      const result = await verifySchema(schema);
      assertE2Isolation(result, draft);
      assert.equal(result.errors[0].code, "AJV_COMPILE", label);
    }
  });

  test("T-TD-01-06 similarly named properties in non-schema payloads are not rejected", async () => {
    const payload = {
      $dynamicRef: "#node",
      $dynamicAnchor: "node",
      $recursiveRef: "#",
      $recursiveAnchor: true,
    };

    transport.reset();
    transport.body = Buffer.from('{"id":1}');
    const withExamples = await verifySchema({
      $schema: DRAFT_2020_URI,
      type: "object",
      required: ["id"],
      properties: { id: { type: "integer" } },
      examples: [payload],
    });
    assert.equal(withExamples.status, "PASS");
    assert.equal(withExamples.contract.status, "READY");

    transport.reset();
    transport.body = Buffer.from('{"id":1}');
    const withDefault = await verifySchema({
      $schema: DRAFT_2019_URI,
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "integer" },
        extra: { type: "object", default: payload },
      },
    });
    assert.equal(withDefault.status, "PASS");
    assert.equal(withDefault.contract.status, "READY");

    transport.reset();
    transport.body = Buffer.from('{"id":1}');
    const withConst = await verifySchema({
      $schema: DRAFT_2020_URI,
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "integer" },
        extra: { const: payload },
      },
    });
    assert.equal(withConst.status, "PASS");
    assert.equal(withConst.contract.status, "READY");

    transport.reset();
    transport.body = Buffer.from('{"id":1}');
    const namedProperty = await verifySchema({
      $schema: DRAFT_2020_URI,
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "integer" },
        $dynamicRef: { type: "string" },
        $recursiveAnchor: { type: "boolean" },
      },
    });
    assert.equal(namedProperty.status, "PASS");
    assert.equal(namedProperty.contract.status, "READY");
  });

  test("T-TD-01-07 existing $anchor functionality remains operational", async () => {
    for (const [label, uri] of ANCHOR_DRAFTS) {
      transport.reset();
      transport.body = Buffer.from('{"id":1,"self":{"id":2}}');
      const result = await verifySchema(rootAnchorSchema(uri));
      assert.equal(result.status, "PASS", label);
      assert.equal(result.contract.status, "READY", label);
      assert.equal(result.networkAttempted, true, label);
    }
  });

  test("T-TD-01-08 Draft-07 behavior remains unchanged for E2 keyword names", async () => {
    transport.reset();
    const valid = await verifySchema(DRAFT_07_SCHEMA);
    assert.equal(valid.status, "PASS");
    assert.equal(valid.contract.draft, DRAFT_07_URI);

    transport.reset();
    const unknown = await verifySchema({
      $schema: DRAFT_07_URI,
      $dynamicRef: "#node",
      type: "string",
    });
    assert.equal(unknown.status, "NOT_RUN");
    assert.equal(unknown.errors[0].code, "AJV_COMPILE");
    assert.equal(unknown.networkAttempted, false);
    assert.equal(unknown.contract.draft, DRAFT_07_URI);
    assert.equal(transport.dnsLookupCount, 0);
    assert.equal(transport.requestCount, 0);

    transport.reset();
    transport.body = Buffer.from('{"id":1}');
    const draft07Examples = await verifySchema({
      $schema: DRAFT_07_URI,
      type: "object",
      required: ["id"],
      properties: { id: { type: "integer" } },
      examples: [{ $dynamicRef: "#node", $recursiveRef: "#" }],
    });
    assert.equal(draft07Examples.status, "PASS");
    assert.equal(draft07Examples.contract.draft, DRAFT_07_URI);
  });

  test("T-TD-01-09 all four rejection cases return NOT_RUN / AJV_COMPILE", async () => {
    const cases = [
      [DRAFT_2020_URI, { $schema: DRAFT_2020_URI, $dynamicRef: "#node" }],
      [DRAFT_2020_URI, { $schema: DRAFT_2020_URI, $dynamicAnchor: "node", type: "string" }],
      [DRAFT_2019_URI, { $schema: DRAFT_2019_URI, $recursiveRef: "#" }],
      [DRAFT_2019_URI, { $schema: DRAFT_2019_URI, $recursiveAnchor: true, type: "string" }],
    ];
    for (const [draft, schema] of cases) {
      transport.reset();
      const result = await verifySchema(schema);
      assert.equal(result.status, "NOT_RUN");
      assert.equal(result.errors[0].code, "AJV_COMPILE");
      assert.equal(result.contract.draft, draft);
    }
  });

  test("T-TD-01-10 all four rejection cases prove zero DNS and HTTP", async () => {
    const cases = [
      { $schema: DRAFT_2020_URI, $dynamicRef: "#node" },
      { $schema: DRAFT_2020_URI, $dynamicAnchor: "node", type: "string" },
      { $schema: DRAFT_2019_URI, $recursiveRef: "#" },
      { $schema: DRAFT_2019_URI, $recursiveAnchor: true, type: "string" },
    ];
    for (const schema of cases) {
      transport.reset();
      const result = await verifySchema(schema);
      assert.equal(result.networkAttempted, false);
      assert.equal(transport.dnsLookupCount, 0);
      assert.equal(transport.requestCount, 0);
    }
  });

  test("T-TD-01-11 previously crashing $dynamicRef no longer throws after network activity", async () => {
    const result = await verifySchema({
      $schema: DRAFT_2020_URI,
      $dynamicRef: "#node",
      $defs: { node: { $dynamicAnchor: "node", type: "string" } },
    });
    assertE2Isolation(result, DRAFT_2020_URI);
  });
});

const DEEP_SCHEMA_DEPTH = 5500;

function nestedNotSchemaText(draft, depth, leafJson) {
  let nested = leafJson;
  for (let index = 0; index < depth; index += 1) {
    nested = `{"not":${nested}}`;
  }
  return nested.replace("{", `{"$schema":${JSON.stringify(draft)},`);
}

function writeCompactSchema(contents) {
  const schemaPath = path.join(makeTempDir(), "contract.schema.json");
  fs.writeFileSync(schemaPath, contents);
  return schemaPath;
}

async function verifyCompactSchema(contents) {
  try {
    return await verifyContract({
      url: PUBLIC_URL,
      schemaPath: writeCompactSchema(contents),
    });
  } catch (error) {
    assert.fail(`verifier threw ${error?.name || "Error"}: ${error?.message || error}`);
  }
}

function assertCompletedWithoutNetwork(result) {
  assert.equal(result.status, "NOT_RUN");
  assert.equal(result.networkAttempted, false);
  assert.equal(transport.dnsLookupCount, 0);
  assert.equal(transport.requestCount, 0);
}

describe("E1-TD-01-H1 bounded schema traversal", () => {
  beforeEach(() => {
    prepareProjectCwd();
  });

  test("T-TD-01-H1-01 deeply nested Draft 2020-12 schema without E2 keywords does not throw", async () => {
    const result = await verifyCompactSchema(
      nestedNotSchemaText(DRAFT_2020_URI, DEEP_SCHEMA_DEPTH, '{"type":"string"}'),
    );
    assertCompletedWithoutNetwork(result);
    assert.equal(result.errors[0].code, "AJV_COMPILE");
    assert.equal(result.contract.draft, DRAFT_2020_URI);
    assert.equal(result.contract.status, "INVALID");
  });

  test("T-TD-01-H1-02 deeply nested Draft 2019-09 schema without E2 keywords does not throw", async () => {
    const result = await verifyCompactSchema(
      nestedNotSchemaText(DRAFT_2019_URI, DEEP_SCHEMA_DEPTH, '{"type":"string"}'),
    );
    assertCompletedWithoutNetwork(result);
    assert.equal(result.errors[0].code, "AJV_COMPILE");
    assert.equal(result.contract.draft, DRAFT_2019_URI);
    assert.equal(result.contract.status, "INVALID");
  });

  test("T-TD-01-H1-03 deeply nested E2 keyword is still isolated", async () => {
    transport.reset();
    const dynamic = await verifyCompactSchema(
      nestedNotSchemaText(DRAFT_2020_URI, DEEP_SCHEMA_DEPTH, '{"$dynamicRef":"#node"}'),
    );
    assertE2Isolation(dynamic, DRAFT_2020_URI);

    transport.reset();
    const recursive = await verifyCompactSchema(
      nestedNotSchemaText(DRAFT_2019_URI, DEEP_SCHEMA_DEPTH, '{"$recursiveRef":"#"}'),
    );
    assertE2Isolation(recursive, DRAFT_2019_URI);
  });

  test("T-TD-01-H1-04 deep annotation payload with E2-like strings is not treated as a schema", async () => {
    const e2Payload = '{"$dynamicRef":"#node","$dynamicAnchor":"node","$recursiveRef":"#","$recursiveAnchor":true}';
    const deepSchemaWithAnnotation = nestedNotSchemaText(DRAFT_2020_URI, DEEP_SCHEMA_DEPTH, '{"type":"string"}')
      .replace(/}$/, `,"examples":[${e2Payload}],"default":${e2Payload}}`);
    const deepResult = await verifyCompactSchema(deepSchemaWithAnnotation);
    assertCompletedWithoutNetwork(deepResult);
    assert.equal(deepResult.errors[0].code, "AJV_COMPILE");
    assert.equal(deepResult.contract.draft, DRAFT_2020_URI);

    const compilingDepth = 2000;
    const nestedPayload = `${'{"x":'.repeat(compilingDepth)}${e2Payload}${"}".repeat(compilingDepth)}`;
    const compilingText = `{"$schema":${JSON.stringify(DRAFT_2020_URI)},"type":"object","required":["id"],"properties":{"id":{"type":"integer"}},"examples":[${nestedPayload}],"default":${nestedPayload}}`;
    transport.reset();
    transport.body = Buffer.from('{"id":1}');
    const compilingResult = await verifyCompactSchema(compilingText);
    assert.equal(compilingResult.status, "PASS");
    assert.equal(compilingResult.contract.status, "READY");
    assert.equal(compilingResult.contract.draft, DRAFT_2020_URI);
    assert.equal(compilingResult.networkAttempted, true);
  });
});

const M1_SCHEMA_DEPTH = 8000;

function nestedAnnotationSchemaText(draft, depth) {
  const payload = `${'{"x":'.repeat(depth)}{"k":1}${"}".repeat(depth)}`;
  return `{"$schema":${JSON.stringify(draft)},"type":"object","required":["id"],"properties":{"id":{"type":"integer"}},"examples":[${payload}],"default":${payload}}`;
}

function assertM1FailClosed(result, draft) {
  assertCompletedWithoutNetwork(result);
  assert.equal(result.errors[0].code, "AJV_COMPILE");
  assert.equal(result.errors[0].message, "The schema is not compatible with the verifier.");
  assert.equal(result.contract.status, "INVALID");
  assert.equal(result.contract.draft, draft);
}

describe("E1-M1 deep schema serialization guard", () => {
  beforeEach(() => {
    prepareProjectCwd();
  });

  test("T-M1-01 deep Draft-07 schema without E2 constructs does not throw", async () => {
    const result = await verifyCompactSchema(
      nestedNotSchemaText(DRAFT_07_URI, M1_SCHEMA_DEPTH, '{"type":"string"}'),
    );
    assertM1FailClosed(result, DRAFT_07_URI);
  });

  test("T-M1-02 deep Draft 2019-09 schema without E2 constructs does not throw", async () => {
    const result = await verifyCompactSchema(
      nestedNotSchemaText(DRAFT_2019_URI, M1_SCHEMA_DEPTH, '{"type":"string"}'),
    );
    assertM1FailClosed(result, DRAFT_2019_URI);
  });

  test("T-M1-03 deep Draft 2020-12 schema without E2 constructs does not throw", async () => {
    const result = await verifyCompactSchema(
      nestedNotSchemaText(DRAFT_2020_URI, M1_SCHEMA_DEPTH, '{"type":"string"}'),
    );
    assertM1FailClosed(result, DRAFT_2020_URI);
  });

  test("T-M1-04 deep Draft 2020-12 nested $dynamicRef remains isolated", async () => {
    const result = await verifyCompactSchema(
      nestedNotSchemaText(DRAFT_2020_URI, M1_SCHEMA_DEPTH, '{"$dynamicRef":"#node"}'),
    );
    assertE2Isolation(result, DRAFT_2020_URI);
  });

  test("T-M1-05 deep Draft 2019-09 nested $recursiveRef remains isolated", async () => {
    const result = await verifyCompactSchema(
      nestedNotSchemaText(DRAFT_2019_URI, M1_SCHEMA_DEPTH, '{"$recursiveRef":"#"}'),
    );
    assertE2Isolation(result, DRAFT_2019_URI);
  });

  test("T-M1-06 deep Draft-07 schema with an E2-like keyword preserves Draft-07 fail-closed behavior", async () => {
    const result = await verifyCompactSchema(
      nestedNotSchemaText(DRAFT_07_URI, M1_SCHEMA_DEPTH, '{"$dynamicRef":"#node"}'),
    );
    assertM1FailClosed(result, DRAFT_07_URI);
  });

  test("T-M1-07 deep annotation payload serialization failure is fail-closed", async () => {
    const result = await verifyCompactSchema(
      nestedAnnotationSchemaText(DRAFT_2020_URI, M1_SCHEMA_DEPTH),
    );
    assertM1FailClosed(result, DRAFT_2020_URI);
  });

  test("T-M1-08 omitted $schema on a deep schema preserves DRAFT_NOT_DECLARED", async () => {
    let nested = '{"type":"string"}';
    for (let index = 0; index < M1_SCHEMA_DEPTH; index += 1) {
      nested = `{"not":${nested}}`;
    }
    const result = await verifyCompactSchema(nested);
    assertM1FailClosed(result, DRAFT_07_URI);
    assert.equal(result.contract.warnings[0].code, "DRAFT_NOT_DECLARED");
  });
});
