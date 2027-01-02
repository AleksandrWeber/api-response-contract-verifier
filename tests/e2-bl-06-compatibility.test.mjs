import assert from "node:assert/strict";
import fs from "node:fs";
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

const DRAFT_07_URI = "http://json-schema.org/draft-07/schema#";
const DRAFT_2019_URI = "https://json-schema.org/draft/2019-09/schema";
const DRAFT_2020_URI = "https://json-schema.org/draft/2020-12/schema";
const UNSUPPORTED_DRAFT_URI = "https://example.invalid/unsupported-draft";

const VALID_OBJECT = {
  type: "object",
  required: ["id"],
  properties: { id: { type: "integer" } },
};

async function verifySchema(schema) {
  const schemaPath = writeSchema(makeTempDir(), schema);
  return verifyContract({ url: PUBLIC_URL, schemaPath });
}

function assertNoNetwork(result) {
  assert.equal(result.networkAttempted, false);
  assert.equal(transport.dnsLookupCount, 0);
  assert.equal(transport.requestCount, 0);
}

function assertAjvCompile(result, draft) {
  assert.equal(result.status, "NOT_RUN");
  assert.equal(result.errors[0].code, "AJV_COMPILE");
  assert.equal(result.contract.status, "INVALID");
  assert.equal(result.contract.draft, draft);
  assertNoNetwork(result);
}

