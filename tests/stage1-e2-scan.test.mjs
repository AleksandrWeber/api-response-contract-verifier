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

async function verifySchema(schema) {
  const schemaPath = writeSchema(makeTempDir(), schema);
  return verifyContract({ url: PUBLIC_URL, schemaPath });
}

function assertNoNetwork(result) {
  assert.equal(result.networkAttempted, false);
  assert.equal(transport.dnsLookupCount, 0);
  assert.equal(transport.requestCount, 0);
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

    assert.deepEqual(
      [...scan.references].sort((left, right) => `${left.keyword}:${left.value}`.localeCompare(`${right.keyword}:${right.value}`)),
      [
        { keyword: "$dynamicRef", value: "#missing-dynamic" },
        { keyword: "$dynamicRef", value: "https://example.invalid/other.json" },
        { keyword: "$recursiveRef", value: "#/not-hash" },
        { keyword: "$recursiveRef", value: "sibling.json" },
      ],
    );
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
      { keyword: "$dynamicRef", value: "#deep-node" },
      { keyword: "$recursiveRef", value: "#" },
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
    assert.deepEqual(
      [...scan.references].sort((left, right) => `${left.keyword}:${left.value}`.localeCompare(`${right.keyword}:${right.value}`)),
      [
        { keyword: "$dynamicRef", value: "#b" },
        { keyword: "$recursiveRef", value: "#" },
      ],
    );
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
      assert.deepEqual(
        [...scan.references].sort((left, right) => `${left.keyword}:${left.value}`.localeCompare(`${right.keyword}:${right.value}`)),
        [
          { keyword: "$dynamicRef", value: "#/$defs/missing" },
          { keyword: "$dynamicRef", value: "sibling.json" },
        ],
      );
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
});
