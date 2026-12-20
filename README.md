# API Response Contract Verifier

**Validate live API responses against your local JSON Schema contracts.**

**Marketplace:** [API Response Contract Verifier on Agensi](https://www.agensi.io/skills/api-response-contract-verifier)

API Response Contract Verifier is an Agensi Skill that helps developers verify whether a public API endpoint returns JSON data matching an expected structure defined in a local JSON Schema draft-07 file.

It performs one HTTPS GET request, validates the actual response using AJV 8.20.0, and reports a clear result.

## Features

- Validates live API responses against local JSON Schema draft-07 contracts.
- Performs HTTPS GET requests to public API endpoints.
- Checks HTTP status and JSON content type.
- Parses and validates JSON responses using AJV 8.20.0.
- Supports local schema references, including `$ref` and `$defs`.
- Reports validation results as `PASS`, `FAIL`, or `NOT_RUN`.
- Keeps schema files local.
- Enforces runtime network and response-size restrictions.

## How It Works

1. Provide a public HTTPS API endpoint.
2. Provide a local JSON Schema draft-07 file.
3. The agent checks the local Node.js environment and AJV dependency.
4. The Skill performs one HTTPS GET request.
5. The response is checked for HTTP 200, `application/json`, valid JSON, and schema compliance.
6. The Skill returns a structured validation result.

## Requirements

- Node.js 18 or newer.
- AJV 8.20.0 installed locally in the buyer's project.
- A local JSON Schema draft-07 file.
- An AI agent capable of terminal execution, local file access, and network access.

**Install AJV in your project:**

```bash
npm install ajv@8.20.0
```

The Skill does not install dependencies automatically.

### Node.js compatibility evidence

The source currently rejects Node.js older than 18. That declared minimum is not the same as verified support. The Product Owner has not yet decided the final Node.js support policy.

Recorded automated-suite evidence:

- Node.js 18.20.8: `npm ci` passed; `npm test` stopped before any test ran because `--experimental-test-module-mocks` is unsupported. Node.js 18 production CLI behavior was not separately tested. This result does not prove that the production CLI is broken on Node.js 18, and it does not prove full Node.js 18 support.
- Node.js 20.20.2: 115 tests passed.
- Node.js 22.24.0: 115 tests passed.
- Node.js 24.11.1: 115 tests passed.
- Node.js 24.24.0: 115 tests passed.

The automated suite uses mocked DNS and HTTPS transport. Passing that suite does not prove real DNS pinning, DNS rebinding resistance, or a real TLS handshake.

## Example Request

```text
Check if the data from
https://api.spacexdata.com/v4/launches/latest
matches my launch-schema.json file.
```

The endpoint and schema above are illustrative inputs. The result depends on the actual API response and the supplied local schema.

## Result Types

| Status | Meaning |
|---|---|
| PASS | The response satisfies the specified API contract. |
| FAIL | A request was attempted, and the response did not meet the contract, or the request failed because of a timeout, TLS error, redirect refusal, size limit, or connection error. |
| NOT_RUN | Execution could not safely proceed. |

**Important:** PASS confirms that one specific API response matches one specific schema. It does not certify the entire API.

## Security & Privacy

The Skill applies the following restrictions:

- HTTPS only.
- TLS certificate and hostname verification enabled.
- DNS lookup is performed once, then the HTTPS connection uses only the pre-checked addresses.
- Localhost and loopback addresses blocked.
- Private IP addresses blocked.
- Cloud metadata endpoints blocked.
- HTTP redirects are not followed.
- Request timeout: 10 seconds.
- Maximum response body: 1 MiB.
- External schema fetching is not supported.
- No authentication credentials are required or supported.
- Reports redact URL credentials and selected sensitive query or fragment parameter values.

Known redaction limitations:

- Only the configured sensitive key names are redacted.
- A fragment that is not a `key=value` pair is left unchanged.
- Response bodies and field values are not printed, but redaction is not a general secret scanner.

The JSON Schema remains on the buyer's local machine and is not uploaded to an external service by the Skill.

## Limitations — v1.0

The current version supports one public HTTPS GET request per run.

The following features are not supported:

- OpenAPI specifications.
- Zod schemas.
- POST, PUT, PATCH, or DELETE requests.
- API authentication.
- External schema references fetched over the network.
- Code generation.
- Automatic code fixes.
- Continuous API monitoring.
- Multi-step API testing.

HTTP 300 is not classified as `REDIRECT_BLOCKED`. Current behavior treats a 300 response as `FAIL` / `HTTP_STATUS` and does not follow `Location`. Whether that classification should change is an open Product Owner decision.

## V1.1 repository status

V1.1 work in this repository added a mocked regression suite, security-control tests, query-parameter redaction hardening, and URL-fragment redaction. Runtime request behavior remains one public HTTPS GET against a local draft-07 schema.

The current test command is `npm test`. On Node.js 24.11.1, that command currently reports 115 passing tests. DNS pinning and TLS tests in this suite use mocked transport.

Real DNS pinning, DNS rebinding, and real TLS handshake verification remain deferred technical debt. No user-controlled public test domain or public HTTPS fixture environment is currently available. Mocked tests do not complete that verification.

## Project Structure

```text
api-response-contract-verifier/
├── SKILL.md
├── README.md
├── package.json
├── package-lock.json
├── scripts/
│   └── verify-contract.mjs
└── tests/
```

## Agensi Status

**Product:** API Response Contract Verifier

**Version:** 1.0.0

**Publication status:** Live — Published

**Review status:** Passed Agensi review

**Marketplace:** [https://www.agensi.io/skills/api-response-contract-verifier](https://www.agensi.io/skills/api-response-contract-verifier)

## License

No license has been assigned yet.
