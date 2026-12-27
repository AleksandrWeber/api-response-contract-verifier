import fs from "node:fs";
import { transport } from "/private/tmp/agensi-api-response-contract-verifier-skill/tests/helpers/register-mocks.mjs";

const out = process.env.E2_BL06_COUNTER_FILE;
process.on("exit", () => {
  if (!out) return;
  fs.writeFileSync(
    out,
    `${JSON.stringify({
      dnsLookupCount: transport.dnsLookupCount,
      requestCount: transport.requestCount,
    }, null, 2)}\n`,
  );
});
