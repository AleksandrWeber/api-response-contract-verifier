import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { transport } from "./register-mocks.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const SCRIPT = path.join(ROOT, "scripts/verify-contract.mjs");
export const PUBLIC_URL = "https://api.example.com/resource";

export const DRAFT_07_SCHEMA = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  required: ["id"],
  properties: {
    id: { type: "integer" },
  },
};

export function ensureProjectAjv() {
  const manifestPath = path.join(ROOT, "node_modules/ajv/package.json");
  if (!fs.existsSync(path.join(ROOT, "package.json")) || !fs.existsSync(manifestPath)) {
    throw new Error("AJV 8.20.0 must be installed in this project before running tests: npm install ajv@8.20.0");
  }
  const version = JSON.parse(fs.readFileSync(manifestPath, "utf8")).version;
  if (version !== "8.20.0") {
    throw new Error(`Expected ajv@8.20.0 in the project node_modules, found ${version}`);
  }
}

export function makeTempDir(prefix = "api-rcv-") {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

export function writeSchema(directory, contents, filename = "contract.schema.json") {
  const schemaPath = path.join(directory, filename);
  const text = typeof contents === "string" ? contents : JSON.stringify(contents, null, 2);
  fs.writeFileSync(schemaPath, text);
  return schemaPath;
}

export function prepareProjectCwd() {
  ensureProjectAjv();
  process.chdir(ROOT);
  transport.reset();
}

export function runCli({
  args = [],
  cwd = ROOT,
  scenario = null,
  env = {},
} = {}) {
  const nodeArgs = [];
  if (scenario) {
    nodeArgs.push(
      "--experimental-test-module-mocks",
      "--import",
      path.join(ROOT, "tests/helpers/cli-preload.mjs"),
    );
  }
  nodeArgs.push(SCRIPT, ...args);

  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, nodeArgs, {
      cwd,
      env: {
        ...process.env,
        ...env,
        ...(scenario ? { API_RCV_TEST_SCENARIO: scenario } : {}),
      },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ code, stdout, stderr });
    });
  });
}