describe("E2-BL-06 draft/keyword compatibility boundary", () => {
  beforeEach(() => {
    prepareProjectCwd();
  });

  test("AC-E2-D02-01 Draft 2020-12 recognizes $dynamicRef and $dynamicAnchor as approved combinations", async () => {
    const dynamicRef = await verifySchema({
      $schema: DRAFT_2020_URI,
      $dynamicRef: "#node",
      $defs: { node: { $dynamicAnchor: "node", type: "string" } },
    });
    assert.deepEqual(dynamicRef.contract.e2Compatibility.recognizedApproved, ["$dynamicRef", "$dynamicAnchor"]);
    assert.deepEqual(dynamicRef.contract.e2Compatibility.unapproved, []);
    assertAjvCompile(dynamicRef, DRAFT_2020_URI);

    transport.reset();
    const dynamicAnchor = await verifySchema({
      $schema: DRAFT_2020_URI,
      $dynamicAnchor: "node",
      ...VALID_OBJECT,
    });
    assert.deepEqual(dynamicAnchor.contract.e2Compatibility.recognizedApproved, ["$dynamicAnchor"]);
    assert.deepEqual(dynamicAnchor.contract.e2Compatibility.unapproved, []);
    assertAjvCompile(dynamicAnchor, DRAFT_2020_URI);
  });

  test("AC-E2-D02-01 Draft 2019-09 recognizes $recursiveRef and $recursiveAnchor as approved combinations", async () => {
    const recursiveRef = await verifySchema({
      $schema: DRAFT_2019_URI,
      $recursiveRef: "#",
      $recursiveAnchor: true,
    });
    assert.deepEqual(recursiveRef.contract.e2Compatibility.recognizedApproved, ["$recursiveRef", "$recursiveAnchor"]);
    assert.deepEqual(recursiveRef.contract.e2Compatibility.unapproved, []);
    assertAjvCompile(recursiveRef, DRAFT_2019_URI);

    transport.reset();
    const recursiveAnchor = await verifySchema({
      $schema: DRAFT_2019_URI,
      $recursiveAnchor: true,
      ...VALID_OBJECT,
    });
    assert.deepEqual(recursiveAnchor.contract.e2Compatibility.recognizedApproved, ["$recursiveAnchor"]);
    assert.deepEqual(recursiveAnchor.contract.e2Compatibility.unapproved, []);
    assertAjvCompile(recursiveAnchor, DRAFT_2019_URI);
  });

  test("AC-E2-D02-02 unapproved E2 combinations on supported drafts return NOT_RUN / AJV_COMPILE before DNS and HTTP", async () => {
    const cases = [
      [DRAFT_2020_URI, { $schema: DRAFT_2020_URI, $recursiveRef: "#", ...VALID_OBJECT }, ["$recursiveRef"]],
      [DRAFT_2020_URI, { $schema: DRAFT_2020_URI, $recursiveAnchor: true, ...VALID_OBJECT }, ["$recursiveAnchor"]],
      [DRAFT_2019_URI, { $schema: DRAFT_2019_URI, $dynamicRef: "#node", ...VALID_OBJECT }, ["$dynamicRef"]],
      [DRAFT_2019_URI, { $schema: DRAFT_2019_URI, $dynamicAnchor: "node", ...VALID_OBJECT }, ["$dynamicAnchor"]],
    ];

    for (const [draft, schema, unapproved] of cases) {
      transport.reset();
      const result = await verifySchema(schema);
      assert.deepEqual(result.contract.e2Compatibility.unapproved, unapproved, draft);
      assert.deepEqual(result.contract.e2Compatibility.recognizedApproved, [], draft);
      assertAjvCompile(result, draft);
    }
  });

  test("AC-E2-D02-03 unsupported declared draft retains precedence over E2 keyword compatibility", async () => {
    const result = await verifySchema({
      $schema: UNSUPPORTED_DRAFT_URI,
      $dynamicRef: "#node",
      $recursiveRef: "#",
      ...VALID_OBJECT,
    });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "UNSUPPORTED_DRAFT");
    assert.equal(result.contract.status, "UNSUPPORTED");
    assert.equal(result.contract.draft, UNSUPPORTED_DRAFT_URI);
    assertNoNetwork(result);
  });

  test("AC-E2-D02-04 Draft-07 fallback remains unchanged and does not gain E2 keyword support", async () => {
    transport.body = Buffer.from('{"id":1}');
    const omitted = await verifySchema(VALID_OBJECT);
    assert.equal(omitted.status, "PASS");
    assert.equal(omitted.contract.draft, DRAFT_07_URI);
    assert.equal(omitted.contract.warnings[0].code, "DRAFT_NOT_DECLARED");
    assert.deepEqual(omitted.contract.e2Compatibility.recognizedApproved, []);
    assert.deepEqual(omitted.contract.e2Compatibility.unapproved, []);

    for (const keyword of ["$dynamicRef", "$dynamicAnchor", "$recursiveRef", "$recursiveAnchor"]) {
      transport.reset();
      const schema = {
        $schema: DRAFT_07_URI,
        type: "string",
        [keyword]: keyword.endsWith("Anchor") ? (keyword === "$recursiveAnchor" ? true : "node") : "#node",
      };
      const declared = await verifySchema(schema);
      assert.deepEqual(declared.contract.e2Compatibility.recognizedApproved, [], keyword);
      assert.deepEqual(declared.contract.e2Compatibility.unapproved, [keyword], keyword);
      assertAjvCompile(declared, DRAFT_07_URI);

      transport.reset();
      const fallbackSchema = { type: "string", [keyword]: schema[keyword] };
      const fallback = await verifySchema(fallbackSchema);
      assert.equal(fallback.contract.warnings[0].code, "DRAFT_NOT_DECLARED", keyword);
      assert.deepEqual(fallback.contract.e2Compatibility.unapproved, [keyword], keyword);
      assertAjvCompile(fallback, DRAFT_07_URI);
    }

    transport.reset();
    transport.body = Buffer.from('{"id":1}');
    const preserved = await verifySchema(DRAFT_07_SCHEMA);
    assert.equal(preserved.status, "PASS");
    assert.equal(preserved.contract.draft, DRAFT_07_URI);
  });

  test("AC-E2-D02-05 keyword-like names in examples, annotations, and ordinary data remain data", async () => {
    const payload = {
      $dynamicRef: "#node",
      $dynamicAnchor: "node",
      $recursiveRef: "#",
      $recursiveAnchor: true,
    };

    const cases = [
      {
        $schema: DRAFT_2020_URI,
        ...VALID_OBJECT,
        examples: [payload],
      },
      {
        $schema: DRAFT_2019_URI,
        ...VALID_OBJECT,
        default: payload,
      },
      {
        $schema: DRAFT_2020_URI,
        ...VALID_OBJECT,
        properties: {
          id: { type: "integer" },
          extra: { const: payload },
        },
      },
      {
        $schema: DRAFT_2020_URI,
        type: "object",
        required: ["id"],
        properties: {
          id: { type: "integer" },
          $dynamicRef: { type: "string" },
          $recursiveAnchor: { type: "boolean" },
        },
      },
      {
        $schema: DRAFT_07_URI,
        ...VALID_OBJECT,
        examples: [payload],
      },
    ];

    for (const schema of cases) {
      transport.reset();
      transport.body = Buffer.from('{"id":1}');
      const result = await verifySchema(schema);
      assert.equal(result.status, "PASS");
      assert.equal(result.contract.status, "READY");
      assert.deepEqual(result.contract.e2Compatibility.recognizedApproved, []);
      assert.deepEqual(result.contract.e2Compatibility.unapproved, []);
    }
  });

  test("AC-E2-D02-06 AJV strict mode remains enabled and is not the sole compatibility enforcement", async () => {
    const source = fs.readFileSync(SCRIPT, "utf8");
    assert.match(source, /new Compiler\(\{ strict: true, allErrors: true \}\)/);
    assert.equal(source.includes("strict: false"), false);
    assert.equal(source.includes("strictSchema: false"), false);
    assert.match(source, /APPROVED_E2_KEYWORDS/);
    assert.match(source, /classifyE2Compatibility/);
    assert.match(source, /e2Compatibility\.unapproved\.length > 0/);
    assert.match(source, /supportsE2Isolation\(draft\) && hasE2Construct\(schema\)/);
    assert.equal(source.includes("compileAsync"), false);
    assert.equal(source.includes("loadSchema"), false);
    assert.equal(source.includes('ajv.addKeyword("$dynamicRef")'), false);
    assert.equal(source.includes('ajv.addKeyword("$recursiveRef")'), false);

    transport.reset();
    const unknownKeyword = await verifySchema({
      $schema: DRAFT_2020_URI,
      ...VALID_OBJECT,
      notAKeyword: true,
    });
    assertAjvCompile(unknownKeyword, DRAFT_2020_URI);
  });

  test("TD-01 still blocks approved E2 execution and keeps DNS and HTTP at zero", async () => {
    const approvedCases = [
      [DRAFT_2020_URI, { $schema: DRAFT_2020_URI, $dynamicRef: "#node" }],
      [DRAFT_2020_URI, { $schema: DRAFT_2020_URI, $dynamicAnchor: "node", type: "string" }],
      [DRAFT_2019_URI, { $schema: DRAFT_2019_URI, $recursiveRef: "#" }],
      [DRAFT_2019_URI, { $schema: DRAFT_2019_URI, $recursiveAnchor: true, type: "string" }],
    ];

    for (const [draft, schema] of approvedCases) {
      transport.reset();
      const result = await verifySchema(schema);
      assert.equal(result.contract.e2Compatibility.recognizedApproved.length > 0, true, draft);
      assert.deepEqual(result.contract.e2Compatibility.unapproved, [], draft);
      if (schema.$dynamicRef === "#node" && schema.$defs === undefined) {
        assert.equal(result.status, "NOT_RUN");
        assert.equal(result.errors[0].code, "UNRESOLVED_REF");
        assert.equal(result.contract.status, "INVALID");
        assert.equal(result.contract.draft, draft);
        assertNoNetwork(result);
        continue;
      }
      assertAjvCompile(result, draft);
    }
  });

  test("AC-E2-D02-02 nested unapproved E2 keywords in schema locations are detected before DNS and HTTP", async () => {
    const nestedCases = [
      ["allOf", {
        $schema: DRAFT_2020_URI,
        allOf: [{ $recursiveRef: "#" }],
      }],
      ["oneOf", {
        $schema: DRAFT_2020_URI,
        oneOf: [{ $recursiveRef: "#" }],
      }],
      ["items", {
        $schema: DRAFT_2020_URI,
        type: "array",
        items: { $recursiveRef: "#" },
      }],
      ["prefixItems", {
        $schema: DRAFT_2020_URI,
        type: "array",
        prefixItems: [{ $recursiveRef: "#" }],
      }],
      ["additionalProperties", {
        $schema: DRAFT_2020_URI,
        type: "object",
        additionalProperties: { $recursiveRef: "#" },
      }],
      ["dependentSchemas", {
        $schema: DRAFT_2020_URI,
        type: "object",
        dependentSchemas: { id: { $recursiveRef: "#" } },
      }],
      ["unevaluatedProperties", {
        $schema: DRAFT_2020_URI,
        type: "object",
        unevaluatedProperties: { $recursiveRef: "#" },
      }],
    ];

    for (const [location, schema] of nestedCases) {
      transport.reset();
      const result = await verifySchema(schema);
      assert.deepEqual(result.contract.e2Compatibility.unapproved, ["$recursiveRef"], location);
      assert.equal(result.contract.e2Compatibility.recognizedApproved.includes("$recursiveRef"), false, location);
      assert.deepEqual(result.contract.e2Compatibility.recognizedApproved, [], location);
      assert.equal(result.status, "NOT_RUN", location);
      assert.equal(result.errors[0].code, "AJV_COMPILE", location);
      assert.equal(result.networkAttempted, false, location);
      assert.equal(transport.dnsLookupCount, 0, location);
      assert.equal(transport.requestCount, 0, location);
      assertAjvCompile(result, DRAFT_2020_URI);
    }
  });

  test("AC-E2-D02-05 ordinary-data keyword-like names are not classified as schema keywords", async () => {
    const payload = {
      $dynamicRef: "#node",
      $recursiveRef: "#",
    };

    const cases = [
      ["const property value", {
        $schema: DRAFT_2020_URI,
        ...VALID_OBJECT,
        properties: {
          id: { type: "integer" },
          extra: { const: payload },
        },
      }],
      ["examples object", {
        $schema: DRAFT_2020_URI,
        ...VALID_OBJECT,
        examples: [payload],
      }],
      ["property name resembling an E2 keyword", {
        $schema: DRAFT_2020_URI,
        type: "object",
        required: ["id"],
        properties: {
          id: { type: "integer" },
          $dynamicRef: { type: "string" },
          $recursiveRef: { type: "string" },
        },
      }],
    ];

    for (const [label, schema] of cases) {
      transport.reset();
      transport.body = Buffer.from('{"id":1}');
      const result = await verifySchema(schema);
      assert.equal(result.status, "PASS", label);
      assert.equal(result.contract.status, "READY", label);
      assert.deepEqual(result.contract.e2Compatibility.recognizedApproved, [], label);
      assert.deepEqual(result.contract.e2Compatibility.unapproved, [], label);
    }
  });
});
