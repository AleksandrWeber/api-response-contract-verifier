# API Response Contract Verifier — Project Development Plan

**Document status:** Sprint 0 planning draft. Not an approved implementation specification.<br>
**Product Owner approval required before Sprint 1.**<br>
**Repository:** `https://github.com/AleksandrWeber/api-response-contract-verifier`<br>
**Workspace inspected:** `/private/tmp/agensi-api-response-contract-verifier-skill`<br>
**Branch inspected:** `main` at `94024d7`<br>
**Plan date:** 19 December 2026

This document records a verified V1.0 baseline, a proposed Agile working model, and a proposed backlog and roadmap. Implementation, Git operations, and Agensi listing changes remain under Product Owner authority.

## Current status after V1.1 work

The Sprint 0 sections below describe the repository as it existed on 19 December 2026 at `94024d7`. They are historical. The current `main` HEAD is `10cb278`.

Current verified repository facts:

- Production runtime remains `scripts/verify-contract.mjs`: one public HTTPS GET, local draft-07 schema, AJV 8.20.0, `PASS` / `FAIL` / `NOT_RUN`.
- The repository now includes `package.json`, `package-lock.json`, and a mocked automated suite. `npm test` currently reports 115 tests.
- Merged V1.1 work includes the regression suite, security-control tests, query-parameter redaction hardening, and URL-fragment redaction.
- DNS pinning and TLS tests in the current suite use mocked transport. Real DNS pinning, DNS rebinding, and real TLS handshake verification remain deferred technical debt.
- Node.js evidence must stay split: the source minimum is 18; the automated suite passed on Node 20.20.2, 22.24.0, 24.11.1, and 24.24.0; Node 18.20.8 `npm ci` passed and `npm test` stopped because `--experimental-test-module-mocks` is unsupported; Node 18 production CLI behavior was not separately tested.
- `README.md` records the listing as published and approved. `SKILL.md` has been aligned to that listing status.
- Open Product Owner decisions remain: Node.js support policy, HTTP 300 classification, license selection, package version/release policy, and scheduling of real DNS/TLS integration testing.

V1.1 Closeout is accepted. V2.0 and later releases are not authorized until separately approved.

---

## Historical Sprint 0 planning record

Sections 1 through 19 below are the original Sprint 0 planning record from 19 December 2026 at `94024d7`. They are preserved as a historical record. Statements in those sections about a clean working tree, absent tests, absent `package.json`, and proposed Sprint 1 describe that earlier inspection. They are not the current repository state. Current status is recorded in the addendum above.

## 1. Executive Summary

API Response Contract Verifier is a published Agensi Skill whose V1.0 implementation is a single Node.js ESM script. It performs one public HTTPS GET, validates the JSON body against one local JSON Schema draft-07 file with AJV 8.20.0, and reports `PASS`, `FAIL`, or `NOT_RUN`.

Sprint 0 inspected the actual repository. The working tree on `main` is clean and tracks `origin/main`. The repository contains only `README.md`, `SKILL.md`, and `scripts/verify-contract.mjs`. There are no automated tests, fixtures, CI configuration, `package.json`, Git tags, or additional planning documents.

The published V1.0 behavior should be preserved. The current code already contains meaningful security controls: HTTPS-only requests, TLS verification, SSRF address blocking, DNS pinning, redirect refusal, a 10-second timeout, a 1 MiB response limit, local-only schema loading, and report redaction. Those controls are implemented in one file and are not covered by regression tests in this repository.

The proposed next increment is **V1.1**, starting with reliability and test coverage, then security hardening and runtime compatibility. Later releases (V2.0 through V3.1) remain proposals until the Product Owner approves them.

Sprint 1 is proposed as a V1.1 reliability and test-coverage iteration. Sprint 1 must not start until the Product Owner reviews and approves this plan.

---

## 2. Verified V1.0 Baseline

### 2.1 Workspace and Git state

Verified on 19 December 2026, before this document was written:

| Check | Result |
|---|---|
| Workspace | `/private/tmp/agensi-api-response-contract-verifier-skill` |
| Git work tree | Recognized (`git rev-parse --is-inside-work-tree` = `true`) |
| Remote | `origin` → `https://github.com/AleksandrWeber/api-response-contract-verifier.git` |
| Branch | `main` |
| Tracking | Up to date with `origin/main` |
| Working tree | Clean |
| Tags | None |
| Other local branches | None |

Commit history:

1. `9077aaa` — Initial release: API Response Contract Verifier v1.0 (`SKILL.md`, `scripts/verify-contract.mjs`)
2. `edd6e53` — Add project README
3. `94024d7` — Update README with Agensi publication status

### 2.2 Repository contents

Tracked files:

- `README.md` (125 lines)
- `SKILL.md` (100 lines)
- `scripts/verify-contract.mjs` (636 lines)

Absent from the repository:

- Automated tests and fixtures
- `package.json` / lockfile
- CI/CD configuration
- License file
- Changelog
- Existing roadmap or backlog documents

`README.md` states that version 1.0.0 is live on Agensi and passed Agensi review. This Sprint 0 inspection did not re-open the marketplace listing and did not execute the verifier.

### 2.3 Documented product contract

From `README.md` and `SKILL.md`, V1.0 claims:

- One public HTTPS GET per run
- Local JSON Schema draft-07
- AJV exactly 8.20.0, loaded from the buyer project's own `node_modules`
- Node.js 18 or newer
- Results: `PASS`, `FAIL`, `NOT_RUN`
- Exit codes: `0` PASS, `1` FAIL, `2` NOT_RUN
- Schema files stay local
- No authentication, no non-GET methods, no OpenAPI, no external `$ref` fetching

`README.md` also states that the implementation was tested with Node.js 24.11.1 and that Node.js 18 compatibility has not yet been independently verified. The current workspace Node.js version is `v24.11.1`. Sprint 0 did not re-run that earlier testing.

### 2.4 Actual runtime behavior, from `scripts/verify-contract.mjs`

The implementation is one ESM module. It exports `verifyContract()` and `formatReport()`. Direct CLI execution requires exactly two arguments: HTTPS URL and schema file path.

Execution order in `verifyContract()`:

1. Bound timeout to at most 10,000 ms and response size to at most 1,048,576 bytes. Invalid or non-positive values fall back to those defaults. Callers can lower the limits; they cannot raise them through these parameters.
2. Reject Node.js older than 18 as `NOT_RUN` / `NODE_UNSUPPORTED`, with no network attempt.
3. Load AJV from the current working directory. Require `package.json`, `node_modules/ajv`, exact version `8.20.0`, and realpath containment inside the project. Failures are `NOT_RUN` (`AJV_MISSING`, `AJV_VERSION`, `AJV_PATH`) with no network attempt.
4. Read the schema file. Reject missing files, non-files, and files larger than 1 MiB as `FILE_READ`. Reject invalid JSON, non-object documents, unsupported `$schema` values, external `$ref` values, unresolved local references, and AJV compile failures. These stop before DNS and before any HTTP request.
5. If `$schema` is absent, treat the document as draft-07 and attach warning `DRAFT_NOT_DECLARED`.
6. Parse the URL. Reject credentials in the URL, non-HTTPS schemes, blocked hostnames, single-label hostnames, and blocked literal IPs. Resolve hostnames with `dns.promises.lookup({ all: true, verbatim: true })` under the same timeout. If any resolved address is blocked, return `SSRF_BLOCKED` and do not connect.
7. Perform one HTTPS GET with a custom `lookup` that returns only the previously resolved addresses, `rejectUnauthorized: true`, `Accept: application/json`, no credentials, and no redirect following.
8. Classify the outcome:
   - Pre-request safety or input failures → `NOT_RUN`, `networkAttempted: false`
   - Request attempted but no accepted response (`REDIRECT_BLOCKED`, `TIMEOUT`, `RESPONSE_TOO_LARGE`, `TLS_FAILED`, `REQUEST_FAILED`, `CONNECTION_FAILED`) → `FAIL`, `networkAttempted: true`
   - HTTP status other than 200, or media type other than `application/json` → `FAIL`
   - Body is not valid JSON → `FAIL`
   - AJV validation failure → `FAIL`
   - HTTP 200, `application/json`, valid JSON, schema match → `PASS`

