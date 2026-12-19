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

const SENTINELS = [
  "s3nt1nel-pwd",
  "s3nt1nel-bearer",
  "s3nt1nel-xak",
  "s3nt1nel-api",
  "s3nt1nel-tok",
  "s3nt1nel-api-key",
  "s3nt1nel-token",
  "s3nt1nel%2Denc",
  "s3nt1nel-enc",
  "s3nt1nel-frag-pwd",
  "s3nt1nel-frag-bearer",
  "s3nt1nel-frag-xak",
  "s3nt1nel-frag-api",
  "s3nt1nel-frag-tok",
  "s3nt1nel-frag%2Denc",
  "s3nt1nel-frag-enc",
  "s3nt1nel-frag-before",
  "s3nt1nel-frag-after",
  "s3nt1nel-frag-route",
];

function assertNoSentinels(result, report, extra = []) {
  const haystacks = [result.url, report, JSON.stringify(result), ...extra];
  for (const sentinel of [...SENTINELS, ...extra]) {
    for (const haystack of haystacks) {
      assert.equal(String(haystack).includes(sentinel), false, `leaked ${sentinel}`);
    }
  }
}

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

  test("redacts pwd query values in result.url and the report", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?pwd=s3nt1nel-pwd",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /pwd=REDACTED/);
    assertNoSentinels(result, report);
    assert.equal(transport.lastOptions.path, "/resource?pwd=s3nt1nel-pwd");
  });

  test("redacts bearer query values in result.url and the report", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?bearer=s3nt1nel-bearer",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /bearer=REDACTED/);
    assertNoSentinels(result, report);
    assert.equal(transport.lastOptions.path, "/resource?bearer=s3nt1nel-bearer");
  });

  test("redacts x-api-key query values in result.url and the report", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?x-api-key=s3nt1nel-xak",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /x-api-key=REDACTED/);
    assertNoSentinels(result, report);
    assert.equal(transport.lastOptions.path, "/resource?x-api-key=s3nt1nel-xak");
  });

  test("redacts api_key and token query values", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?api_key=s3nt1nel-api&token=s3nt1nel-tok",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /api_key=REDACTED/);
    assert.match(result.url, /token=REDACTED/);
    assertNoSentinels(result, report);
    assert.equal(transport.lastOptions.path, "/resource?api_key=s3nt1nel-api&token=s3nt1nel-tok");
  });

  test("redacts mixed-case pwd, bearer, and x-api-key parameter names", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?PWD=s3nt1nel-pwd&Bearer=s3nt1nel-bearer&X-API-KEY=s3nt1nel-xak",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /PWD=REDACTED/);
    assert.match(result.url, /Bearer=REDACTED/);
    assert.match(result.url, /X-API-KEY=REDACTED/);
    assertNoSentinels(result, report);
    assert.equal(
      transport.lastOptions.path,
      "/resource?PWD=s3nt1nel-pwd&Bearer=s3nt1nel-bearer&X-API-KEY=s3nt1nel-xak",
    );
  });

  test("redacts multiple sensitive parameters and preserves non-sensitive parameters", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?pwd=s3nt1nel-pwd&limit=1&bearer=s3nt1nel-bearer&x-api-key=s3nt1nel-xak",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /pwd=REDACTED/);
    assert.match(result.url, /limit=1/);
    assert.match(result.url, /bearer=REDACTED/);
    assert.match(result.url, /x-api-key=REDACTED/);
    assertNoSentinels(result, report);
    assert.equal(
      transport.lastOptions.path,
      "/resource?pwd=s3nt1nel-pwd&limit=1&bearer=s3nt1nel-bearer&x-api-key=s3nt1nel-xak",
    );
  });

  test("redacts percent-encoded sensitive parameter values", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?pwd=s3nt1nel%2Denc&limit=1",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /pwd=REDACTED/);
    assert.match(result.url, /limit=1/);
    assertNoSentinels(result, report);
    assert.equal(transport.lastOptions.path, "/resource?pwd=s3nt1nel%2Denc&limit=1");
  });

  test("redacts empty sensitive parameter values", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?pwd=&bearer=&x-api-key=",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /pwd=REDACTED/);
    assert.match(result.url, /bearer=REDACTED/);
    assert.match(result.url, /x-api-key=REDACTED/);
    assert.equal(result.url.includes("pwd=&"), false);
    assert.equal(report.includes("pwd=&"), false);
  });

  test("redacts sensitive values on pre-request error paths", async () => {
    const result = await verifyContract({
      url: "https://127.0.0.1/resource?pwd=s3nt1nel-pwd&api_key=s3nt1nel-api",
      schemaPath,
    });
    const report = formatReport(result);
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "SSRF_BLOCKED");
    assert.equal(transport.requestCount, 0);
    assert.match(result.url, /pwd=REDACTED/);
    assert.match(result.url, /api_key=REDACTED/);
    assertNoSentinels(result, report);
  });

  test("redacts sensitive values on post-request failure paths", async () => {
    transport.scenario = "error";
    transport.errorCode = "CERT_HAS_EXPIRED";
    const result = await verifyContract({
      url: "https://api.example.com/resource?token=s3nt1nel-tok&x-api-key=s3nt1nel-xak",
      schemaPath,
    });
    const report = formatReport(result);
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "TLS_FAILED");
    assert.match(result.url, /token=REDACTED/);
    assert.match(result.url, /x-api-key=REDACTED/);
    assertNoSentinels(result, report);
    assert.equal(
      transport.lastOptions.path,
      "/resource?token=s3nt1nel-tok&x-api-key=s3nt1nel-xak",
    );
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

  test("redacts sensitive fragment values from result, report, and serialized output", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource#pwd=s3nt1nel-frag-pwd",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /#pwd=REDACTED/);
    assertNoSentinels(result, report);
    assert.equal(transport.lastOptions.path, "/resource");
    assert.equal(String(transport.lastOptions.path).includes("#"), false);
  });

  test("redacts mixed-case sensitive fragment parameter names", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource#PWD=s3nt1nel-frag-pwd&Bearer=s3nt1nel-frag-bearer&X-API-KEY=s3nt1nel-frag-xak",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /#PWD=REDACTED/);
    assert.match(result.url, /Bearer=REDACTED/);
    assert.match(result.url, /X-API-KEY=REDACTED/);
    assertNoSentinels(result, report);
    assert.equal(transport.lastOptions.path, "/resource");
  });

  test("redacts multiple sensitive fragment parameters and keeps non-sensitive ones", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource#pwd=s3nt1nel-frag-pwd&limit=1&token=s3nt1nel-frag-tok&api_key=s3nt1nel-frag-api",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /pwd=REDACTED/);
    assert.match(result.url, /limit=1/);
    assert.match(result.url, /token=REDACTED/);
    assert.match(result.url, /api_key=REDACTED/);
    assertNoSentinels(result, report);
    assert.equal(transport.lastOptions.path, "/resource");
  });

  test("redacts empty sensitive fragment values", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource#pwd=&bearer=&x-api-key=",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /pwd=REDACTED/);
    assert.match(result.url, /bearer=REDACTED/);
    assert.match(result.url, /x-api-key=REDACTED/);
    assert.equal(result.url.includes("pwd=&"), false);
    assert.equal(report.includes("pwd=&"), false);
  });

  test("redacts percent-encoded sensitive fragment values", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource#pwd=s3nt1nel-frag%2Denc&limit=1",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /pwd=REDACTED/);
    assert.match(result.url, /limit=1/);
    assertNoSentinels(result, report);
    assert.equal(transport.lastOptions.path, "/resource");
  });

  test("leaves fragments without sensitive parameters unchanged", async () => {
    const plain = await verifyContract({
      url: "https://api.example.com/resource#section",
      schemaPath,
    });
    assert.equal(plain.url, "https://api.example.com/resource#section");

    prepareProjectCwd();
    const queryLike = await verifyContract({
      url: "https://api.example.com/resource#limit=1&view=full",
      schemaPath,
    });
    assert.equal(queryLike.url, "https://api.example.com/resource#limit=1&view=full");
  });

  test("redacts fragment secrets when query parameters are also present", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource?limit=1&pwd=s3nt1nel-pwd#token=s3nt1nel-frag-tok&view=full",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /limit=1/);
    assert.match(result.url, /pwd=REDACTED/);
    assert.match(result.url, /token=REDACTED/);
    assert.match(result.url, /view=full/);
    assertNoSentinels(result, report);
    assert.equal(transport.lastOptions.path, "/resource?limit=1&pwd=s3nt1nel-pwd");
    assert.equal(String(transport.lastOptions.path).includes("#"), false);
  });

  test("redacts fragment secrets on pre-request NOT_RUN paths", async () => {
    const result = await verifyContract({
      url: "https://127.0.0.1/resource#pwd=s3nt1nel-frag-pwd&api_key=s3nt1nel-frag-api",
      schemaPath,
    });
    const report = formatReport(result);
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "SSRF_BLOCKED");
    assert.equal(transport.requestCount, 0);
    assert.match(result.url, /pwd=REDACTED/);
    assert.match(result.url, /api_key=REDACTED/);
    assertNoSentinels(result, report);
  });

  test("redacts fragment secrets on post-request FAIL paths", async () => {
    transport.scenario = "error";
    transport.errorCode = "CERT_HAS_EXPIRED";
    const result = await verifyContract({
      url: "https://api.example.com/resource?limit=1#bearer=s3nt1nel-frag-bearer&x-api-key=s3nt1nel-frag-xak",
      schemaPath,
    });
    const report = formatReport(result);
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "TLS_FAILED");
    assert.match(result.url, /bearer=REDACTED/);
    assert.match(result.url, /x-api-key=REDACTED/);
    assertNoSentinels(result, report);
    assert.equal(transport.lastOptions.path, "/resource?limit=1");
    assert.equal(String(transport.lastOptions.path).includes("#"), false);
  });

  test("redacts a sensitive fragment value that appears before a question mark", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource#pwd=s3nt1nel-frag-before?view=full",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /#pwd=REDACTED\?view=full/);
    assertNoSentinels(result, report);
    assert.equal(transport.lastOptions.path, "/resource");
    assert.equal(String(transport.lastOptions.path).includes("#"), false);
  });

  test("redacts sensitive fragment values on both sides of a question mark", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource#pwd=s3nt1nel-frag-before?token=s3nt1nel-frag-after",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /#pwd=REDACTED\?token=REDACTED/);
    assertNoSentinels(result, report);
    assert.equal(transport.lastOptions.path, "/resource");
  });

  test("redacts a sensitive fragment value after a route prefix and question mark", async () => {
    const result = await verifyContract({
      url: "https://api.example.com/resource#/route?pwd=s3nt1nel-frag-route&view=full",
      schemaPath,
    });
    const report = formatReport(result);
    assert.match(result.url, /#\/route\?pwd=REDACTED&view=full/);
    assertNoSentinels(result, report);
    assert.equal(transport.lastOptions.path, "/resource");
  });
});
