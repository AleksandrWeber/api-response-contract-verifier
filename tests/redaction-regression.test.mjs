import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { formatReport, verifyContract } from "../scripts/verify-contract.mjs";
import { transport } from "./helpers/register-mocks.mjs";
import {
  DRAFT_07_SCHEMA,
  makeTempDir,
  prepareProjectCwd,
  writeSchema,
} from "./helpers/fixtures.mjs";

describe("sensitive-information redaction regression", () => {
  let schemaPath;

  beforeEach(() => {
    prepareProjectCwd();
    schemaPath = writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
  });

  test("redacts mixed-case secret query parameter names that are already listed", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?API_KEY=abcd1234&Token=secret-token",
      schemaPath,
    });
    const report = formatReport(result);
    assert.equal(result.url.includes("abcd1234"), false);
    assert.equal(result.url.includes("secret-token"), false);
    assert.match(result.url, /API_KEY=REDACTED/);
    assert.match(result.url, /Token=REDACTED/);
    assert.equal(report.includes("abcd1234"), false);
    assert.equal(report.includes("secret-token"), false);
  });

  test("characterization: pwd query values currently remain visible in the report", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?pwd=abcd1234",
      schemaPath,
    });
    const report = formatReport(result);
    // Characterization test for a known redaction gap, not a security requirement.
    // Current V1.0 behavior: pwd is not in SENSITIVE_QUERY_KEYS.
    // The current expected behavior exposes the query value in result.url and in the report.
    assert.match(result.url, /pwd=abcd1234/);
    assert.equal(report.includes("pwd=abcd1234"), true);
  });

  test("characterization: bearer query values currently remain visible in the report", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?bearer=abcd1234",
      schemaPath,
    });
    const report = formatReport(result);
    // Characterization test for a known redaction gap, not a security requirement.
    // Current V1.0 behavior: bearer is not in SENSITIVE_QUERY_KEYS.
    // The current expected behavior exposes the query value in result.url and in the report.
    assert.match(result.url, /bearer=abcd1234/);
    assert.equal(report.includes("bearer=abcd1234"), true);
  });

  test("characterization: x-api-key query values currently remain visible in the report", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?x-api-key=abcd1234",
      schemaPath,
    });
    const report = formatReport(result);
    // Characterization test for a known redaction gap, not a security requirement.
    // Current V1.0 behavior: x-api-key is not in SENSITIVE_QUERY_KEYS.
    // The current expected behavior exposes the query value in result.url and in the report.
    assert.match(result.url, /x-api-key=abcd1234/);
    assert.equal(report.includes("x-api-key=abcd1234"), true);
  });

  test("AJV enum, const, and pattern errors do not expose response field values", async () => {
    const cases = [
      {
        schema: {
          $schema: "http://json-schema.org/draft-07/schema#",
          type: "object",
          properties: { id: { enum: ["allowed"] } },
        },
        keyword: "enum",
      },
      {
        schema: {
          $schema: "http://json-schema.org/draft-07/schema#",
          type: "object",
          properties: { id: { const: "allowed" } },
        },
        keyword: "const",
      },
      {
        schema: {
          $schema: "http://json-schema.org/draft-07/schema#",
          type: "object",
          properties: { id: { type: "string", pattern: "^ok$" } },
        },
        keyword: "pattern",
      },
    ];

    for (const entry of cases) {
      prepareProjectCwd();
      const caseSchema = writeSchema(makeTempDir(), entry.schema);
      transport.body = Buffer.from('{"id":"s3cr3t-value"}');
      const result = await verifyContract({
        url: "https://api.example.com/resource",
        schemaPath: caseSchema,
      });
      const report = formatReport(result);
      assert.equal(result.status, "FAIL");
      assert.equal(result.validation.errors[0].keyword, entry.keyword);
      assert.equal(JSON.stringify(result.validation.errors).includes("s3cr3t-value"), false);
      assert.equal(report.includes("s3cr3t-value"), false);
      assert.equal(report.includes('{"id":"s3cr3t-value"}'), false);
    }
  });

  test("reports do not expose response bodies or field values", async () => {
    transport.body = Buffer.from('{"id":1,"secret":"s3cr3t-value"}');
    const result = await verifyContract({
      url: "https://api.example.com/resource",
      schemaPath,
    });
    const report = formatReport(result);
    assert.equal(result.status, "PASS");
    assert.equal(report.includes("s3cr3t-value"), false);
    assert.equal(report.includes('{"id":1'), false);
  });
});