CLI usage errors also exit `2`.

### 2.5 Schema handling actually implemented

- Schema path is read from the local filesystem.
- `$schema` must be exactly `http://json-schema.org/draft-07/schema#`, or omitted.
- External references are detected by walking the schema object for any `$ref` that does not start with `#`. Walk depth is capped at 40; repeated object identities are skipped.
- AJV is constructed with `{ strict: true, allErrors: true }`.
- The schema is cloned with `structuredClone()` before compile. If compile mutates the original object, the schema is rejected as `AJV_COMPILE`.
- Local `$ref` and `$defs` are left to AJV. Unresolved local references become `UNRESOLVED_REF`.
- The public contract object always reports `confirmed: false`.

### 2.6 Network and SSRF controls actually implemented

HTTPS and URL checks:

- `http:` → `HTTPS_REQUIRED`
- Other schemes, invalid URLs, empty hostnames, and URL userinfo → `INVALID_URL`
- Trailing dots on hostnames are stripped
- Bracketed IPv6 hostnames are unwrapped

Hostname blocks: `localhost`, `localhost.localdomain`, `*.localhost`, `metadata.google.internal`, `metadata.goog`. Hostnames without a dot are rejected as `INVALID_URL`.

Address blocking uses `net.BlockList` for:

- IPv4: `0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.0.0.0/24`, `192.0.2.0/24`, `192.168.0.0/16`, `198.18.0.0/15`, `198.51.100.0/24`, `203.0.113.0/24`, `224.0.0.0/4`, `240.0.0.0/4`
- IPv6: `::/128`, `::1/128`, `::/96`, `64:ff9b::/96`, `64:ff9b:1::/48`, `100::/64`, `2001::/32`, `2001:db8::/32`, `2002::/16`, `fc00::/7`, `fe80::/10`, `fec0::/10`, `ff00::/8`

Invalid IP strings are treated as blocked.

DNS pinning: after lookup, `https.request` uses a custom `lookup` that returns only the pre-checked addresses. TLS SNI `servername` is set when the hostname is not a literal IP.

Redirects: status codes 301, 302, 303, 307, and 308 cause `REDIRECT_BLOCKED`. The response is destroyed and the next URL is not requested. Status 300 is not in that set.

Timeout: a request timer and the socket `timeout` event both abort with `TIMEOUT`. DNS lookup is also bounded by the same timeout.

Response size: `Content-Length`, when present, must be 1–16 digits and must not exceed the limit. Received bytes are counted independently. Either breach yields `RESPONSE_TOO_LARGE`.

TLS: a fixed set of certificate and hostname error codes maps to `TLS_FAILED`. Other request errors map to `REQUEST_FAILED`.

### 2.7 Reporting and privacy behavior actually implemented

`formatReport()` prints URL (after redaction), method `GET`, HTTP status, content type, contract status, validation summary, AJV error locations, non-schema error codes, AJV version, whether a network attempt occurred, and the final result.

The report does not print the response body or field values.

`redactUrl()` strips URL username and password and replaces selected sensitive query keys with `REDACTED`. The key list includes `api_key`, `token`, `password`, `secret`, `authorization`, `jwt`, `session`, `cookie`, `client_secret`, and related names.

AJV errors included in the result are limited to `instancePath`, `keyword`, `message`, and optional `schemaPath`.

### 2.8 What V1.0 does not contain

Confirmed by repository inspection:

- No automated regression suite
- No recorded fixtures
- No support for POST, PUT, PATCH, or DELETE
- No custom request headers or request body
- No authentication
- No configurable expected status codes
- No response-header contract
- No JSON Schema drafts other than draft-07
- No OpenAPI
- No batch execution
- No machine-oriented report formats beyond the current text report and process exit code
- No security-finding module
- No AI module

### 2.9 Documentation inconsistencies observed

These are baseline facts, not approved changes:

- `README.md` says the Skill is published and passed Agensi review. `SKILL.md` still says: “Agensi has not approved this Skill or its permissions.”
- `README.md` lists current limitations. `SKILL.md` lists a similar but not identical exclusion set.
- `SKILL.md` tells the agent that `REDIRECT_BLOCKED`, `TIMEOUT`, `RESPONSE_TOO_LARGE`, and `TLS_FAILED` mean the request did not produce an accepted response. The code classifies those outcomes as `FAIL` after a network attempt. That classification is current V1.0 behavior and should be treated as the compatibility baseline unless the Product Owner later approves a change.
- No license is assigned.

---

## 3. Current Architecture Assessment

### 3.1 Current shape

V1.0 is a compact single-module design. Logical responsibilities already exist as functions inside `scripts/verify-contract.mjs`:

| Logical area | Current implementation |
|---|---|
| Skill / CLI interface | `SKILL.md` instructions plus `main()`, argument check, exit codes, `formatReport()` |
| API Request Engine | `evaluateTarget()`, `safeGet()`, `createPinnedLookup()` |
| Response Handler | Status, content-type, body accumulation, JSON parse |
| Execution Policies | HTTPS-only, timeout, size limits, redirect refusal, Node/AJV gates |
| Contract Engine | `prepareSchema()`, draft check, external-`$ref` scan |
| JSON Schema support | Draft-07 only, local references via AJV |
| Validation Engine | AJV compile and validate, `safeAjvError()` |
| Security controls | Block lists, DNS pinning, TLS verification, URL redaction |
| Reporting | Text report only |
| OpenAPI, Security Module, AI Module, CI/CD | Not present |

This is a working V1.0 architecture. The inspected code does not justify a complete rewrite.

### 3.2 Strengths

- Clear fail-closed gates before network access
- Security checks live next to the request path
- AJV loading is strict about version and project-local path
- The public result object already separates contract, HTTP, validation, and error fields
- CLI exit codes already provide a machine-readable outcome
- The module exports `verifyContract()` and `formatReport()`, which can support tests without changing CLI behavior

### 3.3 Constraints

- Almost every helper is private to one file, so unit tests currently need either CLI/process tests, exported-function tests, or a later modular split
- There is no `package.json` in the Skill repository, so a test harness will need an explicit Product Owner decision about how tests are installed and run
- Buyer runtime still depends on the buyer project containing `package.json` and `ajv@8.20.0`
- Security behavior is real, but untested in this repository
- Future features such as authentication, OpenAPI, and reporting will become hard to review if they are added only by growing the same file without boundaries

### 3.4 Recommended evolution

Preserve the V1.0 CLI contract and result semantics. Extract modules only when a story needs a testable boundary. Keep security and later AI features as optional modules. Do not introduce a framework rewrite for V1.1.

