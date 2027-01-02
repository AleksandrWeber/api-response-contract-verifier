import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, test } from "node:test";
import { scanE2KeywordsAndReferences, verifyContract } from "../scripts/verify-contract.mjs";
import { transport } from "./helpers/register-mocks.mjs";
import {
  DRAFT_07_SCHEMA,
  PUBLIC_URL,
  SCRIPT,
  makeTempDir,
  prepareProjectCwd,
  writeSchema,
} from "./helpers/fixtures.mjs";

const DRAFT_07_URI = "http://json-schema.org/draft-07/schema#";
const DRAFT_2019_URI = "https://json-schema.org/draft/2019-09/schema";
const DRAFT_2020_URI = "https://json-schema.org/draft/2020-12/schema";

const VALID_OBJECT = {
  type: "object",
  required: ["id"],
  properties: { id: { type: "integer" } },
};

function nestProperties(leaf, levels) {
  let nested = leaf;
  for (let index = 0; index < levels; index += 1) {
    nested = { type: "object", properties: { child: nested } };
  }
  return nested;
}

function nestArbitraryObjects(leaf, levels) {
  let nested = leaf;
  for (let index = 0; index < levels; index += 1) {
    nested = { child: nested };
  }
  return nested;
}

async function verifySchema(schema) {
  const schemaPath = writeSchema(makeTempDir(), schema);
  return verifyContract({ url: PUBLIC_URL, schemaPath });
}

function assertNoNetwork(result) {
  assert.equal(result.networkAttempted, false);
  assert.equal(transport.dnsLookupCount, 0);
  assert.equal(transport.requestCount, 0);
}

function sortedReferences(references) {
  return [...references].sort((left, right) => `${left.keyword}:${left.value}`.localeCompare(`${right.keyword}:${right.value}`));
}

function assertAjvCompile(result, draft) {
  assert.equal(result.status, "NOT_RUN");
  assert.equal(result.errors[0].code, "AJV_COMPILE");
  assert.equal(result.contract.status, "INVALID");
  assert.equal(result.contract.draft, draft);
  assertNoNetwork(result);
}

function assertExternalRef(result, draft) {
  assert.equal(result.status, "NOT_RUN");
  assert.equal(result.errors[0].code, "EXTERNAL_REF");
  assert.equal(result.contract.status, "UNSUPPORTED");
  assert.equal(result.contract.draft, draft);
  assertNoNetwork(result);
}

function assertUnresolvedRef(result, draft) {
  assert.equal(result.status, "NOT_RUN");
  assert.equal(result.errors[0].code, "UNRESOLVED_REF");
  assert.equal(result.contract.status, "INVALID");
  assert.equal(result.contract.draft, draft);
  assert.equal(JSON.stringify(result).includes("MISSING_LOCAL_TARGET"), false);
  assert.equal(JSON.stringify(result).includes("LOCAL_TARGET_PRESENT"), false);
  assertNoNetwork(result);
}

