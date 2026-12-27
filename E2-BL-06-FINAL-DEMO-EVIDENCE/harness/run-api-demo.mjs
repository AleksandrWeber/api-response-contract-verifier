import fs from "node:fs";
import path from "node:path";
import { verifyContract } from "/private/tmp/agensi-api-response-contract-verifier-skill/scripts/verify-contract.mjs";
import { transport } from "/private/tmp/agensi-api-response-contract-verifier-skill/tests/helpers/register-mocks.mjs";

const ROOT = "/private/tmp/agensi-api-response-contract-verifier-skill";
const INPUT_DIR = path.join(ROOT, "E2-BL-06-FINAL-DEMO-EVIDENCE/api/inputs");
const OUTPUT = path.join(ROOT, "E2-BL-06-FINAL-DEMO-EVIDENCE/api/outputs/api-demo-results.json");
const PUBLIC_URL = "https://api.example.com/resource";

const cases = [
  "01-2020-dynamicRef-approved.json",
  "02-2020-recursiveRef-unapproved.json",
  "03-2019-recursiveRef-approved.json",
  "04-2019-dynamicRef-unapproved.json",
];

process.chdir(ROOT);
transport.body = Buffer.from('{"id":1}');

const results = [];
for (const filename of cases) {
  transport.reset();
  transport.body = Buffer.from('{"id":1}');
  const schemaPath = path.join(INPUT_DIR, filename);
  const result = await verifyContract({ url: PUBLIC_URL, schemaPath });
  results.push({
    case: filename,
    schemaPath,
    url: PUBLIC_URL,
    recognizedApproved: result.contract?.e2Compatibility?.recognizedApproved ?? null,
    unapproved: result.contract?.e2Compatibility?.unapproved ?? null,
    contractStatus: result.contract?.status ?? null,
    contractDraft: result.contract?.draft ?? null,
    resultStatus: result.status,
    errorCode: result.errors[0]?.code ?? null,
    networkAttempted: result.networkAttempted,
    dnsLookupCount: transport.dnsLookupCount,
    requestCount: transport.requestCount,
  });
}

fs.writeFileSync(OUTPUT, `${JSON.stringify({ url: PUBLIC_URL, results }, null, 2)}\n`);
console.log(JSON.stringify({ url: PUBLIC_URL, results }, null, 2));
