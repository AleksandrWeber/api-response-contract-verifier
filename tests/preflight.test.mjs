import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, test } from "node:test";
import { verifyContract } from "../scripts/verify-contract.mjs";
import { transport } from "./helpers/register-mocks.mjs";
import {
  DRAFT_07_SCHEMA,
  PUBLIC_URL,
  ROOT,
  makeTempDir,
  prepareProjectCwd,
  writeSchema,
} from "./helpers/fixtures.mjs";

describe("preflight and production policy", () => {
  let schemaPath;
  const originalCwd = ROOT;

  beforeEach(() => {
    prepareProjectCwd();
    schemaPath = writeSchema(makeTempDir(), DRAFT_07_SCHEMA);
  });

  afterEach(() => {
    process.chdir(originalCwd);
  });

  test("NOT_RUN when AJV is missing from the project", async () => {
    const emptyProject = makeTempDir("api-rcv-no-ajv-");
    fs.writeFileSync(path.join(emptyProject, "package.json"), JSON.stringify({ name: "empty" }));
    process.chdir(emptyProject);
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.networkAttempted, false);
    assert.equal(result.errors[0].code, "AJV_MISSING");
    assert.equal(transport.requestCount, 0);
  });

  test("NOT_RUN when AJV is not version 8.20.0", async () => {
    const project = makeTempDir("api-rcv-wrong-ajv-");
    fs.writeFileSync(path.join(project, "package.json"), JSON.stringify({ name: "wrong-ajv" }));
    fs.mkdirSync(path.join(project, "node_modules/ajv"), { recursive: true });
    fs.writeFileSync(
      path.join(project, "node_modules/ajv/package.json"),
      JSON.stringify({ name: "ajv", version: "8.17.1" }),
    );
    process.chdir(project);
    const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "AJV_VERSION");
    assert.equal(transport.requestCount, 0);
  });

  test("rejects metadata hostnames before DNS", async () => {
    const result = await verifyContract({
      url: "https://metadata.google.internal/resource",
      schemaPath,
    });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "SSRF_BLOCKED");
    assert.equal(transport.requestCount, 0);
  });

  test("rejects private IPv4 literals", async () => {
    const result = await verifyContract({
      url: "https://192.168.1.10/resource",
      schemaPath,
    });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "SSRF_BLOCKED");
  });

  test("rejects non-HTTPS schemes other than http as INVALID_URL", async () => {
    const result = await verifyContract({
      url: "file:///etc/passwd",
      schemaPath,
    });
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.errors[0].code, "INVALID_URL");
  });
});
