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

// These tests use mocked DNS and HTTPS transport.
// Certificate error codes are injected through the mock.
// The tests do not perform a live TLS handshake.
// They do not prove live certificate verification against a real peer.

const TLS_CASES = [
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "UNABLE_TO_GET_ISSUER_CERT",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "CERT_HAS_EXPIRED",
  "CERT_NOT_YET_VALID",
  "CERT_SIGNATURE_FAILURE",
  "CERT_REVOKED",
  "ERR_TLS_CERT_ALTNAME_INVALID",
  "ERR_TLS_CERT_ALTNAME_FORMAT",
];

describe("TLS verification regression", () => {
  let schemaPath;

  beforeEach(() => {
    prepareProjectCwd();
    schemaPath = writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
  });

  test("rejectUnauthorized remains true", async () => {
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    assert.equal(transport.lastOptions.rejectUnauthorized, true);
    assert.equal(transport.lastOptions.servername, "api.example.com");
  });

  for (const errorCode of TLS_CASES) {
    test(`maps ${errorCode} to FAIL / TLS_FAILED`, async () => {
      transport.scenario = "error";
      transport.errorCode = errorCode;
      const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
      assert.equal(result.status, "FAIL");
      assert.equal(result.networkAttempted, true);
      assert.equal(result.errors[0].code, "TLS_FAILED");
      assert.equal(transport.lastOptions.rejectUnauthorized, true);
    });
  }

  test("represents hostname verification failure without disabling TLS checks", async () => {
    transport.scenario = "error";
    transport.errorCode = "ERR_TLS_CERT_ALTNAME_INVALID";
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "FAIL");
    assert.equal(result.errors[0].code, "TLS_FAILED");
    assert.equal(transport.lastOptions.rejectUnauthorized, true);
  });
});
