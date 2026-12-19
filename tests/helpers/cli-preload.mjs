/**
 * Test-only CLI preload. Used only by subprocess tests.
 * Scenario selection stays in the test process and never changes production policy.
 */
import { transport } from "./register-mocks.mjs";

const scenario = process.env.API_RCV_TEST_SCENARIO || "pass";

if (scenario === "mismatch") {
  transport.body = Buffer.from('{"id":"not-an-integer"}');
} else if (scenario === "timeout") {
  transport.scenario = "hang";
} else if (scenario === "redirect") {
  transport.status = 302;
  transport.headers = { location: "https://api.example.com/next" };
} else if (scenario === "status") {
  transport.status = 404;
} else if (scenario === "secret-body") {
  transport.body = Buffer.from('{"id":"not-an-integer","token":"s3cr3t-value"}');
}
