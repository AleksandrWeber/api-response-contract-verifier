---
name: api-response-contract-verifier
description: Performs one public HTTPS GET and checks the response against a local draft-07 JSON Schema with AJV 8.20.0. Reports PASS, FAIL, or NOT_RUN.
---

# API Response Contract Verifier

## Purpose

This Skill checks one response from one public HTTPS endpoint against one local JSON Schema file.

PASS means that this specific HTTPS GET response matched this specific local contract. PASS does not mean that the whole API is correct, complete, or secure.

The Skill does not upload the schema to an external service. It reads the schema from the buyer's machine and makes one GET request to the HTTPS URL the user selected.

The Agensi listing is published and passed Agensi review. Hosts may still enforce permissions differently; this Skill does not claim additional platform guarantees beyond that listing status.

## Requirements

- Node.js 18 or newer, installed by the buyer. The source currently rejects older versions. Automated-suite evidence and unverified production CLI behavior are recorded in `README.md`. Full Node.js 18 support is not claimed here.
- A project root that contains `package.json`.
- `ajv@8.20.0` installed in that project's own `node_modules`.
- A local JSON Schema file. Draft-07 is supported. A file that does not declare `$schema` is treated as draft-07 and the report includes a warning. Any other declared draft is rejected.
- An agent that can use Terminal/Shell, read a local file, and open a network connection.

The agent runs commands from the buyer's project root so that `process.cwd()` is that project.

## Dependency installation

Do not install packages automatically.

If AJV is missing, is not exactly version 8.20.0, or is found only outside this project's `node_modules`, stop before any HTTP request and tell the buyer to run:

```text
npm install ajv@8.20.0
```

Wait for the buyer to confirm the installation. `npm ls ajv` is not the acceptance check. That command can report an extraneous package even when the local module is present and usable, and it can also report AJV from a different project. Accept AJV only when the loaded module version is exactly `8.20.0` and its real path is inside this project's `node_modules/ajv`.

## Execution model

The agent may copy `scripts/verify-contract.mjs` to a temporary file and run that copy. The working directory must be the buyer's project root. The script does not read other files from the Skill package. The schema path is a separate local file supplied by the user.

```text
node /temporary/verify-contract.mjs "https://api.example.com/resource" "/absolute/path/contract.schema.json"
```

Arguments are the HTTPS URL and the schema file, in that order. There is no flag for loopback access, private networks, a custom CA, or disabling TLS verification.

Exit codes:

- `0` — PASS
- `1` — FAIL
- `2` — NOT_RUN

Dependency and schema problems stop the Skill before DNS resolution and before a connection. A blocked address is also NOT_RUN and does not open a connection. FAIL means a request was attempted and the response did not meet the contract.

## Permissions

- **Terminal / Shell.** Runs the Node.js script.
- **Read Files.** Reads the one local schema file the user provides.
- **Network Access.** Performs one HTTPS GET to the user-selected public URL.
- **File scope.** The schema file path. The schema stays on the buyer's machine.

Whether a host can enforce a runtime file path or an empty allowed-host list is not confirmed by a submission of this package.

## Security limitations

- HTTPS only. An `http:` URL is rejected before DNS and before any connection.
- GET only. The script does not send credentials or an `Authorization` header.
- Localhost, loopback, private, link-local, and cloud metadata addresses are blocked.
- Redirects are not followed.
- TLS certificate and hostname verification stay enabled.
- The timeout is 10 seconds and cannot be raised.
- The response body limit is 1 MiB, checked from `Content-Length` and from the bytes received.
- External schema references are not fetched.
- The report can show the final result, HTTP status, content type, a JSON Pointer, the AJV keyword, and a short message. It does not print the response body, field values, tokens, or sensitive query or fragment parameter values. A fragment that is not a `key=value` pair is not redacted.

## Scope exclusions

Version 1.0 does not support:

- OpenAPI
- Zod
- POST, PUT, PATCH, or DELETE
- Authentication
- Code generation
- Automatic fixes
- Monitoring
- Multi-step API testing

## Errors the agent should explain

- `NODE_UNSUPPORTED` — install Node.js 18 or newer.
- `AJV_MISSING`, `AJV_VERSION`, or `AJV_PATH` — ask the buyer to run `npm install ajv@8.20.0` in this project. Do not install it without confirmation.
- `HTTPS_REQUIRED` — ask for an `https://` URL.
- `SSRF_BLOCKED` — the address is not a public target. Do not suggest a bypass.
- `FILE_READ`, `INVALID_SCHEMA_JSON`, `UNSUPPORTED_DRAFT`, `EXTERNAL_REF`, or `AJV_COMPILE` — the schema was not used, and no request was made.
- `HTTP_STATUS`, `CONTENT_TYPE`, `INVALID_JSON`, or a schema mismatch — the request finished and this response failed the contract.
- `REDIRECT_BLOCKED`, `TIMEOUT`, `RESPONSE_TOO_LARGE`, or `TLS_FAILED` — the request did not produce an accepted response.
