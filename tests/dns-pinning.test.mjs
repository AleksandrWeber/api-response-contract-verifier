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

// These tests use the mocked DNS and HTTPS transport.
// They invoke the verifier's pinned lookup callback through that mock.
// They do not perform actual DNS resolution and do not prove real HTTPS
// socket address selection.

describe("DNS pinning regression", () => {
  let schemaPath;

  beforeEach(() => {
    prepareProjectCwd();
    schemaPath = writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
    transport.lookup = async () => [
      { address: "8.8.8.8", family: 4 },
      { address: "1.1.1.1", family: 4 },
    ];
  });

  test("mock-invoked pinned lookup with all:true returns only the pre-checked addresses", async () => {
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    const addresses = await transport.invokePinnedLookup("api.example.com", { all: true });
    assert.deepEqual(addresses, [
      { address: "8.8.8.8", family: 4 },
      { address: "1.1.1.1", family: 4 },
    ]);
  });

  test("mock-invoked pinned lookup with all:false returns the first pre-checked address", async () => {
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    const selected = await transport.invokePinnedLookup("api.example.com", { all: false });
    assert.deepEqual(selected, { address: "8.8.8.8", family: 4 });
  });

  test("mock-invoked pinned lookup ignores hostname mismatch and returns only the pre-checked addresses", async () => {
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    const addresses = await transport.invokePinnedLookup("rebind.example", { all: true });
    assert.deepEqual(addresses, [
      { address: "8.8.8.8", family: 4 },
      { address: "1.1.1.1", family: 4 },
    ]);
  });

  test("mock-based DNS rebinding simulation cannot replace the validated address set", async () => {
    // Mock DNS would return a private address on any lookup after the first.
    // The verifier is expected to consult mocked DNS once, then keep the
    // already validated addresses in the pinned callback.
    transport.lookup = async () => {
      if (transport.dnsLookupCount === 1) {
        return [{ address: "8.8.8.8", family: 4 }];
      }
      return [{ address: "127.0.0.1", family: 4 }];
    };

    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    assert.equal(transport.dnsLookupCount, 1);
    assert.equal(transport.requestCount, 1);
    assert.equal(typeof transport.lastOptions.lookup, "function");

    const pinned = await transport.invokePinnedLookup("api.example.com", { all: true });
    assert.deepEqual(pinned, [{ address: "8.8.8.8", family: 4 }]);
    assert.equal(transport.dnsLookupCount, 1);
  });

  test("mocked HTTPS request records pinned lookup results for the pre-checked addresses", async () => {
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "PASS");
    assert.equal(transport.requestCount, 1);
    assert.equal(transport.lastOptions.hostname, "api.example.com");
    assert.deepEqual(transport.lastPinned, [
      { address: "8.8.8.8", family: 4 },
      { address: "1.1.1.1", family: 4 },
    ]);
    assert.deepEqual(transport.lastPinnedSingle, { address: "8.8.8.8", family: 4 });
  });
});
