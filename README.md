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

The implementation was tested with Node.js 24.11.1. Node.js 18 compatibility has not yet been independently verified.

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
| FAIL | The HTTP response, JSON content, or schema validation failed. |
| NOT_RUN | Execution could not safely proceed. |

**Important:** PASS confirms that one specific API response matches one specific schema. It does not certify the entire API.

## Security & Privacy

The Skill applies the following restrictions:

- HTTPS only.
- TLS certificate and hostname verification enabled.
- Localhost and loopback addresses blocked.
- Private IP addresses blocked.
- Cloud metadata endpoints blocked.
- HTTP redirects are not followed.
- Request timeout: 10 seconds.
- Maximum response body: 1 MiB.
- External schema fetching is not supported.
- No authentication credentials are required or supported.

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

## Project Structure

```text
api-response-contract-verifier/
├── SKILL.md
├── README.md
└── scripts/
    └── verify-contract.mjs
```

## Agensi Status

**Product:** API Response Contract Verifier

**Version:** 1.0.0

**Publication status:** Live — Published

**Review status:** Passed Agensi review

**Marketplace:** [https://www.agensi.io/skills/api-response-contract-verifier](https://www.agensi.io/skills/api-response-contract-verifier)

## License

No license has been assigned yet.
