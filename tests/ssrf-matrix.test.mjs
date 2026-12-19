import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { verifyContract } from "../scripts/verify-contract.mjs";
import { transport } from "./helpers/register-mocks.mjs";
import {
  DRAFT_07_SCHEMA,
  makeTempDir,
  prepareProjectCwd,
  writeSchema,
} from "./helpers/fixtures.mjs";

async function expectBlocked(url, schemaPath) {
  const result = await verifyContract({ url, schemaPath });
  assert.equal(result.status, "NOT_RUN");
  assert.equal(result.networkAttempted, false);
  assert.equal(result.errors[0].code, "SSRF_BLOCKED");
  assert.equal(transport.requestCount, 0);
  return result;
}

describe("SSRF regression matrix", () => {
  let schemaPath;

  beforeEach(() => {
    prepareProjectCwd();
    schemaPath = writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
  });

  test("blocks representative IPv4 private addresses", async () => {
    await expectBlocked("https://10.1.2.3/resource", schemaPath);
    await expectBlocked("https://172.16.9.4/resource", schemaPath);
    await expectBlocked("https://192.168.1.10/resource", schemaPath);
  });

  test("blocks CGNAT addresses", async () => {
    await expectBlocked("https://100.64.0.1/resource", schemaPath);
    await expectBlocked("https://100.127.255.254/resource", schemaPath);
  });

  test("blocks link-local and cloud metadata IPs", async () => {
    await expectBlocked("https://169.254.169.254/resource", schemaPath);
    await expectBlocked("https://169.254.0.1/resource", schemaPath);
  });

  test("blocks IPv6 loopback, unique-local, and link-local addresses", async () => {
    await expectBlocked("https://[::1]/resource", schemaPath);
    await expectBlocked("https://[fc00::1]/resource", schemaPath);
    await expectBlocked("https://[fd12:3456:789a::1]/resource", schemaPath);
    await expectBlocked("https://[fe80::1]/resource", schemaPath);
  });

  test("blocks IPv4-mapped IPv6 loopback", async () => {
    await expectBlocked("https://[::ffff:127.0.0.1]/resource", schemaPath);
  });

  test("blocks decimal and hexadecimal loopback URL forms", async () => {
    await expectBlocked("https://2130706433/resource", schemaPath);
    await expectBlocked("https://0x7f000001/resource", schemaPath);
  });

  test("blocks metadata hostname variants", async () => {
    await expectBlocked("https://metadata.google.internal/resource", schemaPath);
    await expectBlocked("https://metadata.goog/resource", schemaPath);
  });

  test("blocks localhost hostname variants, including trailing dots", async () => {
    await expectBlocked("https://localhost/resource", schemaPath);
    await expectBlocked("https://localhost./resource", schemaPath);
    await expectBlocked("https://foo.localhost/resource", schemaPath);
    await expectBlocked("https://LOCALHOST/resource", schemaPath);
  });

  test("blocks mixed DNS answers that include a blocked address", async () => {
    transport.lookup = async () => [
      { address: "8.8.8.8", family: 4 },
      { address: "127.0.0.1", family: 4 },
    ];
    await expectBlocked("https://mixed.example/resource", schemaPath);
  });

  test("blocks mixed DNS answers when the blocked address is IPv6", async () => {
    transport.lookup = async () => [
      { address: "8.8.8.8", family: 4 },
      { address: "::1", family: 6 },
    ];
    await expectBlocked("https://mixed6.example/resource", schemaPath);
  });
});