---

## 4. Technical Debt and Risks

| ID | Item | Evidence | Impact | Proposed handling |
|---|---|---|---|---|
| RISK-01 | No automated tests in the repository | File listing and `git ls-files` | Regressions in PASS/FAIL/NOT_RUN or SSRF controls can ship unnoticed | V1.1 first priority |
| RISK-02 | Node.js 18 support is claimed but unverified | `README.md` | Buyers on Node 18 may hit runtime failures | EPIC-03, after or beside the first tests |
| RISK-03 | Security controls lack regression tests | Controls exist only in source | A later change could weaken SSRF, TLS, or size limits | Characterize current behavior in Sprint 1; harden in a later V1.1 sprint |
| RISK-04 | IPv4-mapped IPv6 and unusual address forms are not named in the source | No explicit `::ffff:0:0/96` handling in the inspected block list | Possible SSRF gap; not proven by Sprint 0 testing | Security review item for EPIC-02; do not claim a vulnerability without a test |
| RISK-05 | External-`$ref` walk stops at depth 40 | `hasExternalRef()` | Deeply nested schemas may need review | Add tests; decide whether the cap is acceptable |
| RISK-06 | Redirect status 300 is not treated as a redirect | `REDIRECT_STATUSES` | Behavior may surprise users; current behavior is still the baseline | Document in tests; change only with Product Owner approval |
| RISK-07 | `SKILL.md` publication wording disagrees with `README.md` | Direct comparison | Buyer or reviewer confusion | Documentation story; Product Owner decides timing |
| RISK-08 | No license | `README.md` | Reuse and contribution terms are undefined | Product Owner decision |
| RISK-09 | Single-file growth | 636-line module | Review and test cost will rise in V2.0 | Incremental modularization under EPIC-09 |
| RISK-10 | Live public APIs are unstable test oracles | README example uses a public SpaceX endpoint | Flaky acceptance checks | Prefer local fixtures for automated tests |
| RISK-11 | Published Agensi V1.0 package can drift from `main` | Marketplace is separate from this Git history | Repository work could accidentally be treated as a marketplace update | Release process in section 17 |
| RISK-12 | DNS uses the OS resolver | `dns.promises.lookup` | Split-horizon or rebinding depends on pinning remaining correct | Keep pinning; add tests |
| RISK-13 | Programmatic `timeoutMs` / `maxBytes` exist, CLI does not expose them | `verifyContract()` vs `main()` | Tests or future CLI flags could accidentally widen limits | Preserve the hard caps |

Sprint 0 did not execute network calls, the verifier, or a security test. The risks above are inspection findings and planning risks.

---

## 5. Agile Working Agreement

### 5.1 Method

Use lightweight Scrum with Feature Branch Workflow. Iterations are normally 1–2 weeks. Dates in this plan are sequencing aids, not guaranteed delivery commitments.

Rolling-wave planning:

- Current sprint: detailed, Ready stories only
- Next sprint: preliminary
- Later releases: high-level, refined as earlier work lands

### 5.2 Roles

| Role | Owner | Authority |
|---|---|---|
| Product Owner | User | Vision, priorities, backlog approval, Sprint Goal and scope, acceptance criteria, accept or reject work, authorize Git operations and releases |
| Planning, analysis, and architecture partner | ChatGPT | Analysis, backlog drafting, architecture options, review support |
| Implementation agent | Cursor | Implement approved Ready stories, write tests, report honestly |

Cursor must not approve its own work. A completed implementation remains unaccepted until the Product Owner accepts it.

### 5.3 Workflow

1. **Product Backlog creation and refinement.** Capture Epics, Features, Stories, Tasks, and Bugs. Add acceptance criteria, dependencies, and security notes.
2. **Sprint Planning.** Product Owner approves the Sprint Goal and the Ready subset of candidate stories.
3. **Sprint execution.** Cursor implements only approved scope, on a feature branch, without unrelated changes.
4. **Testing and review.** Automated tests for the story, regression of existing tests, diff review, and security consideration.
5. **Sprint Review.** Product Owner inspects the increment against acceptance criteria and accepts or rejects each story.
6. **Sprint Retrospective.** Record process improvements for the next iteration.
7. **Backlog refinement.** Prepare the next sprint; keep later releases high-level.

### 5.4 Working rules

- `main` stays stable and accepted.
- No story enters a sprint unless it meets Definition of Ready and the Product Owner approves it.
- No story is Done without Definition of Done and Product Owner acceptance.
- Published Agensi V1.0 behavior is the compatibility baseline.
- Cursor does not commit, push, merge, rebase, tag, release, or change the Agensi listing unless the Product Owner explicitly authorizes that action.

---

## 6. Product Backlog and Epics

Priority scale: **P0** critical, **P1** high, **P2** medium, **P3** later.<br>
Complexity scale: **XS**, **S**, **M**, **L**, **XL**. These are relative sizes, not duration guarantees.

This backlog is an initial proposal. The Product Owner has not yet approved it.

### EPIC-01 — V1.1 Reliability and Test Coverage

**Goal:** Make current V1.0 behavior observable and repeatable through automated tests.<br>
**Target release:** V1.1<br>
**Priority:** P0

#### FEAT-01.1 Test harness and fixtures

| Field | Value |
|---|---|
| ID | US-01.1.1 |
| Title | Add a repository test harness that does not change V1.0 runtime behavior |
| Description | Introduce a documented way to run automated tests for the verifier, including local fixtures. |
| Value | Future changes can be checked against the published baseline. |
| Priority | P0 |
| Dependencies | Product Owner decision on test runner and whether the Skill repo may contain `package.json` |
| Acceptance Criteria | A documented test command exists; running it does not modify `scripts/verify-contract.mjs` behavior; V1.0 CLI arguments and exit codes remain unchanged. |
| Security | Test fixtures must not require disabling TLS verification or SSRF checks in production code. |
| Complexity | M |
| Target release | V1.1 |

| Field | Value |
|---|---|
| ID | US-01.1.2 |
| Title | Record golden V1.0 result cases |
| Description | Capture representative PASS, FAIL, and NOT_RUN cases as fixtures and expected result fields. |
| Value | Compatibility can be checked without relying on a live third-party API. |
| Priority | P0 |
| Dependencies | US-01.1.1 |
| Acceptance Criteria | Fixtures cover at least one PASS, one schema FAIL, one HTTP FAIL, and one pre-request NOT_RUN; expected status, error codes, and `networkAttempted` are recorded. |
| Security | Fixtures contain no real secrets. |
| Complexity | M |
| Target release | V1.1 |

#### FEAT-01.2 Result-classification tests

| Field | Value |
|---|---|
| ID | US-01.2.1 |
| Title | Test PASS, FAIL, and NOT_RUN classification |
| Description | Automate the current mapping from inputs and responses to final status and exit code. |
| Value | Buyers and later features can trust the three result types. |
| Priority | P0 |
| Dependencies | US-01.1.1 |
| Acceptance Criteria | Tests prove: valid matching response → PASS/0; contract or accepted-request failure → FAIL/1; Node, AJV, schema, URL, or SSRF refusal before connect → NOT_RUN/2. |
| Security | Tests assert that NOT_RUN cases for blocked targets do not require a successful public request. |
| Complexity | M |
| Target release | V1.1 |

