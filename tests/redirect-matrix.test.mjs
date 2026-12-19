import assert from "node:assert/strict";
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

describe("redirect regression matrix", () => {
  let schemaPath;

  beforeEach(() => {
    prepareProjectCwd();
    schemaPath = writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
  });

  for (const status of [301, 302, 303, 307, 308]) {
    test(`does not follow HTTP ${status} redirects`, async () => {
      transport.status = status;
      transport.headers = {
        location: "https://127.0.0.1/private",
        "content-type": "application/json",
      };
      const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assert.equal(result.status, "FAIL");
      assert.equal(result.networkAttempted, true);
      assert.equal(result.errors[0].code, "REDIRECT_BLOCKED");
      assert.equal(transport.requestCount, 1);
    });
  }

  test("documents current HTTP 300 behavior without treating it as a followed redirect", async () => {
    transport.status = 300;
    transport.headers = {
      location: "https://127.0.0.1/private",
      "content-type": "application/json",
    };
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    // Current V1.0 behavior: 300 is not in REDIRECT_STATUSES, so the result is
    // FAIL / HTTP_STATUS rather than REDIRECT_BLOCKED. The Location is not requested.
    assert.equal(result.status, "FAIL");
    assert.equal(result.networkAttempted, true);
    assert.equal(result.errors[0].code, "HTTP_STATUS");
    assert.equal(result.http.status, 300);
    assert.equal(transport.requestCount, 1);
  });
});