describe("Stage 1 E2 keyword and reference-value scanner", () => {
  beforeEach(() => {
    prepareProjectCwd();
  });

  test("detects all four E2 keywords in schema locations", () => {
    const scan = scanE2KeywordsAndReferences({
      $schema: DRAFT_2020_URI,
      $dynamicRef: "#node",
      $dynamicAnchor: "node",
      $defs: {
        recursive: {
          $recursiveRef: "#",
          $recursiveAnchor: true,
        },
      },
    });

    assert.deepEqual(scan.keywords, [
      "$dynamicRef",
      "$dynamicAnchor",
      "$recursiveRef",
      "$recursiveAnchor",
    ]);
    assert.deepEqual(scan.anchors, [
      { keyword: "$dynamicAnchor", value: "node" },
      { keyword: "$recursiveAnchor", value: true },
    ]);
  });

  test("inspects $dynamicRef and $recursiveRef values without following targets", () => {
    const scan = scanE2KeywordsAndReferences({
      $schema: DRAFT_2020_URI,
      $ref: "#/$defs/holder",
      $defs: {
        holder: {
          $dynamicRef: "#missing-dynamic",
          allOf: [{ $recursiveRef: "#/not-hash" }],
        },
        unused: {
          $dynamicRef: "https://example.invalid/other.json",
          $recursiveRef: "sibling.json",
        },
      },
    });

    assert.deepEqual(sortedReferences(scan.references), [
      { keyword: "$dynamicRef", value: "#missing-dynamic", classification: "MISSING_LOCAL_TARGET" },
      { keyword: "$dynamicRef", value: "https://example.invalid/other.json", classification: "EXTERNAL_HTTPS" },
      { keyword: "$recursiveRef", value: "#/not-hash", classification: "NON_HASH_RECURSIVE_REF" },
      { keyword: "$recursiveRef", value: "sibling.json", classification: "NON_HASH_RECURSIVE_REF" },
    ]);
  });

  test("detects E2 keywords and reference values beyond depth 40", () => {
    const schema = {
      $schema: DRAFT_2020_URI,
      ...nestProperties({
        $dynamicRef: "#deep-node",
        $dynamicAnchor: "deep-node",
        $recursiveRef: "#",
        $recursiveAnchor: true,
      }, 45),
    };
    const scan = scanE2KeywordsAndReferences(schema);

    assert.deepEqual(scan.keywords, [
      "$dynamicRef",
      "$dynamicAnchor",
      "$recursiveRef",
      "$recursiveAnchor",
    ]);
    assert.deepEqual(scan.references, [
      { keyword: "$dynamicRef", value: "#deep-node", classification: "LOCAL_TARGET_PRESENT" },
      { keyword: "$recursiveRef", value: "#", classification: "LOCAL_TARGET_PRESENT" },
    ]);
  });

  test("does not treat annotation or instance-data properties as schema keywords", () => {
    const payload = {
      $dynamicRef: "#node",
      $dynamicAnchor: "node",
      $recursiveRef: "#",
      $recursiveAnchor: true,
    };
    const scan = scanE2KeywordsAndReferences({
      $schema: DRAFT_2020_URI,
      ...VALID_OBJECT,
      examples: [payload],
      default: payload,
      const: payload,
      enum: [payload],
      properties: {
        id: { type: "integer" },
        extra: { const: payload },
        $dynamicRef: { type: "string" },
        $recursiveRef: { type: "string" },
      },
    });

    assert.deepEqual(scan.keywords, []);
    assert.deepEqual(scan.references, []);
    assert.deepEqual(scan.anchors, []);
  });

  test("terminates when JSON reference relationships form A → B → A", { timeout: 2000 }, () => {
    const scan = scanE2KeywordsAndReferences({
      $schema: DRAFT_2020_URI,
      $ref: "#/$defs/A",
      $defs: {
        A: { $ref: "#/$defs/B", $dynamicAnchor: "a", $dynamicRef: "#b" },
        B: { $ref: "#/$defs/A", $dynamicAnchor: "b", $recursiveRef: "#" },
      },
    });

    assert.deepEqual(scan.keywords, ["$dynamicRef", "$dynamicAnchor", "$recursiveRef"]);
    assert.deepEqual(sortedReferences(scan.references), [
      { keyword: "$dynamicRef", value: "#b", classification: "LOCAL_TARGET_PRESENT" },
      { keyword: "$recursiveRef", value: "#", classification: "LOCAL_TARGET_PRESENT" },
    ]);
  });

  test("does not follow reference targets or load sibling schema files", async () => {
    const directory = makeTempDir();
    const siblingPath = writeSchema(directory, {
      $schema: DRAFT_2020_URI,
      $dynamicAnchor: "from-sibling",
      type: "string",
    }, "sibling.json");
    const schema = {
      $schema: DRAFT_2020_URI,
      $dynamicRef: "sibling.json",
      $ref: "sibling.json",
      $defs: {
        local: { $dynamicRef: "#/$defs/missing" },
      },
    };
    const schemaPath = writeSchema(directory, schema);
    const reads = [];
    const originalReadFileSync = fs.readFileSync;
    fs.readFileSync = function patchedReadFileSync(filePath, ...rest) {
      reads.push(String(filePath));
      return originalReadFileSync.call(this, filePath, ...rest);
    };

    try {
      const scan = scanE2KeywordsAndReferences(schema);
      assert.deepEqual(sortedReferences(scan.references), [
        { keyword: "$dynamicRef", value: "#/$defs/missing", classification: "MISSING_LOCAL_TARGET" },
        { keyword: "$dynamicRef", value: "sibling.json", classification: "FILE_FORM" },
      ]);
      assert.equal(scan.anchors.some((entry) => entry.value === "from-sibling"), false);

      transport.reset();
      const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assert.equal(result.status, "NOT_RUN");
      assert.equal(result.errors[0].code, "EXTERNAL_REF");
      assertNoNetwork(result);
      assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(siblingPath)), false);
    } finally {
      fs.readFileSync = originalReadFileSync;
    }
  });

  test("preserves Draft-07, E1 $anchor, TD-01 AJV_COMPILE, and $ref depth-40 behavior", async () => {
    const source = fs.readFileSync(SCRIPT, "utf8");
    assert.equal(source.includes("if (depth > 40 || seen.has(value)) return false;"), true);
    assert.equal(source.includes("function hasExternalRef(value, seen, depth)"), true);
    assert.match(source, /ajv\.addKeyword\("\$anchor"\)/);
    assert.equal(source.includes("compileAsync"), false);
    assert.equal(source.includes("loadSchema"), false);

    transport.reset();
    transport.body = Buffer.from('{"id":1}');
    const draft07 = await verifySchema(DRAFT_07_SCHEMA);
    assert.equal(draft07.status, "PASS");
    assert.equal(draft07.contract.status, "READY");
    assert.equal(draft07.contract.draft, DRAFT_07_URI);

    transport.reset();
    transport.body = Buffer.from('{"id":1,"self":{"id":2}}');
    const anchored = await verifySchema({
      $schema: DRAFT_2020_URI,
      $anchor: "user",
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "integer" },
        self: { $ref: "#user" },
      },
    });
    assert.equal(anchored.status, "PASS");
    assert.equal(anchored.contract.status, "READY");

    transport.reset();
    const isolated = await verifySchema({
      $schema: DRAFT_2020_URI,
      $dynamicRef: "#node",
      $defs: { node: { $dynamicAnchor: "node", type: "string" } },
    });
    assert.equal(isolated.status, "NOT_RUN");
    assert.equal(isolated.errors[0].code, "AJV_COMPILE");
    assert.deepEqual(isolated.contract.e2Compatibility.recognizedApproved, ["$dynamicRef", "$dynamicAnchor"]);
    assertNoNetwork(isolated);

    transport.reset();
    const recursive = await verifySchema({
      $schema: DRAFT_2019_URI,
      $recursiveRef: "#",
      $recursiveAnchor: true,
    });
    assert.equal(recursive.status, "NOT_RUN");
    assert.equal(recursive.errors[0].code, "AJV_COMPILE");
    assertNoNetwork(recursive);

    transport.reset();
    transport.body = Buffer.from('{"id":1}');
    const annotationOnly = await verifySchema({
      $schema: DRAFT_2020_URI,
      ...VALID_OBJECT,
      examples: [{ $dynamicRef: "#node", $recursiveRef: "#" }],
    });
    assert.equal(annotationOnly.status, "PASS");
    assert.equal(annotationOnly.contract.status, "READY");
  });

  test("classifies present local $dynamicRef targets from $anchor, $dynamicAnchor, JSON Pointer, and #", () => {
    const cases = [
      ["$anchor", {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#node",
        $defs: { node: { $anchor: "node", type: "string" } },
      }, "#node"],
      ["$dynamicAnchor", {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#node",
        $defs: { node: { $dynamicAnchor: "node", type: "string" } },
      }, "#node"],
      ["JSON Pointer", {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#/$defs/node",
        $defs: { node: { type: "string" } },
      }, "#/$defs/node"],
      ["#", {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#",
        type: "string",
      }, "#"],
    ];

    for (const [label, schema, value] of cases) {
      const scan = scanE2KeywordsAndReferences(schema);
      assert.deepEqual(scan.references, [
        { keyword: "$dynamicRef", value, classification: "LOCAL_TARGET_PRESENT" },
      ], label);
    }
  });

  test("classifies missing local $dynamicRef targets, including beyond depth 40", () => {
    const shallow = scanE2KeywordsAndReferences({
      $schema: DRAFT_2020_URI,
      $dynamicRef: "#missing",
      type: "string",
    });
    assert.deepEqual(shallow.references, [
      { keyword: "$dynamicRef", value: "#missing", classification: "MISSING_LOCAL_TARGET" },
    ]);

    const deep = scanE2KeywordsAndReferences({
      $schema: DRAFT_2020_URI,
      ...nestProperties({ $dynamicRef: "#/$defs/missing" }, 45),
    });
    assert.deepEqual(deep.references, [
      { keyword: "$dynamicRef", value: "#/$defs/missing", classification: "MISSING_LOCAL_TARGET" },
    ]);
  });

  test("classifies HTTPS and file-form $dynamicRef values without treating them as local targets", async () => {
    const httpsScan = scanE2KeywordsAndReferences({
      $schema: DRAFT_2020_URI,
      $dynamicRef: "https://example.invalid/s.json",
    });
    assert.deepEqual(httpsScan.references, [
      { keyword: "$dynamicRef", value: "https://example.invalid/s.json", classification: "EXTERNAL_HTTPS" },
    ]);

    const directory = makeTempDir();
    const siblingPath = writeSchema(directory, { type: "string" }, "other.json");
    const fileSchema = {
      $schema: DRAFT_2020_URI,
      $dynamicRef: "other.json",
    };
    const schemaPath = writeSchema(directory, fileSchema);
    const reads = [];
    const originalReadFileSync = fs.readFileSync;
    fs.readFileSync = function patchedReadFileSync(filePath, ...rest) {
      reads.push(String(filePath));
      return originalReadFileSync.call(this, filePath, ...rest);
    };

    try {
      const fileScan = scanE2KeywordsAndReferences(fileSchema);
      assert.deepEqual(fileScan.references, [
        { keyword: "$dynamicRef", value: "other.json", classification: "FILE_FORM" },
      ]);

      transport.reset();
      const httpsResult = await verifySchema({
        $schema: DRAFT_2020_URI,
        $dynamicRef: "https://example.invalid/s.json",
      });
      assertExternalRef(httpsResult, DRAFT_2020_URI);

      transport.reset();
      const fileResult = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assertExternalRef(fileResult, DRAFT_2020_URI);
      assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(siblingPath)), false);
    } finally {
      fs.readFileSync = originalReadFileSync;
    }
  });

  test("classifies $recursiveRef hash as present and every non-hash value as a product-policy rejection", () => {
    const present = scanE2KeywordsAndReferences({
      $schema: DRAFT_2019_URI,
      $recursiveRef: "#",
    });
    assert.deepEqual(present.references, [
      { keyword: "$recursiveRef", value: "#", classification: "LOCAL_TARGET_PRESENT" },
    ]);

    const rejected = [
      "https://example.invalid/s.json",
      "http://example.invalid/s.json",
      "urn:example:schema",
      "file:///tmp/other.json",
      "other.json",
      "#node",
      "#/$defs/node",
      "#recursive",
      12,
    ];
    for (const value of rejected) {
      const scan = scanE2KeywordsAndReferences({
        $schema: DRAFT_2019_URI,
        $recursiveRef: value,
        $defs: { node: { $recursiveAnchor: true, type: "string" } },
      });
      assert.deepEqual(scan.references, [
        { keyword: "$recursiveRef", value, classification: "NON_HASH_RECURSIVE_REF" },
      ], String(value));
      assert.equal(scan.references[0].classification === "EXTERNAL_HTTPS", false, String(value));
      assert.equal(scan.references[0].classification === "FILE_FORM", false, String(value));
      assert.equal(scan.references[0].classification === "NON_HTTPS_EXTERNAL", false, String(value));
      assert.equal(scan.references[0].classification === "INVALID_REFERENCE_VALUE", false, String(value));
    }
  });

  test("does not classify annotation or instance-data reference values", () => {
    const scan = scanE2KeywordsAndReferences({
      $schema: DRAFT_2020_URI,
      ...VALID_OBJECT,
      examples: [{ $dynamicRef: "https://example.invalid/s.json", $recursiveRef: "other.json" }],
      default: { $dynamicRef: "#missing" },
      const: { $recursiveRef: "#" },
      properties: {
        id: { type: "integer" },
        extra: { enum: [{ $dynamicRef: "#node" }] },
      },
    });
    assert.deepEqual(scan.references, []);
  });

  test("does not treat a followed reference target as the classified location", () => {
    const scan = scanE2KeywordsAndReferences({
      $schema: DRAFT_2020_URI,
      $ref: "#/$defs/holder",
      $defs: {
        holder: { $dynamicRef: "#node" },
        node: { $dynamicAnchor: "node", type: "string" },
      },
    });
    assert.deepEqual(scan.references, [
      { keyword: "$dynamicRef", value: "#node", classification: "LOCAL_TARGET_PRESENT" },
    ]);

    const missingThroughRef = scanE2KeywordsAndReferences({
      $schema: DRAFT_2020_URI,
      $dynamicRef: "#/$defs/alias",
      $defs: {
        alias: { $ref: "#/$defs/missing" },
      },
    });
    assert.deepEqual(missingThroughRef.references, [
      { keyword: "$dynamicRef", value: "#/$defs/alias", classification: "LOCAL_TARGET_PRESENT" },
    ]);
  });

  test("keeps public TD-01 results unchanged for classified local, missing, HTTPS, and recursive cases", async () => {
    const cases = [
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#node",
        $defs: { node: { $dynamicAnchor: "node", type: "string" } },
      },
      {
        $schema: DRAFT_2019_URI,
        $recursiveRef: "#",
      },
      {
        $schema: DRAFT_2019_URI,
        $recursiveRef: "https://example.invalid/s.json",
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "http://example.invalid/s.json",
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "urn:example:schema",
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "file:///tmp/other.json",
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: 12,
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "",
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#%",
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#node%",
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#%ZZ",
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#/%ZZ",
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#%6Eode",
        $defs: { node: { $dynamicAnchor: "node", type: "string" } },
      },
    ];

    for (const schema of cases) {
      transport.reset();
      const result = await verifySchema(schema);
      assertAjvCompile(result, schema.$schema);
      assert.equal(result.errors[0].code === "EXTERNAL_REF", false);
      assert.equal(result.errors[0].code === "UNRESOLVED_REF", false);
    }
  });

  test("keeps relative file-form $dynamicRef values as FILE_FORM", () => {
    for (const value of ["other.json", "./other.json", "other.json#node"]) {
      const scan = scanE2KeywordsAndReferences({
        $schema: DRAFT_2020_URI,
        $dynamicRef: value,
      });
      assert.deepEqual(scan.references, [
        { keyword: "$dynamicRef", value, classification: "FILE_FORM" },
      ], value);
    }
  });

  test("classifies absolute non-HTTPS $dynamicRef URI schemes as NON_HTTPS_EXTERNAL", () => {
    const values = [
      "http://example.invalid/s.json",
      "urn:example:schema",
      "file:///tmp/other.json",
      "ftp://example.invalid/s.json",
    ];
    for (const value of values) {
      const scan = scanE2KeywordsAndReferences({
        $schema: DRAFT_2020_URI,
        $dynamicRef: value,
      });
      assert.deepEqual(scan.references, [
        { keyword: "$dynamicRef", value, classification: "NON_HTTPS_EXTERNAL" },
      ], value);
      assert.equal(scan.references[0].classification === "FILE_FORM", false, value);
      assert.equal(scan.references[0].classification === "EXTERNAL_HTTPS", false, value);
    }
  });

  test("classifies non-string $dynamicRef values as INVALID_REFERENCE_VALUE", () => {
    for (const value of [12, true, null, { href: "#node" }, ["#node"]]) {
      const scan = scanE2KeywordsAndReferences({
        $schema: DRAFT_2020_URI,
        $dynamicRef: value,
        $defs: { node: { $dynamicAnchor: "node", type: "string" } },
      });
      assert.deepEqual(scan.references, [
        { keyword: "$dynamicRef", value, classification: "INVALID_REFERENCE_VALUE" },
      ]);
      assert.equal(scan.references[0].classification === "MISSING_LOCAL_TARGET", false);
    }
  });

  test("keeps genuine missing local $dynamicRef fragments as MISSING_LOCAL_TARGET", () => {
    const scan = scanE2KeywordsAndReferences({
      $schema: DRAFT_2020_URI,
      $dynamicRef: "#missing",
      $defs: { node: { $dynamicAnchor: "node", type: "string" } },
    });
    assert.deepEqual(scan.references, [
      { keyword: "$dynamicRef", value: "#missing", classification: "MISSING_LOCAL_TARGET" },
    ]);
  });

  test("classifies malformed $dynamicRef fragment percent-encoding as INVALID_REFERENCE_VALUE", () => {
    for (const value of ["#%", "#node%", "#%ZZ", "#/%ZZ"]) {
      const scan = scanE2KeywordsAndReferences({
        $schema: DRAFT_2020_URI,
        $dynamicRef: value,
        $defs: { node: { $dynamicAnchor: "node", type: "string" } },
      });
      assert.deepEqual(scan.references, [
        { keyword: "$dynamicRef", value, classification: "INVALID_REFERENCE_VALUE" },
      ], value);
      assert.equal(scan.references[0].classification === "MISSING_LOCAL_TARGET", false, value);
    }
  });

  test("keeps valid encoded and genuine missing $dynamicRef fragments unchanged", () => {
    const encoded = scanE2KeywordsAndReferences({
      $schema: DRAFT_2020_URI,
      $dynamicRef: "#%6Eode",
      $defs: { node: { $dynamicAnchor: "node", type: "string" } },
    });
    assert.deepEqual(encoded.references, [
      { keyword: "$dynamicRef", value: "#%6Eode", classification: "LOCAL_TARGET_PRESENT" },
    ]);

    const missing = scanE2KeywordsAndReferences({
      $schema: DRAFT_2020_URI,
      $dynamicRef: "#missing",
      $defs: { node: { $dynamicAnchor: "node", type: "string" } },
    });
    assert.deepEqual(missing.references, [
      { keyword: "$dynamicRef", value: "#missing", classification: "MISSING_LOCAL_TARGET" },
    ]);
  });

  test("classifies empty-string $dynamicRef as a present same-document target", () => {
    const cases = [
      ["", "LOCAL_TARGET_PRESENT"],
      ["#", "LOCAL_TARGET_PRESENT"],
      ["#/", "MISSING_LOCAL_TARGET"],
      ["other.json", "FILE_FORM"],
    ];

    for (const [value, classification] of cases) {
      const scan = scanE2KeywordsAndReferences({
        $schema: DRAFT_2020_URI,
        $dynamicRef: value,
        type: "string",
      });
      assert.deepEqual(scan.references, [
        { keyword: "$dynamicRef", value, classification },
      ], value);
    }
  });

  test("does not load sibling files or follow targets for URI edge-case $dynamicRef classes", async () => {
    const directory = makeTempDir();
    const siblingPath = writeSchema(directory, {
      $schema: DRAFT_2020_URI,
      $dynamicAnchor: "from-sibling",
      type: "string",
    }, "other.json");
    const schema = {
      $schema: DRAFT_2020_URI,
      $dynamicRef: "",
      $defs: {
        alias: { $ref: "#/$defs/missing" },
        encoded: { $dynamicRef: "#%6Eode" },
        node: { $dynamicAnchor: "node", type: "string" },
        malformed: { $dynamicRef: "#%" },
        pointer: { $dynamicRef: "#/$defs/alias" },
      },
    };
    const schemaPath = writeSchema(directory, schema);
    const reads = [];
    const originalReadFileSync = fs.readFileSync;
    fs.readFileSync = function patchedReadFileSync(filePath, ...rest) {
      reads.push(String(filePath));
      return originalReadFileSync.call(this, filePath, ...rest);
    };

    try {
      const scan = scanE2KeywordsAndReferences(schema);
      assert.deepEqual(sortedReferences(scan.references), [
        { keyword: "$dynamicRef", value: "", classification: "LOCAL_TARGET_PRESENT" },
        { keyword: "$dynamicRef", value: "#/$defs/alias", classification: "LOCAL_TARGET_PRESENT" },
        { keyword: "$dynamicRef", value: "#%", classification: "INVALID_REFERENCE_VALUE" },
        { keyword: "$dynamicRef", value: "#%6Eode", classification: "LOCAL_TARGET_PRESENT" },
      ]);
      assert.equal(scan.anchors.some((entry) => entry.value === "from-sibling"), false);

      transport.reset();
      const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assertAjvCompile(result, DRAFT_2020_URI);
      assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(siblingPath)), false);
    } finally {
      fs.readFileSync = originalReadFileSync;
    }
  });

  test("does not load sibling files or follow targets for corrected $dynamicRef classes", async () => {
    const directory = makeTempDir();
    const siblingPath = writeSchema(directory, {
      $schema: DRAFT_2020_URI,
      $dynamicAnchor: "from-sibling",
      type: "string",
    }, "other.json");
    const schema = {
      $schema: DRAFT_2020_URI,
      $dynamicRef: "./other.json",
      $defs: {
        alias: { $ref: "#/$defs/missing" },
      },
    };
    const schemaPath = writeSchema(directory, schema);
    const reads = [];
    const originalReadFileSync = fs.readFileSync;
    fs.readFileSync = function patchedReadFileSync(filePath, ...rest) {
      reads.push(String(filePath));
      return originalReadFileSync.call(this, filePath, ...rest);
    };

    try {
      const fileScan = scanE2KeywordsAndReferences(schema);
      assert.deepEqual(fileScan.references, [
        { keyword: "$dynamicRef", value: "./other.json", classification: "FILE_FORM" },
      ]);
      assert.equal(fileScan.anchors.some((entry) => entry.value === "from-sibling"), false);

      const pointerScan = scanE2KeywordsAndReferences({
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#/$defs/alias",
        $defs: { alias: { $ref: "#/$defs/missing" } },
      });
      assert.deepEqual(pointerScan.references, [
        { keyword: "$dynamicRef", value: "#/$defs/alias", classification: "LOCAL_TARGET_PRESENT" },
      ]);

      transport.reset();
      const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assertExternalRef(result, DRAFT_2020_URI);
      assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(siblingPath)), false);
    } finally {
      fs.readFileSync = originalReadFileSync;
    }
  });

  test("maps within-depth HTTPS $dynamicRef to NOT_RUN / EXTERNAL_REF", async () => {
    transport.reset();
    const result = await verifySchema({
      $schema: DRAFT_2020_URI,
      $dynamicRef: "https://example.invalid/s.json",
    });
    assertExternalRef(result, DRAFT_2020_URI);
  });

  test("maps within-depth file-form $dynamicRef to NOT_RUN / EXTERNAL_REF without reading a sibling", async () => {
    for (const value of ["other.json", "./other.json", "other.json#node"]) {
      const directory = makeTempDir();
      const siblingPath = writeSchema(directory, {
        $schema: DRAFT_2020_URI,
        $dynamicAnchor: "from-sibling",
        type: "string",
      }, "other.json");
      const schemaPath = writeSchema(directory, {
        $schema: DRAFT_2020_URI,
        $dynamicRef: value,
      });
      const reads = [];
      const originalReadFileSync = fs.readFileSync;
      fs.readFileSync = function patchedReadFileSync(filePath, ...rest) {
        reads.push(String(filePath));
        return originalReadFileSync.call(this, filePath, ...rest);
      };

      try {
        transport.reset();
        const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
        assertExternalRef(result, DRAFT_2020_URI);
        assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(siblingPath)), false, value);
      } finally {
        fs.readFileSync = originalReadFileSync;
      }
    }
  });

  test("maps HTTPS and file-form $dynamicRef at depth 40 and keeps depth 41 under TD-01", async () => {
    const cases = [
      ["https://example.invalid/s.json", 40, "EXTERNAL_REF"],
      ["https://example.invalid/s.json", 41, "AJV_COMPILE"],
      ["other.json", 40, "EXTERNAL_REF"],
      ["other.json", 41, "AJV_COMPILE"],
    ];

    for (const [value, depth, code] of cases) {
      transport.reset();
      const result = await verifySchema({
        $schema: DRAFT_2020_URI,
        ...nestProperties({ $dynamicRef: value }, depth),
      });
      assert.equal(result.status, "NOT_RUN", `${value}@${depth}`);
      assert.equal(result.errors[0].code, code, `${value}@${depth}`);
      assertNoNetwork(result);
    }
  });

  test("measures AC-S1-07 depth by schema-location nesting rather than arbitrary object nesting", async () => {
    transport.reset();
    const result = await verifySchema({
      $schema: DRAFT_2020_URI,
      examples: nestArbitraryObjects({ note: true }, 45),
      $dynamicRef: "https://example.invalid/s.json",
    });
    assertExternalRef(result, DRAFT_2020_URI);
  });

  test("keeps TD-01 AJV_COMPILE for E2 cases outside AC-S1-07", async () => {
    const cases = [
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#node",
        $defs: { node: { $dynamicAnchor: "node", type: "string" } },
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "http://example.invalid/s.json",
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "urn:example:schema",
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "file:///tmp/other.json",
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: 12,
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#%",
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "",
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicAnchor: "node",
        type: "string",
      },
      {
        $schema: DRAFT_2019_URI,
        $recursiveRef: "#",
      },
      {
        $schema: DRAFT_2019_URI,
        $recursiveRef: "https://example.invalid/s.json",
      },
      {
        $schema: DRAFT_2019_URI,
        $recursiveRef: "other.json",
      },
      {
        $schema: DRAFT_2019_URI,
        $recursiveAnchor: true,
        type: "string",
      },
      {
        $schema: DRAFT_2019_URI,
        $dynamicRef: "https://example.invalid/s.json",
      },
      {
        $schema: DRAFT_2019_URI,
        $dynamicRef: "other.json",
      },
    ];

    for (const schema of cases) {
      transport.reset();
      const result = await verifySchema(schema);
      assertAjvCompile(result, schema.$schema);
      assert.equal(result.errors[0].code === "EXTERNAL_REF", false);
    }
  });

  test("does not follow reference targets or load sibling files for AC-S1-07 public mapping", async () => {
    const directory = makeTempDir();
    const siblingPath = writeSchema(directory, {
      $schema: DRAFT_2020_URI,
      $dynamicAnchor: "from-sibling",
      type: "string",
    }, "other.json");
    const schema = {
      $schema: DRAFT_2020_URI,
      $dynamicRef: "other.json",
      $defs: {
        alias: { $ref: "#/$defs/missing" },
        local: { $dynamicRef: "#/$defs/alias" },
      },
    };
    const schemaPath = writeSchema(directory, schema);
    const reads = [];
    const originalReadFileSync = fs.readFileSync;
    fs.readFileSync = function patchedReadFileSync(filePath, ...rest) {
      reads.push(String(filePath));
      return originalReadFileSync.call(this, filePath, ...rest);
    };

    try {
      const scan = scanE2KeywordsAndReferences(schema);
      assert.deepEqual(sortedReferences(scan.references), [
        { keyword: "$dynamicRef", value: "#/$defs/alias", classification: "LOCAL_TARGET_PRESENT" },
        { keyword: "$dynamicRef", value: "other.json", classification: "FILE_FORM" },
      ]);
      assert.equal(scan.anchors.some((entry) => entry.value === "from-sibling"), false);

      transport.reset();
      const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assertExternalRef(result, DRAFT_2020_URI);
      assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(siblingPath)), false);
    } finally {
      fs.readFileSync = originalReadFileSync;
    }
  });

  test("keeps depth-41 file-form $dynamicRef at NOT_RUN / AJV_COMPILE without reading a sibling", async () => {
    const directory = makeTempDir();
    const siblingPath = writeSchema(directory, {
      $schema: DRAFT_2020_URI,
      $dynamicAnchor: "from-sibling",
      type: "string",
    }, "other.json");
    const schema = {
      $schema: DRAFT_2020_URI,
      ...nestProperties({ $dynamicRef: "other.json" }, 41),
    };
    const schemaPath = writeSchema(directory, schema);
    const reads = [];
    const originalReadFileSync = fs.readFileSync;
    fs.readFileSync = function patchedReadFileSync(filePath, ...rest) {
      reads.push(String(filePath));
      return originalReadFileSync.call(this, filePath, ...rest);
    };

    try {
      transport.reset();
      const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assertAjvCompile(result, DRAFT_2020_URI);
      assert.equal(result.errors[0].code === "EXTERNAL_REF", false);
      assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(siblingPath)), false);
    } finally {
      fs.readFileSync = originalReadFileSync;
    }
  });

  test("classifies beyond-depth HTTPS and file-form $dynamicRef without changing the public AJV_COMPILE result", async () => {
    const cases = [
      ["https://example.invalid/s.json", "EXTERNAL_HTTPS"],
      ["other.json", "FILE_FORM"],
    ];

    for (const [value, classification] of cases) {
      const schema = {
        $schema: DRAFT_2020_URI,
        ...nestProperties({ $dynamicRef: value }, 41),
      };
      const scan = scanE2KeywordsAndReferences(schema);
      assert.deepEqual(scan.references, [
        { keyword: "$dynamicRef", value, classification },
      ], value);

      transport.reset();
      const result = await verifySchema(schema);
      assertAjvCompile(result, DRAFT_2020_URI);
      assert.equal(result.errors[0].code === "EXTERNAL_REF", false, value);
    }
  });

  test("keeps beyond-depth non-hash $recursiveRef at NOT_RUN / AJV_COMPILE", async () => {
    const schema = {
      $schema: DRAFT_2019_URI,
      ...nestProperties({ $recursiveRef: "https://example.invalid/s.json" }, 41),
    };
    const scan = scanE2KeywordsAndReferences(schema);
    assert.deepEqual(scan.references, [
      { keyword: "$recursiveRef", value: "https://example.invalid/s.json", classification: "NON_HASH_RECURSIVE_REF" },
    ]);

    transport.reset();
    const result = await verifySchema(schema);
    assertAjvCompile(result, DRAFT_2019_URI);
    assert.equal(result.errors[0].code === "EXTERNAL_REF", false);
  });

  test("T-E-28 maps a missing local named $dynamicRef to NOT_RUN / UNRESOLVED_REF", async () => {
    transport.reset();
    const result = await verifySchema({
      $schema: DRAFT_2020_URI,
      $dynamicRef: "#missing-node",
    });
    assertUnresolvedRef(result, DRAFT_2020_URI);
  });

  test("T-E-28 maps a missing local JSON Pointer $dynamicRef to NOT_RUN / UNRESOLVED_REF", async () => {
    transport.reset();
    const result = await verifySchema({
      $schema: DRAFT_2020_URI,
      $dynamicRef: "#/$defs/missing",
    });
    assertUnresolvedRef(result, DRAFT_2020_URI);
  });

  test("T-E-28 maps a missing local $dynamicRef beyond depth 40 to NOT_RUN / UNRESOLVED_REF", async () => {
    for (const depth of [41, 45]) {
      transport.reset();
      const result = await verifySchema({
        $schema: DRAFT_2020_URI,
        ...nestProperties({ $dynamicRef: "#missing-node" }, depth),
      });
      assertUnresolvedRef(result, DRAFT_2020_URI);
    }
  });

  test("T-E-28 does not load a sibling schema file for a missing local $dynamicRef", async () => {
    const directory = makeTempDir();
    const siblingPath = writeSchema(directory, {
      $schema: DRAFT_2020_URI,
      $defs: { missing: { type: "string" } },
      $dynamicAnchor: "missing-node",
      type: "string",
    }, "other.json");
    const schemaPath = writeSchema(directory, {
      $schema: DRAFT_2020_URI,
      $dynamicRef: "#/$defs/missing",
    });
    const reads = [];
    const originalReadFileSync = fs.readFileSync;
    fs.readFileSync = function patchedReadFileSync(filePath, ...rest) {
      reads.push(String(filePath));
      return originalReadFileSync.call(this, filePath, ...rest);
    };

    try {
      transport.reset();
      const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assertUnresolvedRef(result, DRAFT_2020_URI);
      assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(siblingPath)), false);
    } finally {
      fs.readFileSync = originalReadFileSync;
    }
  });

  test("present local $dynamicRef targets do not receive UNRESOLVED_REF", async () => {
    const cases = [
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#node",
        $defs: { node: { $anchor: "node", type: "string" } },
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#node",
        $defs: { node: { $dynamicAnchor: "node", type: "string" } },
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#/$defs/node",
        $defs: { node: { type: "string" } },
      },
      {
        $schema: DRAFT_2020_URI,
        $dynamicRef: "#",
        type: "string",
      },
      {
        $schema: DRAFT_2020_URI,
        ...nestProperties({
          $dynamicRef: "#node",
          $defs: { node: { $dynamicAnchor: "node", type: "string" } },
        }, 41),
      },
    ];

    for (const schema of cases) {
      transport.reset();
      const result = await verifySchema(schema);
      assertAjvCompile(result, DRAFT_2020_URI);
      assert.equal(result.errors[0].code === "UNRESOLVED_REF", false);
      assert.equal(result.errors[0].code === "EXTERNAL_REF", false);
      assert.equal(result.contract.status === "READY", false);
    }
  });

  test("AC-S1-07 takes precedence when a within-depth external $dynamicRef coexists with a missing local $dynamicRef", async () => {
    transport.reset();
    const result = await verifySchema({
      $schema: DRAFT_2020_URI,
      $dynamicRef: "https://example.invalid/s.json",
      $defs: {
        local: { $dynamicRef: "#missing-node" },
      },
    });
    assertExternalRef(result, DRAFT_2020_URI);
    assert.equal(result.errors[0].code === "UNRESOLVED_REF", false);
  });

  test("AC-S1-07 takes precedence over AC-S1-10 for mixed file-form and missing local $dynamicRef without reading a sibling", async () => {
    const directory = makeTempDir();
    const siblingPath = writeSchema(directory, {
      $schema: DRAFT_2020_URI,
      $dynamicAnchor: "missing-node",
      type: "string",
    }, "other.json");
    const schema = {
      $schema: DRAFT_2020_URI,
      $dynamicRef: "other.json",
      $defs: {
        local: { $dynamicRef: "#missing-node" },
      },
    };
    const schemaPath = writeSchema(directory, schema);
    const reads = [];
    const originalReadFileSync = fs.readFileSync;
    fs.readFileSync = function patchedReadFileSync(filePath, ...rest) {
      reads.push(String(filePath));
      return originalReadFileSync.call(this, filePath, ...rest);
    };

    try {
      const scan = scanE2KeywordsAndReferences(schema);
      assert.deepEqual(sortedReferences(scan.references), [
        { keyword: "$dynamicRef", value: "#missing-node", classification: "MISSING_LOCAL_TARGET" },
        { keyword: "$dynamicRef", value: "other.json", classification: "FILE_FORM" },
      ]);
      assert.equal(scan.anchors.some((entry) => entry.value === "missing-node"), false);

      transport.reset();
      const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assert.equal(result.status, "NOT_RUN");
      assert.equal(result.errors[0].code, "EXTERNAL_REF");
      assert.equal(result.contract.status, "UNSUPPORTED");
      assert.equal(result.contract.draft, DRAFT_2020_URI);
      assert.equal(result.errors[0].code === "UNRESOLVED_REF", false);
      assertNoNetwork(result);
      assert.equal(reads.some((entry) => path.resolve(entry) === path.resolve(siblingPath)), false);
    } finally {
      fs.readFileSync = originalReadFileSync;
    }
  });
});