| Field | Value |
|---|---|
| ID | US-01.2.2 |
| Title | Test malformed and unexpected responses |
| Description | Cover non-JSON bodies, non-`application/json` content types, non-200 statuses, empty bodies, and truncated responses. |
| Value | Common API failures produce stable FAIL results. |
| Priority | P0 |
| Dependencies | US-01.1.1 |
| Acceptance Criteria | Each listed case yields FAIL with the current error code; response bodies are not printed. |
| Security | Reports remain free of response payloads. |
| Complexity | M |
| Target release | V1.1 |

#### FEAT-01.3 Boundary and failure tests

| Field | Value |
|---|---|
| ID | US-01.3.1 |
| Title | Test timeout boundaries |
| Description | Cover DNS timeout and request timeout at the current 10-second policy, including the rule that callers cannot raise the limit. |
| Value | Hung endpoints fail closed in a known way. |
| Priority | P0 |
| Dependencies | US-01.1.1 |
| Acceptance Criteria | A timed-out request is classified according to current V1.0 behavior; a requested timeout above 10 seconds is capped. |
| Security | Timeout remains fail-closed. |
| Complexity | M |
| Target release | V1.1 |

| Field | Value |
|---|---|
| ID | US-01.3.2 |
| Title | Test response-size boundaries |
| Description | Cover bodies at the limit, bodies over the limit, oversized `Content-Length`, and invalid `Content-Length`. |
| Value | Large responses cannot exhaust memory beyond the documented cap. |
| Priority | P0 |
| Dependencies | US-01.1.1 |
| Acceptance Criteria | 1 MiB remains the hard maximum; oversize responses follow current V1.0 classification; schema files over 1 MiB remain `FILE_READ` / NOT_RUN. |
| Security | Size checks remain enabled in tests of production code. |
| Complexity | M |
| Target release | V1.1 |

| Field | Value |
|---|---|
| ID | US-01.3.3 |
| Title | Test network and TLS failure paths |
| Description | Cover connection failure, TLS verification failure, DNS failure, and redirect refusal. |
| Value | Transport failures stay distinguishable and fail closed. |
| Priority | P1 |
| Dependencies | US-01.1.1 |
| Acceptance Criteria | Each path produces the current error code and status; redirects are not followed. |
| Security | Tests must not add a production flag that disables TLS verification. |
| Complexity | L |
| Target release | V1.1 |

#### FEAT-01.4 Schema and dependency gates

| Field | Value |
|---|---|
| ID | US-01.4.1 |
| Title | Test schema acceptance and rejection |
| Description | Cover draft-07, omitted `$schema`, unsupported drafts, invalid JSON, non-object schemas, local `$ref`/`$defs`, unresolved refs, and external refs. |
| Value | Contract loading stays local and fail-closed. |
| Priority | P0 |
| Dependencies | US-01.1.1 |
| Acceptance Criteria | External `$ref` remains rejected before any request; local references that AJV can resolve continue to work. |
| Security | No test introduces network schema fetching. |
| Complexity | M |
| Target release | V1.1 |

| Field | Value |
|---|---|
| ID | US-01.4.2 |
| Title | Test AJV and Node preflight gates |
| Description | Cover missing `package.json`, missing AJV, wrong AJV version, AJV outside the project, and unsupported Node major version. |
| Value | The Skill fails before network access when the runtime is unsafe or incomplete. |
| Priority | P1 |
| Dependencies | US-01.1.1 |
| Acceptance Criteria | Each gate returns NOT_RUN with the current code and `networkAttempted: false`. |
| Security | A globally installed AJV copy remains insufficient. |
| Complexity | M |
| Target release | V1.1 |

### EPIC-02 — V1.1 Security Hardening

**Goal:** Review and, where the Product Owner approves, strengthen existing controls without widening the attack surface.<br>
**Target release:** V1.1<br>
**Priority:** P0 after baseline tests exist<br>
**Dependency:** EPIC-01 characterization tests

| Field | Value |
|---|---|
| ID | US-02.1.1 |
| Title | Write a V1.0 security-control inventory and regression tests |
| Description | Turn the inspected HTTPS, SSRF, pinning, TLS, redirect, timeout, size, and redaction controls into named regression tests. |
| Value | Later features cannot silently weaken V1.0 protections. |
| Priority | P0 |
| Dependencies | US-01.1.1 |
| Acceptance Criteria | Each listed control has at least one automated regression test that fails if the control is removed. |
| Security | This story is itself a security story. |
| Complexity | L |
| Target release | V1.1 |

| Field | Value |
|---|---|
| ID | US-02.1.2 |
| Title | Review address-blocking gaps |
| Description | Evaluate IPv4-mapped IPv6, unusual literals, DNS results with mixed public and blocked addresses, and hostname edge cases. |
| Value | SSRF protection matches the documented public-target policy. |
| Priority | P0 |
| Dependencies | US-02.1.1 |
| Acceptance Criteria | Findings are recorded; any code change is separately approved; blocked targets remain NOT_RUN with no bypass flag. |
| Security | No private-network allow switch is added. |
| Complexity | L |
| Target release | V1.1 |

| Field | Value |
|---|---|
| ID | US-02.1.3 |
| Title | Review DNS pinning and TLS verification |
| Description | Confirm that the HTTPS client connects only to pre-checked addresses and that certificate and hostname verification stay enabled. |
| Value | DNS rebinding and TLS downgrade remain blocked. |
| Priority | P0 |
| Dependencies | US-02.1.1 |
| Acceptance Criteria | Tests show pinning and `rejectUnauthorized` remain in force; SNI behavior for hostnames is covered. |
| Security | Custom CA and TLS-disable options stay out of V1.1 unless separately approved. |
| Complexity | M |
| Target release | V1.1 |

| Field | Value |
|---|---|
| ID | US-02.1.4 |
| Title | Review redirect and URL handling |
| Description | Confirm redirect refusal, credential rejection, query redaction, and scheme checks. Decide whether status 300 needs a compatibility-preserving clarification. |
| Value | Request targets stay explicit and reports stay free of secrets. |
| Priority | P1 |
| Dependencies | US-02.1.1 |
| Acceptance Criteria | Redirects in the current set remain blocked; any change to status 300 is a Product Owner decision. |
| Security | Automatic redirect following remains out of scope. |
| Complexity | S |
| Target release | V1.1 |

### EPIC-03 — V1.1 Runtime Compatibility

**Goal:** Establish supported Node.js versions from actual testing.<br>
**Target release:** V1.1<br>
**Priority:** P1

| Field | Value |
|---|---|
| ID | US-03.1.1 |
| Title | Test the verifier on Node.js 18 |
| Description | Run the approved test suite and a minimal CLI smoke path on Node.js 18. |
| Value | The documented minimum runtime becomes evidence-based. |
| Priority | P1 |
| Dependencies | US-01.2.1, Product Owner decision on the Node 18 test environment |
| Acceptance Criteria | Results are recorded; documentation is updated only after Product Owner acceptance; failures are treated as defects or as a support-policy change, not ignored. |
| Security | Compatibility testing must keep TLS and SSRF controls enabled. |
| Complexity | M |
| Target release | V1.1 |

| Field | Value |
|---|---|
| ID | US-03.1.2 |
| Title | Test current Node.js LTS and the already documented Node.js 24 line |
| Description | Repeat the suite on the Node versions the Product Owner wants to support. |
| Value | Buyers know which runtimes are actually verified. |
| Priority | P1 |
| Dependencies | US-03.1.1 |
| Acceptance Criteria | Supported versions are listed from test evidence; untested versions are not described as verified. |
| Security | Same controls as production. |
| Complexity | S |
| Target release | V1.1 |

