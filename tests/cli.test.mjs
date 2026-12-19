import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import {
  DRAFT_07_SCHEMA,
  PUBLIC_URL,
  makeTempDir,
  prepareProjectCwd,
  runCli,
  writeSchema,
} from "./helpers/fixtures.mjs";

describe("CLI contract and exit codes", () => {
  let schemaPath;

  beforeEach(() => {
    prepareProjectCwd();
    schemaPath = writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
  });

  test("exit 2 when arguments are missing", async () => {
    const result = await runCli({ args: [] });
    assert.equal(result.code, 2);
    assert.match(result.stdout, /Usage: node verify-contract.mjs <https-url> <schema-file>/);
  });

  test("exit 2 for a pre-request HTTPS rejection", async () => {
    const result = await runCli({
      args: ["http://api.example.com/resource", schemaPath],
    });
    assert.equal(result.code, 2);
    assert.match(result.stdout, /Final result: NOT_RUN/);
    assert.match(result.stdout, /Error code: HTTPS_REQUIRED/);
    assert.match(result.stdout, /Network attempt: no/);
  });

  test("exit 2 for a blocked hostname", async () => {
    const result = await runCli({
      args: ["https://localhost/resource", schemaPath],
    });
    assert.equal(result.code, 2);
    assert.match(result.stdout, /Final result: NOT_RUN/);
    assert.match(result.stdout, /Error code: SSRF_BLOCKED/);
  });

  test("exit 0 for PASS", async () => {
    const result = await runCli({
      args: [PUBLIC_URL, schemaPath],
      scenario: "pass",
    });
    assert.equal(result.code, 0);
    assert.match(result.stdout, /Final result: PASS/);
    assert.equal(result.stdout.includes('{"id":1}'), false);
  });

  test("exit 1 for FAIL", async () => {
    const result = await runCli({
      args: [PUBLIC_URL, schemaPath],
      scenario: "mismatch",
    });
    assert.equal(result.code, 1);
    assert.match(result.stdout, /Final result: FAIL/);
    assert.equal(result.stdout.includes("not-an-integer"), false);
  });

  test("exit 1 for a redirect refusal", async () => {
    const result = await runCli({
      args: [PUBLIC_URL, schemaPath],
      scenario: "redirect",
    });
    assert.equal(result.code, 1);
    assert.match(result.stdout, /Error code: REDIRECT_BLOCKED/);
    assert.match(result.stdout, /Final result: FAIL/);
  });
});
