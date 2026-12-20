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
} else if (scenario === "status-201") {
  transport.status = 201;
} else if (scenario === "headers-pass-sentinels") {
  transport.headers = {
    "content-type": "application/json",
    Authorization: "cli-pass-authorization-7f3a91",
    "Proxy-Authorization": "cli-pass-proxy-authorization-7f3a91",
    Cookie: "cli-pass-cookie-7f3a91",
    "Set-Cookie": "cli-pass-set-cookie-7f3a91",
    "WWW-Authenticate": "cli-pass-www-authenticate-7f3a91",
    "Proxy-Authenticate": "cli-pass-proxy-authenticate-7f3a91",
    "X-Api-Key": "cli-pass-x-api-key-7f3a91",
    "Api-Key": "cli-pass-api-key-7f3a91",
    "X-Auth-Token": "cli-pass-x-auth-token-7f3a91",
    "X-Csrf-Token": "cli-pass-x-csrf-token-7f3a91",
    "X-Unconfigured-Cli": "cli-pass-unconfigured-7f3a91",
  };
  transport.rawHeaders = [
    "Content-Type", "application/json",
    "Authorization", "cli-pass-authorization-7f3a91",
    "Proxy-Authorization", "cli-pass-proxy-authorization-7f3a91",
    "Cookie", "cli-pass-cookie-7f3a91",
    "Set-Cookie", "cli-pass-set-cookie-7f3a91",
    "WWW-Authenticate", "cli-pass-www-authenticate-7f3a91",
    "Proxy-Authenticate", "cli-pass-proxy-authenticate-7f3a91",
    "X-Api-Key", "cli-pass-x-api-key-7f3a91",
    "Api-Key", "cli-pass-api-key-7f3a91",
    "X-Auth-Token", "cli-pass-x-auth-token-7f3a91",
    "X-Csrf-Token", "cli-pass-x-csrf-token-7f3a91",
    "X-Unconfigured-Cli", "cli-pass-unconfigured-7f3a91",
  ];
} else if (scenario === "header-assert-fail") {
  transport.headers = {
    "content-type": "application/json",
    "X-Request-Id": "cli-actual-header-value-9c2e44",
    Authorization: "cli-actual-auth-value-9c2e44",
    "X-Unconfigured-Cli": "cli-fail-unconfigured-9c2e44",
  };
  transport.rawHeaders = [
    "Content-Type", "application/json",
    "X-Request-Id", "cli-actual-header-value-9c2e44",
    "Authorization", "cli-actual-auth-value-9c2e44",
    "X-Unconfigured-Cli", "cli-fail-unconfigured-9c2e44",
  ];
} else if (scenario === "header-sensitive-pass") {
  transport.headers = {
    "content-type": "application/json",
    "x-api-key": "cli-expected-key-4b11c0",
  };
} else if (scenario === "header-set-cookie") {
  transport.headers = {
    "content-type": "application/json",
    "set-cookie": ["cli-cookie-one-4b11c0", "cli-cookie-two-4b11c0"],
  };
  transport.rawHeaders = [
    "content-type", "application/json",
    "Set-Cookie", "cli-cookie-one-4b11c0",
    "Set-Cookie", "cli-cookie-two-4b11c0",
  ];
} else if (scenario === "header-multi-fail") {
  transport.headers = {
    "content-type": "application/json",
    "x-dup": "cli-actual-one-1d88aa, cli-actual-two-1d88aa",
    "x-other": "cli-other-secret-1d88aa",
  };
  transport.rawHeaders = [
    "content-type", "application/json",
    "X-Dup", "cli-actual-one-1d88aa",
    "X-Dup", "cli-actual-two-1d88aa",
    "X-Other", "cli-other-secret-1d88aa",
  ];
}