| Field | Value |
|---|---|
| ID | US-03.1.3 |
| Title | Align runtime documentation with test evidence |
| Description | Update README/SKILL runtime statements after compatibility testing. |
| Value | Published claims match reality. |
| Priority | P2 |
| Dependencies | US-03.1.1, US-03.1.2, Product Owner approval to edit docs |
| Acceptance Criteria | Documentation states tested versions and does not claim unverified support. |
| Security | Documentation continues to forbid TLS or SSRF bypasses. |
| Complexity | XS |
| Target release | V1.1 |

### EPIC-04 — V2.0 API Testing Core

**Goal:** Extend beyond one unauthenticated HTTPS GET while preserving V1.0 as the default simple path.<br>
**Target release:** V2.0<br>
**Priority:** P1 after V1.1<br>
**Dependency:** V1.1 tests and security baseline

| ID | Title | Priority | Complexity | Notes |
|---|---|---|---|---|
| US-04.1.1 | Support GET, POST, PUT, PATCH, and DELETE | P1 | L | Default remains GET. Destructive methods need explicit user intent. |
| US-04.1.2 | Support query parameters as structured input | P1 | S | Existing URL query strings remain valid. |
| US-04.1.3 | Support custom request headers | P1 | M | Hop-by-hop and dangerous headers need a deny policy. |
| US-04.1.4 | Support JSON request bodies | P1 | M | Size limits apply to requests as well as responses. |
| US-04.1.5 | Allow configurable expected HTTP status codes | P1 | S | V1.0 default remains 200. |
| US-04.1.6 | Validate selected response headers | P2 | M | Optional; absence of this check must not change V1.0 PASS rules. |
| US-04.2.1 | Support Bearer Token, API Key, and Basic Auth | P1 | L | Secrets come from the environment or an approved secret source. |
| US-04.2.2 | Mask secrets in reports, logs, and errors | P0 | M | Required before any auth story is Done. |
| US-04.3.1 | Support JSON Schema draft-07, 2019-09, and 2020-12 | P1 | L | Draft-07 remains the V1.0 default. |
| US-04.3.2 | Provide an extension point for custom validation rules | P2 | L | Custom rules cannot disable core security policy. |

Security considerations for the epic: authenticated requests increase secret-handling risk; non-GET methods can change server state; custom headers can reintroduce SSRF or credential leakage if redirects or logging are mishandled.

### EPIC-05 — V2.1 OpenAPI and Batch Testing

**Goal:** Drive contract checks from local OpenAPI documents and run multiple endpoints in one job.<br>
**Target release:** V2.1<br>
**Priority:** P2<br>
**Dependency:** EPIC-04 request core

| ID | Title | Priority | Complexity | Notes |
|---|---|---|---|---|
| US-05.1.1 | Load local OpenAPI 3.0 and 3.1 documents | P2 | L | Local files only. |
| US-05.1.2 | Discover endpoints and methods | P2 | M | Discovery does not execute requests by itself. |
| US-05.1.3 | Extract response schemas and status codes | P2 | L | Extraction results are reviewable before execution. |
| US-05.1.4 | Resolve local OpenAPI `$ref` values | P2 | M | Local only. |
| US-05.2.1 | Run batch endpoint tests | P2 | L | Each request still obeys execution policy. |
| US-05.2.2 | Aggregate batch results | P2 | M | One endpoint failure must not hide others. |

**Deferred:** external `$ref` fetching, until SSRF and untrusted-resource risks have a separate approved design.

### EPIC-06 — V2.2 Reporting and CI/CD

**Goal:** Make results usable in pipelines and comparable over time.<br>
**Target release:** V2.2<br>
**Priority:** P2<br>
**Dependency:** Stable result model from V1.1 and, for multi-request reports, EPIC-05

| ID | Title | Priority | Complexity |
|---|---|---|---|
| US-06.1.1 | Emit JSON reports | P2 | M |
| US-06.1.2 | Emit Markdown reports | P2 | S |
| US-06.1.3 | Emit HTML reports | P3 | M |
| US-06.2.1 | Document GitHub Actions integration | P2 | M |
| US-06.2.2 | Document GitLab CI integration | P3 | M |
| US-06.2.3 | Preserve and document machine-readable exit codes | P1 | S |
| US-06.3.1 | Compare two contracts | P2 | L |
| US-06.3.2 | Detect breaking contract changes | P2 | L |
| US-06.3.3 | Compare historical results | P3 | L |

V1.0 already exits `0`/`1`/`2`. V2.2 should keep that mapping for the single-request path unless the Product Owner approves a versioned change.

### EPIC-07 — V3.0 API Security Testing

**Goal:** Add passive security findings as a separate result, not as a replacement for contract PASS/FAIL/NOT_RUN.<br>
**Target release:** V3.0<br>
**Priority:** P3<br>
**Dependency:** Stable response handling; security module boundary from EPIC-09

| ID | Title | Priority | Complexity |
|---|---|---|---|
| US-07.1.1 | Detect sensitive data exposure in responses | P3 | L |
| US-07.1.2 | Detect accidental secret disclosure | P3 | M |
| US-07.1.3 | Check security headers | P3 | M |
| US-07.1.4 | Check CORS configuration passively | P3 | M |
| US-07.1.5 | Flag excessive data exposure against the contract | P3 | L |
| US-07.1.6 | Classify finding severity | P3 | S |

Security testing results must remain separate from the core contract validation result. Active penetration testing is out of scope until a separate security design is approved.

### EPIC-08 — V3.1 AI-Assisted API Testing

**Goal:** Help the user understand contracts and failures.<br>
**Target release:** V3.1<br>
**Priority:** P3<br>
**Dependency:** Stable reports; optional AI module boundary

| ID | Title | Priority | Complexity |
|---|---|---|---|
| US-08.1.1 | Analyze local contracts and OpenAPI documents | P3 | L |
| US-08.1.2 | Propose test plans and test cases | P3 | L |
| US-08.1.3 | Explain validation failures | P3 | M |
| US-08.1.4 | Analyze aggregated results | P3 | M |
| US-08.1.5 | Recommend contract improvements | P3 | M |

AI must not autonomously execute destructive requests, expose secrets, or modify contracts without explicit authorization.

### EPIC-09 — Architecture and Developer Experience

**Goal:** Keep the design modular and testable without unnecessary abstractions.<br>
**Target release:** Continuous, starting in V1.1 only as needed<br>
**Priority:** P1 for testability, P2 for later modular splits

| ID | Title | Priority | Complexity | Notes |
|---|---|---|---|---|
| US-09.1.1 | Keep V1.1 changes compatible with the current CLI | P0 | S | Applies to every V1.1 story. |
| US-09.1.2 | Extract modules only when tests or V2.0 features need a boundary | P1 | M | No rewrite. |
| US-09.1.3 | Define optional Security and AI module interfaces | P2 | M | Core contract validation must run without them. |
| US-09.1.4 | Correct documentation inconsistencies after Product Owner approval | P2 | S | Includes `SKILL.md` publication wording and license, if decided. |
| BUG-09.1 | `SKILL.md` still says Agensi has not approved the Skill | P2 | XS | Historical Sprint 0 finding. Current `SKILL.md` now states that the listing is published and passed Agensi review. |

### Prioritized V1.1 backlog

