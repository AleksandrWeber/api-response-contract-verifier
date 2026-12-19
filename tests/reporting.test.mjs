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

describe("reporting and privacy", () => {
  let schemaPath;

  beforeEach(() => {
    prepareProjectCwd();
    schemaPath = writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
  });

  test("report includes the expected PASS result", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(report, /Final result: PASS/);
    assert.match(report, /HTTP method: GET/);
    assert.match(report, /Network attempt: yes/);
    assert.match(report, /Contract validation: PASS/);
  });

  test("response body is not printed", async () => {
    transport.body = Buffer.from('{"id":1,"token":"s3cr3t-value"}');
    const result = await verifyContract({
      url: "https://api.example.com/resource",
      schemaPath,
    });
    const report = formatReport(result);
    assert.equal(result.status, "PASS");
    assert.equal(report.includes("s3cr3t-value"), false);
    assert.equal(report.includes('{"id":1'), false);
  });

  test("sensitive URL query values are redacted", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?api_key=abcd1234&limit=1",
      schemaPath,
    });
    const report = formatReport(result);
    assert.equal(result.url.includes("abcd1234"), false);
    assert.match(result.url, /api_key=REDACTED/);
    assert.match(result.url, /limit=1/);
    assert.equal(report.includes("abcd1234"), false);
  });

  test("URL credentials are not exposed", async () => {
    const result = await verifyContract({
      url: "https://user:s3cr3t@api.example.com/resource",
      schemaPath,
    });
    const report = formatReport(result);
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "INVALID_URL");
    assert.equal(result.url.includes("user"), false);
    assert.equal(result.url.includes("s3cr3t"), false);
    assert.equal(report.includes("s3cr3t"), false);
    assert.equal(transport.requestCount, 0);
  });

  test("AJV errors do not expose response field values", async () => {
    transport.body = Buffer.from('{"id":"s3cr3t-value"}');
    const result = await verifyContract({
      url: "https://api.example.com/resource",
      schemaPath,
    });
    const report = formatReport(result);
    assert.equal(result.status, "FAIL");
    assert.equal(result.validation.errors[0].message, "must be integer");
    assert.equal(JSON.stringify(result.validation.errors).includes("s3cr3t-value"), false);
    assert.equal(report.includes("s3cr3t-value"), false);
  });
});
