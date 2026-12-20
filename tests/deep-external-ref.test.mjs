import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { verifyContract } from "../scripts/verify-contract.mjs";
import { transport } from "./helpers/register-mocks.mjs";
import {
  makeTempDir,
  prepareProjectCwd,
  writeSchema,
} from "./helpers/fixtures.mjs";

function deeplyNestedExternalRef(depth) {
  let nested = { $ref: "https://example.com/external.schema.json" };
  for (let index = 0; index < depth; index += 1) {
    nested = { properties: { child: nested } };
  }
  return {
    $schema: "http://json-schema.org/draft-07/schema#",
    type: "object",
    ...nested,
  };
}

describe("deep external $ref regression", () => {
  beforeEach(() => {
    prepareProjectCwd();
  });

  test("fails closed for an external $ref nested beyond depth 40 and makes no request", async () => {
    const schemaPath = writeSchema(makeTempDir(), deeplyNestedExternalRef(45));
    const result = await verifyContract({
      url: "https://api.example.com/resource",
      schemaPath,
    });
    // Current V1.0 behavior: hasExternalRef stops at depth 40, so a deeper
    // external $ref is not classified as EXTERNAL_REF. AJV compile then fails
    // closed with AJV_COMPILE, and no network request is made.
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.networkAttempted, false);
    assert.equal(result.errors[0].code, "AJV_COMPILE");
    assert.equal(transport.dnsLookupCount, 0);
    assert.equal(transport.requestCount, 0);
  });
});