Proposed order, pending Product Owner approval:

1. US-01.1.1 Test harness and fixtures
2. US-01.1.2 Golden V1.0 result cases
3. US-01.2.1 PASS/FAIL/NOT_RUN classification tests
4. US-01.4.1 Schema acceptance and rejection tests
5. US-01.2.2 Malformed response tests
6. US-01.3.1 Timeout boundary tests
7. US-01.3.2 Response-size boundary tests
8. US-01.4.2 AJV and Node preflight tests
9. US-01.3.3 Network and TLS failure tests
10. US-02.1.1 Security-control inventory and regression tests
11. US-02.1.2 Address-blocking review
12. US-02.1.3 DNS pinning and TLS review
13. US-02.1.4 Redirect and URL review
14. US-03.1.1 Node.js 18 testing
15. US-03.1.2 Additional runtime testing
16. US-03.1.3 Runtime documentation alignment
17. US-09.1.4 / BUG-09.1 Documentation consistency, if approved

Items 1–9 are the reliability core. Items 10–13 are security hardening. Items 14–17 are compatibility and documentation. Sprint 1 should take only the Ready subset of items 1–9.

---

## 7. Proposed Release Roadmap

This sequence is a proposal. It is not an approved implementation specification.

### V1.0 — Current published baseline

| Field | Proposal |
|---|---|
| Goal | Preserve the published Skill. |
| Main features | One public HTTPS GET, local draft-07 schema, AJV 8.20.0, PASS/FAIL/NOT_RUN. |
| Dependencies | Node.js, buyer-project AJV, local schema file. |
| Risks | No in-repo tests; Node 18 unverified; documentation mismatch. |
| Acceptance criteria | Existing published behavior remains the compatibility reference. |
| Deferred scope | All V1.1+ features. |

### V1.1 — Reliability, security hardening, runtime compatibility

| Field | Proposal |
|---|---|
| Goal | Make V1.0 trustworthy to change. |
| Main features | Automated regression tests, edge-case coverage, security-control tests, Node compatibility evidence, documentation alignment. |
| Dependencies | Product Owner decisions on test harness, Node 18 environment, and whether V1.1 is behavior-preserving only. |
| Risks | Tests that need local HTTPS fixtures; pressure to “fix” V1.0 classifications while adding coverage; Node 18 gaps. |
| Acceptance criteria | Approved V1.1 stories meet Definition of Done; V1.0 CLI contract still holds; security controls remain enabled; supported Node versions are evidence-based. |
| Deferred scope | New HTTP methods, auth, OpenAPI, new report formats, security-finding module, AI. |

### V2.0 — API Testing Core

| Field | Proposal |
|---|---|
| Goal | Support real authenticated API checks beyond one public GET. |
| Main features | Additional methods, query parameters, headers, JSON bodies, expected statuses, response-header checks, auth, secret masking, newer JSON Schema drafts, custom rules. |
| Dependencies | V1.1 accepted; secret-handling design approved. |
| Risks | Secret leakage; accidental state-changing requests; compatibility break if GET defaults change. |
| Acceptance criteria | V1.0 GET path still works; secrets are masked; non-GET methods require explicit input; security policy still applies. |
| Deferred scope | OpenAPI import, batch, CI report packs, passive security findings, AI. |

### V2.1 — OpenAPI and Batch Testing

| Field | Proposal |
|---|---|
| Goal | Turn a local API description into a reviewable multi-endpoint run. |
| Main features | OpenAPI 3.0/3.1 load, discovery, schema/status extraction, local `$ref`, batch execution, aggregate results. |
| Dependencies | V2.0 request core. |
| Risks | Large specs; ambiguous response selection; pressure to fetch remote `$ref` values. |
| Acceptance criteria | Local OpenAPI can produce a reviewable plan and a batch result; remote `$ref` fetching remains disabled. |
| Deferred scope | External `$ref` fetching, monitoring, AI plan generation. |

### V2.2 — Reporting and CI/CD

| Field | Proposal |
|---|---|
| Goal | Make results usable in repositories and pipelines. |
| Main features | JSON/Markdown/HTML reports, GitHub Actions and GitLab CI guidance, exit codes, contract comparison, breaking-change detection, historical comparison. |
| Dependencies | Stable result model; batch results if CI runs more than one request. |
| Risks | Reports leaking payloads or secrets; CI examples that weaken TLS or SSRF policy. |
| Acceptance criteria | Machine-readable output is documented; secrets stay masked; V1.0 exit codes remain valid for the single-request path. |
| Deferred scope | Hosted monitoring service, automatic contract rewriting. |

### V3.0 — Separate API Security Testing module

| Field | Proposal |
|---|---|
| Goal | Add passive security findings beside, not inside, contract validation. |
| Main features | Sensitive data, secret disclosure, security headers, CORS, excessive data exposure, severity. |
| Dependencies | Response handler and optional Security Module boundary. |
| Risks | False positives; mixing security findings into PASS/FAIL; storing sensitive response snippets. |
| Acceptance criteria | Contract result and security findings are separate; module can be omitted; no active exploitation. |
| Deferred scope | Active penetration testing, exploit generation. |

### V3.1 — AI-Assisted API Testing

| Field | Proposal |
|---|---|
| Goal | Help users interpret contracts and results. |
| Main features | Contract analysis, proposed plans and cases, failure explanation, aggregate analysis, improvement recommendations. |
| Dependencies | Stable reports; optional AI module; explicit authorization rules. |
| Risks | Secret exposure to a model; unapproved contract edits; autonomous destructive calls. |
| Acceptance criteria | AI output is advisory unless the user authorizes a specific action; secrets are withheld; core verification still works with AI disabled. |
| Deferred scope | Autonomous production changes, unattended destructive testing. |

---

## 8. Target Architecture

The target architecture is an evolution of the current module, not a replacement of V1.0.

```text
Skill / CLI interface
        |
        v
Execution Policies -----> API Request Engine -----> Response Handler
        |                         |                        |
        |                         v                        v
        |                  Security controls         Contract Engine
        |                  (SSRF, TLS, limits)              |
        |                                                   v
        |                                         JSON Schema / OpenAPI
        |                                                   |
        |                                                   v
        |                                           Validation Engine
        |                                                   |
        +-----------------------> Reporting Engine <--------+
                                      |
                                      v
                               CI/CD integration

Optional, separately bounded:
  Security Module  -> findings only
  AI Module        -> advice only
```

### 8.1 Boundaries

| Area | Responsibility | Depends on | Must not do |
|---|---|---|---|
| Skill / CLI interface | Arguments, Skill instructions, exit codes, user-facing errors | Policies, Reporting | Bypass policy or install packages automatically |
| Execution Policies | HTTPS-only, timeouts, size caps, method/auth rules, fail-closed gates | None beyond config | Offer hidden override flags |
| API Request Engine | DNS check, pinning, TLS, one request, redirect refusal | Policies | Follow redirects or connect to blocked addresses |
| Response Handler | Status, headers, bounded body, parse | Request Engine | Print raw bodies by default |
| Contract Engine | Load local contracts, draft selection, local reference rules | Filesystem policy | Fetch remote schemas by default |
| JSON Schema and OpenAPI support | Draft and document parsing | Contract Engine | Execute requests during parse |
| Validation Engine | Schema and later custom rules | Contract + parsed body | Change network policy |
| Security Module | Optional passive findings | Response Handler | Alter contract PASS/FAIL |
| AI Module | Optional analysis and recommendations | Reports, local contracts | Send secrets, edit contracts, or fire requests without authorization |
| Reporting Engine | Text now; JSON/Markdown/HTML later | Result model | Include unmasked secrets |
| CI/CD integration | Documented invocation and exit codes | CLI + reports | Require disabled security controls |

### 8.2 Compatibility rule

The V1.0 command shape, default GET behavior, draft-07 support, AJV 8.20.0 requirement, and PASS/FAIL/NOT_RUN meanings remain available. New capabilities are additive and opt-in.

### 8.3 Modularization rule

V1.1 may keep the single script if tests can lock behavior. Extraction is justified when V2.0 adds methods, auth, or OpenAPI. Security and AI remain optional modules.

---

## 9. Feature Dependency Matrix

| Item | Depends on | Blocks |
|---|---|---|
| US-01.1.1 Test harness | PO decision on runner and repo package files | All later automated tests |
| US-01.2.x / US-01.3.x / US-01.4.x | US-01.1.1 | Safe V1.1 refactor or hardening |
| US-02.1.1 Security regression tests | US-01.1.1 | US-02.1.2–US-02.1.4 |
| US-02.1.2–US-02.1.4 Hardening changes | US-02.1.1 and PO approval of any behavior change | V2.0 network expansion |
| US-03.1.1 Node 18 tests | Test harness; Node 18 environment | Runtime documentation claims |
| EPIC-04 methods, headers, body, status | V1.1 request-policy tests | EPIC-05 batch execution |
| US-04.2.1 Authentication | US-04.2.2 masking design | Authenticated OpenAPI runs |
| US-04.3.1 Extra schema drafts | Contract Engine tests | OpenAPI schema extraction |
| EPIC-05 OpenAPI | EPIC-04; local `$ref` only | Richer V2.2 comparisons |
| External OpenAPI `$ref` fetch | Separate SSRF design; currently deferred | Nothing in the current roadmap |
| EPIC-06 reports and CI | Stable result model; masking if auth exists | Historical comparison |
| EPIC-07 Security Module | Response Handler; optional module boundary | Security sections in later reports |
| EPIC-08 AI Module | Reports; secret-handling rules | None of the core releases |
| EPIC-09 modular split | Evidence that the single file blocks testing or V2.0 | Cleaner V2+ work |

---

## 10. Security Architecture and Threat Considerations

### 10.1 Current trust model

The user chooses one HTTPS URL and one local schema. The Skill may read that schema, resolve the hostname, and make one GET. It must not become a general HTTP client, a private-network proxy, or a schema downloader.

### 10.2 Threats already addressed in V1.0 code

| Threat | Current control |
|---|---|
| Cleartext request | HTTPS required |
| TLS interception with invalid certs | `rejectUnauthorized: true` and TLS error mapping |
| SSRF to loopback, private, link-local, metadata, and reserved ranges | Hostname checks, IP block list, DNS result checks |
| DNS rebinding between check and connect | Custom pinned `lookup` |
| Redirect to an internal target | Redirect statuses refused |
| Oversized response | Content-Length and streamed byte cap |
| Oversized schema | 1 MiB schema file cap |
| Remote schema fetch | External `$ref` rejected |
| Credential echo | No auth support; URL userinfo rejected; query redaction |
| Accidental dependency confusion | AJV must be project-local and exactly 8.20.0 |

### 10.3 Threats that later releases introduce

| Release | Added threat | Required control |
|---|---|---|
| V2.0 | Secret leakage through auth | Environment-based secrets, masking, no secret CLI echo |
| V2.0 | State-changing requests | Explicit method selection; no autonomous destructive calls |
| V2.0 | Header injection | Header allow/deny policy |
| V2.1 | Untrusted OpenAPI documents | Local files, size limits, no remote `$ref` fetch |
| V2.1 | Batch amplification | Per-request policy still applies; bounded batch size |
| V2.2 | Report leakage | Same redaction rules in every format |
| V3.0 | Sensitive snippets in findings | Finding excerpts minimized and optional |
| V3.1 | Prompt or model leakage | AI module optional; secrets withheld; no autonomous execution |

### 10.4 Security rules for all future work

- Fail closed.
- Keep TLS verification on.
- Keep public-target restrictions on.
- Keep redirect following off unless a later design is approved.
- Keep remote `$ref` fetching off until a separate design is approved.
- Do not add a hidden bypass for localhost or private networks.
- Treat security findings as a separate result class.

Sprint 0 did not perform penetration testing.

---

## 11. Testing Strategy

### 11.1 Existing tests

There are no automated tests, fixtures, or CI jobs in this repository. Sprint 0 did not execute the verifier. `README.md` records an earlier Node.js 24.11.1 test claim; that claim was not re-run during Sprint 0.

### 11.2 Proposed progressive strategy

| Layer | Purpose | Proposed starting release |
|---|---|---|
| Unit tests | Pure policy, URL, redaction, schema, and result-mapping functions | V1.1 |
| Integration tests | `verifyContract()` with local HTTPS fixtures and controlled schemas | V1.1 |
| Network behavior tests | DNS failure, timeout, redirect refusal, TLS failure, size limits | V1.1 |
| Security regression tests | SSRF blocks, pinning, TLS verification, no external `$ref` fetch | V1.1 |
| Compatibility tests | Node.js 18 and other approved runtimes | V1.1 |
| End-to-end tests | CLI arguments, stdout report shape, exit codes | V1.1 |
| Release acceptance tests | Product Owner checklist against the approved Sprint Goal | Each release |

### 11.3 Test principles

- Prefer local fixtures over live public APIs.
- Never disable production security controls to make a test pass.
- Record the Node version used for any compatibility claim.
- Distinguish “test written” from “test executed.”
- A live example request may be used as a manual demonstration only after automated fixtures exist.
- Future auth tests must use fake secrets and assert masking.

### 11.4 Proposed V1.1 minimum suite

- CLI usage error → exit 2
- PASS path with local fixture
- Schema mismatch → FAIL
- HTTP 404 or wrong content type → FAIL
- Invalid JSON → FAIL
- `http:` URL → NOT_RUN
- Blocked IP or localhost → NOT_RUN
- External `$ref` → NOT_RUN, no request
- Missing AJV → NOT_RUN
- Redirect → current FAIL classification, no follow
- Oversize body → current FAIL classification
- Timeout → current FAIL classification
- Report contains no response body

---

## 12. Definition of Ready

A task is Ready only when all of the following are true:

- Clear objective
- Defined scope
- Explicit exclusions
- Acceptance criteria
- Identified dependencies
- Relevant security considerations
- Test expectations
- Product Owner approval

If any item is missing, the task stays in refinement.

---

## 13. Definition of Done

A task is Done only when all of the following are true:

- Implementation matches the approved scope
- Relevant automated tests pass
- Existing regression tests pass
- Security implications have been considered
- Documentation is updated where necessary
- No unrelated changes are included
- Diff has been reviewed
- Cursor provides an honest completion report
- Product Owner accepts the result

Written code is not Done by itself. Cursor cannot self-accept a story.

---

## 14. Git and Branching Workflow

### 14.1 Feature Branch Workflow

- `main` contains only stable, accepted work.
- Each feature or isolated task is developed on its own branch.
- Example branch names:
  - `feature/v1.1-test-suite`
  - `feature/v1.1-security-hardening`
  - `feature/v1.1-node-compatibility`
  - `feature/v2-http-methods`
  - `feature/v2-authentication`
- Dependent V1.1 work may use an integration branch such as `develop/v1.1` if the Product Owner wants combined testing before `main`.

### 14.2 Cursor restrictions

Unless the Product Owner explicitly authorizes an exception, Cursor must not:

- Commit
- Push
- Merge
- Rebase shared branches
- Delete branches
- Create tags
- Publish releases
- Modify the Agensi marketplace listing

The Product Owner performs Git operations.

### 14.3 Current repository practice

`main` currently has a linear three-commit history and no tags. The first feature branch should be created only after Sprint 1 is approved.

---

## 15. Sprint 0 Results

Sprint 0 was a planning and readiness iteration. No product feature was implemented.

Completed in Sprint 0:

- Verified workspace, remote, branch, and clean working tree
- Inspected `README.md`, `SKILL.md`, and `scripts/verify-contract.mjs`
- Confirmed that tests, fixtures, CI, license, and tags are absent
- Recorded the V1.0 technical baseline from source, not from README claims alone
- Drafted this plan, including backlog, roadmap, architecture, DoR, DoD, Git workflow, and proposed Sprint 1

Not done in Sprint 0:

- No verifier execution
- No Node 18 test
- No security test
- No file changes other than creating this document
- No Product Owner approval yet

Sprint 0 exit condition: Product Owner reviews this document and either approves a revised Sprint 1 scope or returns the plan for refinement.

---

## 16. Proposed Sprint 1

**Status:** Proposal only. Requires Product Owner approval.<br>
**Theme:** V1.1 reliability and test coverage<br>
**Suggested length:** one short iteration, normally 1–2 weeks. This is a planning window, not a guaranteed delivery date.

### 16.1 Proposed Sprint Goal

Establish an automated regression baseline for published V1.0 behavior so later V1.1 hardening can be reviewed against evidence.

### 16.2 Candidate scope

Include only stories that become Ready:

- US-01.1.1 Add a repository test harness
- US-01.1.2 Record golden V1.0 result cases
- US-01.2.1 Test PASS, FAIL, and NOT_RUN classification
- US-01.4.1 Test schema acceptance and rejection
- US-01.2.2 Test malformed and unexpected responses
- US-01.3.1 Test timeout boundaries
- US-01.3.2 Test response-size boundaries

Stretch, only if the core stories are Done and the Product Owner agrees:

- US-01.4.2 Test AJV and Node preflight gates
- US-01.3.3 Test network and TLS failure paths

### 16.3 Explicit Sprint 1 exclusions

- No new HTTP methods
- No authentication
- No OpenAPI
- No change to PASS/FAIL/NOT_RUN meanings
- No security-control rewrite, unless a test proves a break and the Product Owner approves a fix
- No Node 18 support claim until EPIC-03 is executed
- No Agensi listing change
- No commit, push, or release by Cursor

### 16.4 Proposed Sprint 1 acceptance

- Approved tests exist and have actually been run
- Tests lock current V1.0 CLI behavior
- Production security defaults remain enabled
- `README.md`, `SKILL.md`, and `scripts/verify-contract.mjs` stay unchanged unless the Product Owner separately approves a documentation or defect fix
- Completion report lists commands actually run and any failures

### 16.5 Preliminary next sprint

If Sprint 1 is accepted, the next iteration is proposed as V1.1 security-control regression tests and review (EPIC-02), with Node.js compatibility (EPIC-03) immediately after or in parallel if environments are available.

### 16.6 Task specification template for future Cursor assignments

```text
# TASK: <ID>
## Objective
## Workspace
- Expected path:
- Expected branch:
## Background
## Approved scope
## Explicit exclusions
## Files allowed to change
## Acceptance criteria
## Security considerations
## Test expectations
## Git restrictions
## Completion report requirements
## Product Owner approval
- Approved by:
- Date:
```

A Cursor assignment should not start from this template until the Product Owner fills or approves it.

---

## 17. Backward Compatibility and Release Management

### 17.1 Compatibility baseline

Published V1.0 behavior, as implemented in `scripts/verify-contract.mjs` and instructed in `SKILL.md`, is the compatibility baseline:

- Two CLI arguments: HTTPS URL and schema path
- GET only
- Draft-07 only
- AJV exactly 8.20.0 from the buyer project
- HTTP 200 and `application/json` required for schema validation to decide PASS
- PASS / FAIL / NOT_RUN and exit codes 0 / 1 / 2
- Current security refusals and limits

Additive features must not change that default path. A behavior change needs a Product Owner decision and a documented compatibility note.

### 17.2 Release acceptance process

1. Implement the feature on its own branch.
2. Run the relevant automated tests.
3. Review the diff and security implications.
4. Product Owner accepts or rejects the result.
5. Product Owner authorizes merge.
6. Product Owner authorizes tagging and publication when a release is intended.

### 17.3 Marketplace protection

Repository development must not silently change the published Agensi V1.0 package. Listing updates, package replacement, and version publication require explicit Product Owner authorization. Cursor must not modify the Agensi listing.

### 17.4 Versioning proposal

- V1.1: compatible reliability and documentation release, unless the Product Owner approves a behavior fix
- V2.0: additive API-testing capabilities, with V1.0 defaults preserved
- Later versions follow the same rule: new capability is opt-in; default V1.0 invocation remains valid

No Git tag exists today. Tagging remains a Product Owner action.

---

## 18. Deferred Features and Non-Goals

The following stay out of scope until a later approved design exists:

- Autonomous destructive API requests
- Unrestricted private-network access
- Automatic redirect following
- Unrestricted remote `$ref` fetching
- Active penetration testing without a separate security design
- Autonomous production changes
- Unapproved contract modifications
- Unnecessary architectural rewrites
- Disabling TLS verification
- Hidden SSRF bypass flags
- Automatic dependency installation
- Continuous monitoring as a V1.1 or V2.0 requirement
- Changing the published Agensi V1.0 listing as a side effect of repository work

---

## 19. Open Product Owner Decisions

These decisions block or shape Sprint 1 and later work:

1. Approve, revise, or reject this plan and the proposed Sprint 1 Goal.
2. Choose the V1.1 test runner and whether the Skill repository may add `package.json`, a lockfile, and a `tests/` directory.
3. Decide whether Sprint 1 may add test-only local HTTPS fixtures that use locally trusted certificates, and how those fixtures stay isolated from production defaults.
4. Confirm that V1.1 must preserve current FAIL classification for timeout, TLS failure, redirect refusal, and oversize responses.
5. Decide whether documentation defects, including the `SKILL.md` Agensi-approval sentence, belong in V1.1 and in which sprint.
6. Decide whether Node.js 18 is a required supported runtime or a best-effort target, and provide or approve a Node 18 test environment.
7. Decide whether V1.1 is tests-only plus documentation, or also includes approved security hardening after review.
8. Assign a license, or explicitly keep the repository unlicensed for now.
9. Decide whether `develop/v1.1` should be used, or whether accepted feature branches merge directly to `main`.
10. Confirm that Cursor still must not commit, push, merge, tag, or publish without a separate explicit authorization.
11. Confirm that the published Agensi V1.0 package remains frozen until a later authorized release.
12. Decide the priority of BUG-09.1 relative to test work.
13. Identify which later roadmap releases, if any, are approved as product direction versus remaining exploratory.

Until these decisions are made, Sprint 1 must not start.
