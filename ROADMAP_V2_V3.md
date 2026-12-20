# API Response Contract Verifier — Product Evolution Roadmap V1 → V3

**Document ID:** `API-RCV-ROADMAP-001`<br>
**Revision:** `API-RCV-ROADMAP-002-R1`<br>
**Document status:** Planning artifact. Proposal awaiting Product Owner approval. Not an approved implementation specification.<br>
**Product Owner approval required before any V2.x or V3.x implementation.**<br>
**Repository inspected:** `/private/tmp/agensi-api-response-contract-verifier-skill`<br>
**Branch inspected:** `main` at `10cb278`<br>
**Inspection date:** 20 December 2026<br>
**Revision date:** 20 December 2026<br>
**Published product version:** V1.0 on Agensi<br>
**V1.1 Closeout:** Accepted by the Product Owner.<br>
**Accepted working-tree documentation:** `README.md`, `SKILL.md`, and `PROJECT_DEVELOPMENT_PLAN.md` alignment accepted; those changes remain uncommitted.<br>
**Committed `main` baseline:** `10cb278`. Committed `README.md`, `SKILL.md`, and `PROJECT_DEVELOPMENT_PLAN.md` still contain the pre-alignment wording.<br>
**Roadmap file:** Untracked. Not approved.<br>
**V2.0 implementation:** Not authorized.<br>
**Real DNS/TLS integration verification:** Remains deferred technical debt.

This document records a verified current baseline and a recommended evolution path. It does not authorize implementation, Git operations, documentation edits, or Agensi listing changes. The Product Owner owns prioritization, scope, approval, and acceptance.

Labels used throughout:

- **Verified current implementation** — observed in source, tests, or Git history during this inspection.
- **Completed work** — already merged or already executed and recorded.
- **Accepted working-tree documentation** — Product Owner accepted `README.md`, `SKILL.md`, and `PROJECT_DEVELOPMENT_PLAN.md` alignment that is present in the working tree and not yet committed to `main`.
- **Committed `main` baseline** — files as they exist at `10cb278`, which still contain the pre-alignment documentation wording.
- **Known limitation** — current behavior or missing evidence.
- **Recommendation** — architect advice, not a requirement.
- **Proposed future requirement** — candidate scope for a later approved sprint.

---

## 1. Executive Summary

API Response Contract Verifier is a published V1.0 Agensi Skill. The production runtime is one Node.js ESM script, `scripts/verify-contract.mjs`. It performs one public HTTPS GET, validates the JSON body against one local JSON Schema draft-07 file with AJV 8.20.0, and reports `PASS`, `FAIL`, or `NOT_RUN`.

V1.1 work already merged to `main` added a mocked regression suite, security-control tests, query-parameter redaction hardening, and URL-fragment redaction. Sprint 2D recorded Node.js compatibility evidence: the automated suite passed on Node 20, 22, and 24, and failed on Node 18 before any test ran because the test runner flag is unsupported. That test-runner failure is not evidence that the Node 18 production CLI is broken, and it is also not evidence of full Node 18 support. Sprint 2E recorded that real DNS pinning and TLS handshake tests remain deferred because no user-controlled public DNS or HTTPS fixture environment is available.

The Product Owner has accepted V1.1 Closeout. The accepted working-tree documentation in `README.md`, `SKILL.md`, and `PROJECT_DEVELOPMENT_PLAN.md` records the Agensi listing as published and passed review, records the Node.js compatibility evidence, documents URL query and fragment redaction behavior and known limitations, and records real DNS/TLS verification as deferred. Those documentation changes remain uncommitted. Committed `main` at `10cb278` still contains the pre-alignment documentation. This roadmap remains untracked and unapproved. No V2.0 implementation has been authorized.

The recommended sequence remains:

1. V1.1 Closeout is accepted. Remaining V1.1 items are open Product Owner policy decisions and deferred real DNS/TLS debt.
2. Build V2.0 as a release of independently deliverable increments that preserve the V1.0 GET default. V2.0 Sprint Planning is prohibited until this roadmap is approved and the Product Owner explicitly authorizes scope.
3. Add V2.1 OpenAPI and batch execution only after the required V2.0 request-core capabilities and security controls exist, including appropriate secret handling for any secrets those capabilities introduce. Authentication increment D is not a universal prerequisite for unauthenticated OpenAPI or batch work. Authentication must not ship before the required multi-channel secret masking is implemented and verified.
4. Add V2.2 machine-readable reports and CI guidance after the result model is stable.
5. Add V3.0 passive security findings only after response handling and redaction are mature.
6. Add V3.1 AI assistance as a planning and explanation layer that cannot execute unsafe requests on its own.

Current Agile sequence:

1. V1.1 Closeout — accepted.
2. Roadmap correction — complete; final Product Owner review pending.
3. Roadmap approval — pending explicit Product Owner decision.
4. V2.0 Sprint Planning — prohibited until roadmap approval and explicit scope authorization.

The current single-file design is appropriate for the accepted V1.1 baseline. A modular split is recommended at V2.0, when methods, headers, bodies, and credentials appear. A premature rewrite is not recommended.

This roadmap is a planning artifact. It does not approve V2.0 or any later release.

---

## 2. Current V1.0 Architecture Assessment

### 2.1 Repository state

**Verified current implementation**

| Item | Observed value |
|---|---|
| Branch | `main`, up to date with `origin/main` |
| HEAD | `10cb278` Merge pull request #4 from AleksandrWeber/feature/v1.1-url-fragment-redaction |
| Working tree at original inspection | Clean |
| Current working tree | Modified `README.md`, `SKILL.md`, and `PROJECT_DEVELOPMENT_PLAN.md`; untracked `ROADMAP_V2_V3.md` |
| Committed `main` documentation | Pre-alignment `README.md`, `SKILL.md`, and `PROJECT_DEVELOPMENT_PLAN.md` at `10cb278` |
| Accepted working-tree documentation | Product Owner accepted alignment of `README.md`, `SKILL.md`, and `PROJECT_DEVELOPMENT_PLAN.md`; those changes remain uncommitted |
| Production entry | `scripts/verify-contract.mjs` |
| Skill instructions | `SKILL.md` |
| Buyer-facing docs | `README.md` |
| Test harness | `package.json`, `package-lock.json`, `tests/` |
| Runtime dependency | AJV `8.20.0` from the buyer project's own `node_modules` |
| Direct third-party runtime imports in production | `ajv` only, loaded through `createRequire` |
| Node built-ins used | `dns`, `fs`, `https`, `net`, `path`, `url`, `module` |

Tracked files at inspection:

- `.gitignore`
- `PROJECT_DEVELOPMENT_PLAN.md`
- `README.md`
- `SKILL.md`
- `package.json`
- `package-lock.json`
- `scripts/verify-contract.mjs`
- `tests/*.test.mjs` and `tests/helpers/*`

Absent:

- CI/CD configuration
- License file
- Changelog
- Real DNS/TLS integration fixtures
- OpenAPI, auth, or multi-method support

### 2.2 Published V1.0 contract, checked against source

The task description was checked against `scripts/verify-contract.mjs`, not accepted from documentation alone.

| Claim | Source evidence | Verdict |
|---|---|---|
| One public HTTPS endpoint | `evaluateTarget()` requires `https:`; one `safeGet()` call | Verified |
| GET only | `method: "GET"` is hard-coded | Verified |
| Expected HTTP 200 | `response.status !== 200` → `HTTP_STATUS` / `FAIL` | Verified |
| `application/json` | media type must equal `application/json` after stripping parameters | Verified |
| Local JSON Schema draft-07 | `$schema` must be draft-07 URI or omitted | Verified |
| No authentication | no credential headers; URL username/password rejected | Verified |
| No localhost/private IP | hostname checks plus `net.BlockList` | Verified |
| 10-second timeout | `DEFAULT_TIMEOUT_MS = 10000`; callers cannot raise it | Verified |
| 1 MiB maximum response | `MAX_RESPONSE_BYTES = 1048576` | Verified |
| No redirects | 301/302/303/307/308 → `REDIRECT_BLOCKED` | Verified |
| PASS / FAIL / NOT_RUN | `verifyContract()` and CLI exit codes 0/1/2 | Verified |

Additional verified V1.0 behaviors. Accepted working-tree documentation now records several of these; committed `main` documentation still describes them only partly:

- Schema files larger than 1 MiB are rejected as `FILE_READ`.
- External `$ref` values are rejected before any request. A nested external `$ref` deeper than walk depth 40 currently fails closed as `AJV_COMPILE`, still with no request.
- HTTP 300 is not in `REDIRECT_STATUSES`. Current tests document that 300 is not treated as a followed redirect.
- CLI accepts exactly two arguments: URL and schema path. `timeoutMs` and `maxBytes` exist only on the exported `verifyContract()` API and cannot exceed the hard caps.
- Reports redact URL credentials, selected query keys, and sensitive fragment key-value pairs. Response bodies and field values are not printed.
- `verifyContract()` and `formatReport()` are exported for tests. Direct execution runs `main()`.

### 2.3 Actual execution architecture

The product currently has two interfaces over one core:

1. **Agensi Skill interface.** `SKILL.md` tells an agent to run the script from the buyer project root with a URL and a local schema path.
2. **CLI interface.** `node verify-contract.mjs <https-url> <schema-file>`.

There is no CI interface, JSON report mode, or AI module.

Internal flow in `verifyContract()`:

1. Bound timeout and size.
2. Reject Node.js older than 18.
3. Load AJV 8.20.0 from the current project only.
4. Read and compile the local schema. Stop before DNS on schema failure.
5. Parse the URL, apply SSRF checks, resolve DNS once, reject any blocked address.
6. Perform one HTTPS GET with pinned lookup, TLS verification on, and no redirects.
7. Check status, content type, JSON parse, then AJV validation.
8. Return a structured result. The CLI prints `formatReport()`.

Conceptual mapping to the requested component list:

| Conceptual component | Current realization |
|---|---|
| Interfaces | `SKILL.md` plus CLI `main()` |
| API Testing Core | `evaluateTarget()`, `safeGet()`, timeout/size policy |
| Contract Engine | `prepareSchema()`, local `$ref` via AJV, external `$ref` rejection |
| Validation Engine | HTTP 200, content type, JSON parse, AJV |
| Security Module | Inline SSRF, TLS, redirect, size, and redaction controls; no separate findings model |
| AI Module | Absent. The Skill host agent is outside this repository |
| Reporting Engine | Text `formatReport()` only |

### 2.4 Reusable components

These functions are the practical reuse surface:

- `loadAjv()` — project-local AJV containment
- `prepareSchema()` — local schema admission
- `evaluateTarget()` — URL, DNS, and SSRF admission
- `createPinnedLookup()` / `safeGet()` — pinned HTTPS GET
- `redactUrl()` — report-safe URL rendering
- `verifyContract()` — orchestration and classification
- `formatReport()` — human-readable output

The mocked test helpers in `tests/helpers/` are reusable for unit regression. They are not a substitute for real network evidence.

### 2.5 Security assumptions and limitations

**Verified controls**

- HTTPS only
- TLS verification enabled (`rejectUnauthorized: true`)
- SNI `servername` set for hostnames
- DNS pinning through a custom `lookup`
- Localhost, private, CGNAT, link-local, metadata, multicast, documentation, and benchmark ranges blocked
- Redirects not followed
- External schema fetch not supported
- Response and schema size caps
- No credentials sent

**Known limitations**

- DNS pinning and TLS tests currently use mocked transport. They do not prove real socket address selection or a real TLS handshake. Real DNS/TLS verification remains deferred technical debt.
- `NODE_TLS_REJECT_UNAUTHORIZED=0` can disable Node TLS verification at process level. Production does not unset that variable.
- Bare fragment secrets without `key=value` are not redacted.
- HTTP 300 classification is characterized, not aligned with the redirect set.
- Accepted working-tree `README.md` records the Node.js compatibility evidence in section 2.6. Accepted working-tree `SKILL.md` states that the Agensi listing is published and passed review, and that full Node.js 18 support is not claimed. URL query and fragment redaction behavior and known limitations are documented in the accepted working-tree docs. Real DNS/TLS verification remains deferred in those docs.
- Those accepted documentation changes remain uncommitted. Committed `main` at `10cb278` still contains the pre-alignment wording: committed `README.md` still says Node.js 18 compatibility has not been independently verified, and committed `SKILL.md` still says Agensi has not approved the Skill.

### 2.6 Node.js compatibility evidence

These four statements must stay distinct.

| Statement | Current evidence | What it does not prove |
|---|---|---|
| Production runtime minimum version | Source rejects Node.js older than 18 as `NOT_RUN` / `NODE_UNSUPPORTED`. Both committed and accepted working-tree README/SKILL still declare Node.js 18 or newer. Accepted working-tree `README.md` records the four-way evidence. Committed `README.md` still says Node.js 18 compatibility has not been independently verified. | A source minimum is not the same as verified support. |
| Automated test suite passed | Sprint 2D: Node `v20.20.2`, `v22.24.0`, host `v24.11.1`, and Docker `v24.24.0` ran `npm ci` and `npm test` successfully. | Passing the mocked suite does not prove real DNS or TLS behavior. |
| Automated test suite failed | Sprint 2D: Node `v18.20.8` completed `npm ci`, then `npm test` failed before any test ran with `node: bad option: --experimental-test-module-mocks`. | This is a test-runner incompatibility. It is not proof that the production CLI is broken on Node 18. |
| Production CLI behavior not independently verified | Node 18 production CLI behavior was not independently verified in Sprint 2D, because the suite never started. Node 20/22/24 production CLI behavior was exercised only through the mocked suite, not through a separate live-network CLI campaign. | Absence of a production-CLI campaign is not a support claim and not a breakage claim. |

Sprint 2D record:

- Node 18: `npm ci` passed; `npm test` failed before tests because `--experimental-test-module-mocks` is unsupported.
- Node 20, 22, and 24: automated suite passed.
- Do not claim that the Node 18 production runtime is broken based only on the test-runner failure.
- Do not claim full Node 18 support without independent production CLI verification.

**Recommendation:** documentation and release notes should report these four statements separately until the Product Owner decides the support policy.

---

## 3. V1.1 Progress and Remaining Technical Debt

### 3.1 Completed work

**Completed work** merged to `main`:

| Increment | Evidence | Result |
|---|---|---|
| V1.0 publication | `9077aaa`, `edd6e53`, `94024d7` | Skill, README, Agensi status |
| Sprint 1 test suite | PR #1 / `dc91c87` | Mocked regression suite and `package.json` |
| Sprint 2A security tests | PR #2 / `1fb9bd6` | SSRF, DNS pinning, TLS, redirect, size, redaction characterization |
| Sprint 2B redaction hardening | PR #3 / `23372a7` | Query keys `pwd`, `bearer`, `x-api-key` redacted |
| Sprint 2C fragment redaction | PR #4 / `10cb278` | Sensitive fragment key-value pairs redacted, including `?` edge cases |
| Sprint 2D Node compatibility | Verification only; no production change | See section 2.6. Suite passed on Node 20/22/24. Node 18 `npm test` failed in the test runner. Production CLI on Node 18 was not independently verified. |
| Sprint 2E DNS/TLS discovery | Discovery only; no production change | Real integration testing deferred pending public fixtures |

**Accepted working-tree work**, not yet committed to `main`:

| Increment | Evidence | Result |
|---|---|---|
| V1.1 documentation alignment | Accepted working-tree edits to `README.md`, `SKILL.md`, and `PROJECT_DEVELOPMENT_PLAN.md` | Listing status, Node evidence, redaction limits, and deferred DNS/TLS debt recorded. Changes remain uncommitted. Committed `main` still has pre-alignment wording. |
| V1.1 Closeout | Product Owner acceptance | Accepted. Does not approve this roadmap or V2.0. |

Current mocked suite covers classification, CLI exit codes, network failures, preflight, reporting, response handling, schema admission, SSRF, mocked DNS pinning, mocked TLS error mapping, redirects, size boundaries, redaction, and deep external `$ref` fail-closed behavior.

### 3.2 V1.1 closeout record

V1.1 Closeout has been accepted by the Product Owner. This section records that accepted state. It is not an unaccepted closeout plan.

#### Completed and merged work

- [x] Mocked regression suite merged.
- [x] Security-control regression tests merged.
- [x] Query-parameter redaction hardening merged.
- [x] URL-fragment redaction merged.

#### Discovery-only completed work

- [x] Sprint 2D Node compatibility verification recorded.
- [x] Sprint 2E DNS/TLS discovery recorded.
- [x] Real DNS/TLS integration testing deferred because public fixtures are unavailable.

#### Accepted documentation alignment

- [x] Product Owner accepted documentation alignment in `README.md`, `SKILL.md`, and `PROJECT_DEVELOPMENT_PLAN.md`.
- [x] Accepted working-tree `README.md` records the Node.js compatibility evidence.
- [x] Accepted working-tree `SKILL.md` wording is aligned with the published listing status: the listing is published and passed review.
- [x] URL query and fragment redaction behavior and known limitations are documented in the accepted working-tree docs.
- [x] Real DNS/TLS verification remains deferred in the accepted working-tree docs.
- [ ] Accepted documentation changes remain uncommitted. Committed `main` still contains the pre-alignment wording.

#### Remaining Product Owner policy decisions

- [ ] Product Owner decides the Node.js support policy using the four statements in section 2.6.
- [ ] HTTP 300 behavior is kept or changed by explicit Product Owner decision.
- [ ] License assignment is decided or explicitly deferred.
- [ ] `package.json` version and release policy are decided. The file remains `1.0.0`.

#### Deferred DNS/TLS technical debt

- [ ] User-controlled test domain with authoritative DNS control. Deferred.
- [ ] Public HTTPS test server. Deferred.
- [ ] Real DNS pinning and DNS rebinding verification. Deferred.
- [ ] Real TLS handshakes with valid, expired, hostname-mismatched, and untrusted certificates. Deferred.
- [ ] Recorded connection and TLS error evidence. Deferred.

### 3.3 V1.1 closeout evidence

The Product Owner accepted V1.1 Closeout with the following recorded evidence:

1. Merged V1.1 code and tests remain on `main`.
2. The mocked suite still passes on the Node versions where Sprint 2D already recorded a pass. Current `npm test` evidence on Node 24.11.1 remains 115 passing tests.
3. Node.js claims distinguish production minimum, suite pass, suite fail, and unverified production CLI behavior.
4. Accepted working-tree documentation matches those claims, records listing status, documents redaction limits, and does not suggest security bypasses. Those documentation changes remain uncommitted.
5. Deferred DNS/TLS debt is listed in the closeout record.

Real DNS/TLS integration testing is **not** a mandatory V1.1 release blocker while public fixtures are unavailable. Closeout proceeded with that debt recorded. Closeout does not claim that mocked tests proved real DNS or TLS behavior.

### 3.4 Remaining gaps after accepted V1.1 Closeout

These are **known limitations** and **open Product Owner decisions**, not approved work:

| Gap | Why it remains | Current treatment |
|---|---|---|
| Real DNS pinning / rebinding evidence | No controlled public DNS or HTTPS fixture | Deferred debt; not a mandatory V1.1 blocker while fixtures are unavailable |
| Real TLS handshake evidence | Same missing infrastructure | Deferred debt; not a mandatory V1.1 blocker while fixtures are unavailable |
| Node.js support policy | Source minimum is 18; suite passed on 20/22/24; suite failed on 18 in the test runner; Node 18 production CLI was not independently verified | Open PO decision using section 2.6; do not equate test-runner failure with a broken production runtime |
| Documentation commit status | Accepted working-tree README/SKILL/plan alignment is present and uncommitted; committed `main` still has pre-alignment wording | Commit only if the Product Owner authorizes Git operations |
| HTTP 300 policy | Characterized, not decided | Open PO decision |
| Deep external `$ref` classification | Fails closed as `AJV_COMPILE` rather than `EXTERNAL_REF` | Optional later hardening; current behavior already makes no request |
| License | None assigned | Open PO decision |
| CI | None present | Optional; more natural in V2.2 |
| `package.json` version | Still `1.0.0` | Open PO version/release-policy decision |

**Recommendation:** V1.1 Closeout is accepted. Remaining items are open Product Owner policy decisions, uncommitted accepted documentation, and deferred real DNS/TLS debt. Do not start V2.0 Sprint Planning or implementation until this roadmap is approved and the Product Owner explicitly authorizes scope.

---

## 4. Technical Debt and Risk Register

| ID | Item | Type | Severity | Current evidence | Recommended handling |
|---|---|---|---|---|---|
| TD-01 | Real DNS pinning and rebinding unverified | Testability | High | Mocked tests only; Sprint 2E | Deferred until public fixtures exist |
| TD-02 | Real TLS handshake unverified | Testability | High | Mocked error-code injection only | Deferred until public HTTPS fixtures exist |
| TD-03 | Node 18 automated suite cannot start | Compatibility | Medium | Sprint 2D: `npm ci` passed; `npm test` failed with `bad option: --experimental-test-module-mocks`. Production CLI on Node 18 was not independently verified. | PO compatibility-policy decision. Do not treat the test-runner failure as proof that production CLI is broken, and do not claim full Node 18 support without production CLI verification. |
| TD-04 | Committed README/SKILL still lag accepted working-tree documentation | Documentation | Low | Accepted working-tree README records Node evidence and listing status; accepted working-tree SKILL is aligned to published/passed review. Those edits remain uncommitted. Committed `main` still has the older Node 18 note and SKILL Agensi sentence. | Commit only if the Product Owner authorizes Git operations. Do not treat the accepted working-tree docs as already on `main`. |
| TD-05 | External `$ref` walk depth 40 | Security classification | Low | Deep ref fails closed as `AJV_COMPILE` | Optional V1.1 hardening |
| TD-06 | HTTP 300 not in redirect set | Compatibility | Low | Characterized by tests | Keep unless PO changes policy |
| TD-07 | Process-level TLS env override | Security | Medium | Node `NODE_TLS_REJECT_UNAUTHORIZED` | Document; consider explicit runtime check later |
| TD-08 | Single-file production module | Maintainability | Medium for V2 | All controls live in one script | Split at V2.0, not before |
| TD-09 | No machine-readable report | Product | Medium | Text report only | V2.2, with a minimal JSON mode possibly earlier if CI needs it |
| TD-10 | No license | Governance | Low | README states none assigned | PO decision |
| RISK-01 | SSRF / DNS rebinding | Security | High | Controls exist; real proof deferred | Preserve pinning and block lists in every later release |
| RISK-02 | Private-network access requests | Security | High | Currently blocked | Reject as a default; any opt-in needs a separate security design |
| RISK-03 | Destructive HTTP methods | Security | High | GET only today | V2.0 must require explicit opt-in authorization for mutating verbs in both interactive CLI and non-interactive CI. An imported OpenAPI document or AI plan is not authorization. |
| RISK-04 | Credential leakage | Security | High | No auth today; URL redaction exists | Masking only the final report is not enough. Secrets must stay out of CLI output, structured reports, errors, diagnostics, test failure output, and later AI prompts. |
| RISK-05 | Untrusted OpenAPI / external `$ref` | Security | High | External `$ref` rejected | Keep remote fetch disabled unless separately designed. Spec presence is not execution authorization. |
| RISK-06 | Resource exhaustion | Security | Medium | 10 s / 1 MiB / 1 MiB schema caps | Keep hard caps. V2.1 batch needs request-count, concurrency, deadline, and aggregate body budgets. Numeric limits are V2.1 design decisions. |
| RISK-07 | AI-generated unsafe requests | Security | High | No AI module today | V3.1 must not auto-execute mutating or secret-bearing requests. An AI-generated plan is not authorization. |

TD-01 and TD-02 are recorded technical debt. They do not automatically block documentation, compatibility-policy, or later design work. They do block any claim that real DNS or TLS behavior has been proven.

---

## 5. Proposed Target Architecture

**Recommendation:** keep conceptual modules, not a mandatory directory rewrite.

```text
Interfaces
  Agensi Skill | CLI | CI adapter | future AI assistant
        |
        v
API Testing Core
  request engine | response handler | execution policy | config
        |
        +--> Contract Engine
        |      JSON Schema | later OpenAPI | local $ref only
        |
        +--> Validation Engine
        |      status | headers | body | later custom rules
        |
        +--> Security Module
        |      SSRF/TLS policy stays mandatory
        |      later passive findings
        |
        +--> Reporting Engine
               text now | JSON/Markdown/HTML later
```

### 5.1 Modularity guidance

| Stage | Recommendation |
|---|---|
| Accepted V1.1 baseline | Keep `scripts/verify-contract.mjs` as the production unit. Avoid a rewrite. |
| V2.0 | Split request, policy, contract, validation, redaction, and reporting into modules behind the same CLI default. |
| V2.1+ | Add OpenAPI and batch as callers of the V2.0 core, not as a second HTTP stack. |
| V3.0 | Add passive checks that consume an already-fetched response. |
| V3.1 | Keep AI outside the request engine. AI may propose; the core still enforces policy. |

### 5.2 Non-negotiable architecture rules

- One policy engine for SSRF, TLS, redirects, timeout, and size.
- No test-only bypass in production.
- V1.0 GET path remains the default.
- Secrets never appear in reports, logs, or AI prompts unless the Product Owner later approves a tightly controlled exception.
- External network fetches for schemas or OpenAPI `$ref` values stay off until a separate SSRF design is approved.

---

## 6. Detailed Release Roadmap

Every item below is a **proposed future requirement** unless marked as verified current behavior or completed work.

### 6.1 V1.1 — Reliability and Hardening

**Purpose:** make the published V1.0 behavior trustworthy to change.<br>
**Status:** V1.1 Closeout accepted. Accepted working-tree documentation alignment is present and uncommitted. Remaining items are open Product Owner policy decisions and deferred real DNS/TLS evidence.

| Capability | Purpose | Dependencies | Complexity | Security risks | Compatibility risks | Required tests | Recommended release | Reason |
|---|---|---|---|---|---|---|---|---|
| Mocked regression suite | Lock V1.0 behavior | Node test runner | Medium | Tests must not add production bypasses | Low if assertions match current behavior | Already present | V1.1 | Completed |
| Security-control tests | Detect SSRF/TLS/redirect/size regressions | Mocked suite | Medium | Mocked tests can be over-claimed | Low | Already present | V1.1 | Completed |
| Query and fragment redaction | Reduce secret leakage in reports | Existing redaction | Medium | Incomplete key lists still leak | Low | Already present | V1.1 | Completed |
| Node compatibility evidence | Stop unverified support claims | Multiple Node runtimes | Medium | None if tests stay mocked and policy stays intact | High if Node 18 support is claimed without production CLI verification, or if Node 18 is declared broken from the test-runner failure alone | Record suite pass/fail separately from production CLI verification | V1.1 | Sprint 2D evidence exists. Accepted working-tree README records it. Final support policy remains an open PO decision. |
| Documentation alignment | Match README/SKILL to evidence | PO approval to edit docs | Low | Docs must not suggest bypasses | Medium | Doc review | V1.1 | Accepted in the working tree. Listing is published and passed review. Redaction limits and deferred DNS/TLS debt are documented. Changes remain uncommitted. Committed `main` still has pre-alignment wording. |
| Real DNS/TLS integration tests | Prove live pinning and handshakes | Public domain, DNS, HTTPS fixtures | High | Fixtures must not require private-IP or TLS bypass | Low if production policy stays unchanged | Real handshake and rebinding cases | Deferred beyond current V1.1 | Infrastructure unavailable |

### 6.2 V2.0 — Complete API Testing Core

**Purpose:** support authenticated and non-GET API checks without abandoning the V1.0 default.<br>
**Recommendation:** V1.0 invocation with URL + schema remains valid and still means one public HTTPS GET, expected 200, JSON, draft-07.

V2.0 is a **release containing independently deliverable increments**, not one monolithic implementation task. The Product Owner decides which increments belong in the first V2.0 shipment. This roadmap does not decide that scope.

#### 6.2.1 Independently deliverable V2.0 increments

| Increment | Contents | Depends on | Can ship without auth? | Notes |
|---|---|---|---|---|
| A. Request core and method support | GET default; opt-in POST, PUT, PATCH, DELETE; query parameters; mutating-method authorization | V1.1 Closeout accepted; roadmap approval and explicit scope authorization still required; method policy | Yes, for unauthenticated public endpoints | Safe default remains GET. Mutating methods need the authorization model in 6.2.2 |
| B. Request headers and JSON body | Custom headers; JSON request body; request-body size cap | Increment A for non-GET bodies; header policy can start on GET | Yes, if headers are non-secret | Secret-bearing headers belong with increment D |
| C. Expected status and response-header validation | Configurable expected status; response-header assertions; Content-Type checks | Current validation engine; header capture | Yes | Default expected status remains 200 unless explicitly overridden |
| D. Authentication and secret handling | Env-based secrets; Bearer, API key, Basic Auth; masking across all output channels | Header support from B; masking design | No. Auth cannot ship before masking | See 6.2.3 |
| E. JSON Schema draft support | draft-07 remains default; optional 2019-09 and 2020-12 | AJV/draft decision | Yes | Independent of methods and auth |

Additional validation and business rules remain a later candidate. Executable plugins stay deferred.

#### 6.2.2 Mutating-method authorization model

POST, PUT, PATCH, and DELETE are mutating methods. GET remains the safe default.

**Proposed future requirement**, not an approved design:

- Safe default: if no method is supplied, the run is GET.
- Explicit opt-in: a mutating method runs only when the caller supplies that method **and** a separate authorization signal.
- Clear method visibility: CLI help, dry-run or plan output, and reports show the method that will run or did run.
- Interactive CLI: an optional confirmation prompt may be offered, but it is not sufficient by itself and is unavailable in CI.
- Non-interactive CI/CD: authorization must be an explicit non-interactive control, such as a dedicated allow flag, environment authorization, or approved config field. Absence of that control fails closed and does not send the mutating request.
- Imported OpenAPI documents do not authorize mutating methods. Discovery may list them; execution still requires the same opt-in authorization.
- AI-generated plans do not authorize mutating methods. A plan is inert until a human or approved non-AI runner supplies the same authorization.
- Batch runs apply the same rule per request. One authorized GET does not authorize a later DELETE.

This roadmap does not choose the exact flag, environment variable, or config field. That is a V2.0 design decision.

#### 6.2.3 Authentication relative to other request capabilities

Authentication does **not** have to be implemented before increments A, B, C, or E. Unauthenticated public endpoints can use methods, headers, bodies, status checks, and newer drafts without auth.

Authentication **must not** ship before secret handling and multi-channel masking exist. If the Product Owner includes auth in the same V2.0 shipment as headers, masking must land with or before auth, not after.

Secret-bearing custom headers are part of increment D even if non-secret headers ship earlier in increment B.

V2.1 OpenAPI and batch work depends on the V2.0 request-core capabilities required by the approved V2.1 scope, plus the security controls those capabilities need. Appropriate secret handling is required whenever V2.1 would send, store, or report secrets. Unauthenticated OpenAPI or batch capabilities do not require authentication increment D to ship first. If a V2.1 run would use authentication or secret-bearing headers, increment D and verified multi-channel masking must already exist. Authentication must not ship before the required multi-channel secret masking is implemented and verified.

#### 6.2.4 Capability table

| Capability | Purpose | Dependencies | Complexity | Security risks | Compatibility risks | Required tests | Recommended release | Reason |
|---|---|---|---|---|---|---|---|---|
| GET, POST, PUT, PATCH, DELETE | Cover common API verbs | Increment A; authorization model | High | Accidental mutation or deletion | High if default method changes | Default GET; explicit method; CLI and CI authorization; OpenAPI/AI plans do not authorize | V2.0 increment A | Core request capability |
| Query parameters | First-class query input | Existing URL parser | Low | Query secrets in reports | Low | Encoding, redaction, pinning still applied | V2.0 increment A | Natural extension of current URL query support |
| Custom headers | Send required request headers | Header allow/deny policy | Medium | Secret-header leakage, hop-by-hop abuse | Medium | Forbidden headers, redaction, no credential echo | V2.0 increment B; secret headers with D | Needed for real APIs; secrets wait for masking |
| JSON request body | Support write-style APIs | Method support; body size cap | Medium | Oversized or secret-bearing bodies | Medium | Size cap, content type, no body echo | V2.0 increment B | Required for POST/PUT/PATCH |
| Configurable expected status | Accept non-200 contracts | Validation engine split | Medium | Misclassified success | High if V1.0 default changes | Default remains 200; explicit override only | V2.0 increment C | Must stay opt-in |
| Response header and Content-Type validation | Check more than media type | Header capture | Medium | Header injection into reports | Low | Allow-list of asserted headers; redaction | V2.0 increment C | Completes response contract |
| Bearer, API key, Basic Auth | Authenticated public APIs | Increment D masking | High | Secret leakage, credential forwarding on redirect | High | Secrets from env only; absent from every output channel | V2.0 increment D | Only with masking |
| Environment-variable secrets | Keep secrets out of CLI history | Process env policy | Medium | Env dump, child-process leakage | Low | Missing env fails closed; values redacted everywhere | V2.0 increment D | Safer than flags or files by default |
| Secret masking | Protect every output channel | Auth and headers | High | Incomplete masking | Medium | CLI, reports, errors, diagnostics, tests, later AI prompts | V2.0 increment D | Prerequisite for auth |
| JSON Schema 2019-09 and 2020-12 | Support newer contracts | AJV draft support; PO decision on AJV package | High | Larger schema attack surface | High if draft-07 default changes | Draft detection, unsupported drafts, local `$ref` | V2.0 increment E | Useful, but draft-07 must remain default |
| Additional validation and business rules | Express checks JSON Schema cannot | Rule sandbox design | High | Arbitrary code execution if rules are scripts | High | Declarative rules only; no `eval` | V2.0 or later V2.x | Defer executable plugins |

**V2.0 security placement notes**

- Private-network access is **rejected** as a V2.0 default.
- Redirect following is **rejected**.
- TLS disable and custom CA flags are **rejected**.
- Mutating methods require explicit opt-in authorization in both interactive and non-interactive use.
- External `$ref` fetching remains unsupported.
- Masking only the final text report does not guarantee secret safety.

### 6.3 V2.1 — OpenAPI and Batch Testing

**Purpose:** turn one local API description into a reviewable multi-endpoint run.

**Dependencies:** V2.1 requires the V2.0 request-core capabilities needed by the approved V2.1 scope, local-file policy, and the security controls those capabilities need. Appropriate secret handling is required if V2.1 would send, store, or report secrets. Authentication increment D is required only when V2.1 would use authentication or secret-bearing headers. Unauthenticated OpenAPI or batch work does not require increment D to ship first. Authentication still must not ship before verified multi-channel secret masking.

| Capability | Purpose | Dependencies | Complexity | Security risks | Compatibility risks | Required tests | Recommended release | Reason |
|---|---|---|---|---|---|---|---|---|
| OpenAPI 3.0 and 3.1 import | Load a local specification | Required V2.0 request-core capabilities; YAML/JSON parser decision; appropriate secret handling if secrets are introduced | High | Untrusted spec, billion-laughs, huge files | Medium | Local file only; size and depth caps | V2.1 | Needs the required request core first. Increment D is not required for unauthenticated import. |
| Endpoint and method discovery | Build a candidate test plan | OpenAPI import | Medium | Discovering mutating endpoints | Medium | Plan is reviewable before execution; listed mutating methods still require V2.0 authorization | V2.1 | Human review before batch send. Spec presence is not authorization |
| Status and schema extraction | Map responses to contracts | OpenAPI + V2.0 validation | High | Ambiguous response selection | Medium | Explicit status/schema selection rules | V2.1 | Avoid silent wrong-schema PASS |
| Local `$ref` support | Resolve in-document and local-file refs | Path containment like AJV loading | High | Path traversal | Medium | Local containment; no network fetch | V2.1 | Matches current local-schema model |
| External `$ref` evaluation | Decide whether remote refs are ever allowed | Separate SSRF design | High | SSRF, DNS rebinding, untrusted content | High | Default deny; no silent enable | Deferred / separate review | Must not ride in with OpenAPI import |
| Batch testing and aggregate results | Run many approved cases | Required V2.0 single-request core; result model; batch limit design; appropriate secret handling if secrets are introduced | High | Amplification, rate, secret sprawl | Medium | Per-request policy; aggregate caps; fail-closed; cancellation | V2.1 | After the required single-request V2.0 capabilities are stable. Increment D is not required for unauthenticated batch. Numeric limits are V2.1 design decisions |

#### 6.3.1 Batch resource limits

V2.1 batch execution needs explicit resource limits. This roadmap does **not** invent final numeric values. Each item below is a decision required during V2.1 design.

| Limit | Purpose | Design decision required |
|---|---|---|
| Maximum requests per batch | Bound amplification and runtime | Choose the maximum count and the fail-closed behavior when a plan exceeds it |
| Maximum concurrency | Bound parallel sockets and target load | Choose sequential vs limited parallel execution |
| Overall execution deadline | Bound total wall-clock time | Choose the batch deadline and how it interacts with per-request timeouts |
| Aggregate response-body budget | Bound total bytes retained or scanned | Choose the aggregate cap in addition to the per-response cap |
| Per-request timeout and size limits | Preserve current hard caps on every item | Confirm that batch mode cannot raise the existing per-request timeout or size caps |
| Cancellation and failure behavior | Stop safely on deadline, cancel, or policy failure | Choose whether remaining requests are skipped, how partial results are reported, and that cancellation never retries mutating methods automatically |

Until those decisions are made, V2.1 batch implementation must not start.

### 6.4 V2.2 — Automation and Reporting

**Purpose:** make results usable in repositories and pipelines.

| Capability | Purpose | Dependencies | Complexity | Security risks | Compatibility risks | Required tests | Recommended release | Reason |
|---|---|---|---|---|---|---|---|---|
| JSON report | Machine-readable result | Stable result object | Medium | Secret leakage in structured output | Low if V1.0 text remains default | Redaction parity with text report | V2.2 | CI needs JSON; keep text default |
| Markdown report | Human review in repos | JSON or result model | Low | Same leakage risk | Low | Snapshot without secrets | V2.2 | Low-cost companion |
| HTML report | Rich local review | Markdown/JSON | Medium | XSS if response data is embedded | Low | Escape all untrusted fields | V2.2 or later | Only with strict escaping |
| GitHub Actions / GitLab CI examples | Repeatable pipeline use | JSON report; exit codes | Medium | Examples that disable TLS or SSRF | Medium | Examples preserve security defaults | V2.2 | After machine-readable output |
| Machine-readable exit codes | Pipeline decisions | Current 0/1/2 contract | Low | Changing V1.0 codes | High | V1.0 single-request codes unchanged | V2.2 | Extend, do not replace, V1.0 codes |
| Contract comparison | Diff two local contracts | Schema canonicalization | High | False confidence | Medium | Draft-aware compare; no network | V2.2 | After multi-draft support |
| Breaking-change detection | Flag incompatible contract edits | Contract comparison | High | Missed breaks | Medium | Documented break rules | V2.2 | Depends on comparison |
| Historical result comparison | Compare stored runs | Local result store | Medium | Stored secrets | Medium | Store redacted results only | V2.2 | Local files only; no hosted monitor |

### 6.5 V3.0 — API Security Testing

**Purpose:** add passive security findings from responses already fetched under existing policy.

| Capability | Purpose | Dependencies | Complexity | Security risks | Compatibility risks | Required tests | Recommended release | Reason |
|---|---|---|---|---|---|---|---|---|
| Sensitive-data exposure detection | Flag tokens, keys, personal data in responses | Redaction; response capture policy | High | Detector itself prints secrets | Medium | Findings name the issue without echoing the secret | V3.0 | Passive; needs mature redaction |
| Security response headers | Check HSTS, CSP, and related headers | Header capture from V2.0 | Medium | False sense of full audit | Low | Header presence/value checks only | V3.0 | Passive and bounded |
| CORS checks | Inspect CORS response headers | Header capture | Medium | Active origin probing | Medium | Passive header inspection first | V3.0 | No extra unsolicited requests by default |
| Excessive data exposure | Flag unexpectedly large or rich payloads | Schema + size policy | Medium | Subjective findings | Medium | Tie findings to contract and size evidence | V3.0 | Keep advisory, not a silent FAIL of V1.0 GET |
| Dedicated security findings and reports | Separate contract result from security advice | Reporting engine | Medium | Mixing advisory findings into PASS/FAIL | High | Contract result remains distinct unless PO changes classification | V3.0 | Preserve V1.0 meaning of PASS |
| Active penetration testing | Attack the target | Separate legal/security design | High | Harm, unauthorized testing | High | Not applicable | Reject for V3.0 | Out of scope unless a later dedicated program is approved |

### 6.6 V3.1 — AI-assisted API Testing

**Purpose:** help a human plan, interpret, and improve contracts.

| Capability | Purpose | Dependencies | Complexity | Security risks | Compatibility risks | Required tests | Recommended release | Reason |
|---|---|---|---|---|---|---|---|---|
| OpenAPI and contract analysis | Summarize a local spec or schema | V2.1 local import | Medium | Prompt leakage of secrets | Low | Local files only; redacted context | V3.1 | After OpenAPI exists |
| Test-plan generation | Propose cases for human review | V2.1 discovery | Medium | Plan includes destructive calls | Medium | Generated plan is inert until approved; mutating methods still need V2.0 authorization | V3.1 | Human authorization required. An AI plan is not execution authorization |
| Endpoint test recommendations | Suggest missing coverage | Batch results | Medium | Over-testing production | Low | Recommendations only | V3.1 | Advisory |
| Failure explanations | Explain FAIL/NOT_RUN | Stable error codes | Low | Leaking payloads in explanations | Low | Explanations use redacted evidence | V3.1 | High value, low execution risk |
| Aggregated result analysis | Summarize a batch | V2.1/V2.2 reports | Medium | Secret aggregation | Low | Redacted inputs only | V3.1 | After reporting |
| Contract improvement recommendations | Suggest schema edits | Contract comparison | Medium | Silent contract rewrite | Medium | Suggestions only; no write without approval | V3.1 | Human owns the contract |
| Breaking-change analysis | Explain contract diffs | V2.2 comparison | Medium | Incorrect break claims | Medium | Advice, not auto-accept | V3.1 | After comparison exists |
| Suggested fixes | Propose remediation | Failure explanations | Medium | Unsafe code or request changes | Medium | No autonomous apply | V3.1 | Authorization required |

**V3.1 hard constraints**

- AI must not autonomously execute destructive requests.
- AI must not modify production data.
- AI must not expose secrets.
- AI must not change contracts without explicit authorization.
- AI output is advisory until a human or an approved non-AI runner executes a policy-checked request.

---

## 7. Feature Dependency Matrix

| Feature | Depends on | Blocks |
|---|---|---|
| Remaining V1.1 Node policy and uncommitted docs | Sprint 2D evidence in section 2.6; accepted working-tree docs; PO Git authorization to commit | Honest committed support claims |
| Real DNS/TLS integration tests | Public domain, DNS, HTTPS fixtures | Claims of proven live pinning/TLS |
| V2.0 increment A: request core and methods | V1.1 Closeout accepted; roadmap approval; explicit scope authorization; policy engine preserved; mutating-method authorization | Non-GET bodies; OpenAPI execution of non-GET methods |
| V2.0 increment B: headers and JSON body | Increment A for non-GET bodies | Authenticated or body-bearing requests |
| V2.0 increment C: status and response headers | Current validation engine | Richer contracts; later passive header findings |
| V2.0 increment D: authentication and secret handling | Increment B header support; multi-channel masking | Bearer, API key, Basic Auth |
| V2.0 increment E: JSON Schema drafts | AJV/draft decision; draft-07 default retained | Multi-draft contract comparison |
| V2.1 OpenAPI import | Required V2.0 request-core capabilities; local-file policy; appropriate secret handling if secrets are introduced | Discovery, batch from spec |
| V2.1 local `$ref` | Path containment | Useful OpenAPI schemas |
| External `$ref` | Separate SSRF design | Nothing in the recommended path |
| V2.1 batch | Required V2.0 single-request core; reviewable plan; V2.1 numeric limit decisions; appropriate secret handling if secrets are introduced | Aggregate reports, CI multi-run |
| V2.0 increment D before authenticated V2.1 | Increment B header support; verified multi-channel masking | Authenticated OpenAPI or batch runs |
| V2.2 JSON report | Stable result model; redaction | CI adapters, history |
| V2.2 CI examples | JSON report; unchanged security defaults | Routine pipeline use |
| V2.2 contract comparison | Stable schema loading, preferably multi-draft | Breaking-change detection |
| V3.0 passive findings | Header capture; redaction; distinct result channel | Security reports |
| V3.1 AI assistance | V2.1/V2.2 artifacts; authorization gate | None of the earlier releases |

---

## 8. Security Architecture and Threat Considerations

### 8.1 Threats that remain in every release

| Threat | Current control | Future rule |
|---|---|---|
| SSRF to localhost, private, link-local, metadata | Hostname checks, block list, DNS result checks | Keep deny-by-default. No hidden allow flag |
| DNS rebinding | One lookup, then pinned `lookup` | Preserve pinning for every method and batch item |
| TLS interception | `rejectUnauthorized: true`, hostname/SNI checks | No disable flag, no test-only CA in production |
| Redirect-based SSRF | Redirect statuses fail closed | Do not follow redirects in V2+ |
| External schema fetch | Non-`#` `$ref` rejected | Same default for OpenAPI |
| Secret leakage | URL redaction; no body printing | Extend masking to every output channel before auth |
| Resource exhaustion | 10 s, 1 MiB response, 1 MiB schema | Add batch and spec caps; numeric batch limits decided in V2.1 design |
| Destructive requests | GET only | Explicit opt-in authorization for CLI and CI; OpenAPI and AI plans are not authorization |
| Untrusted OpenAPI | Not supported | Treat specs as untrusted input; listing a method does not authorize it |
| AI unsafe execution | Not present | Advisory only; core enforces policy |

### 8.2 Credential handling recommendation

Proposed V2.0 rule set:

- Read secrets from environment variables, not from committed files.
- Do not accept raw secrets on the command line if an env-based path exists.
- Do not forward credentials across redirects, because redirects remain forbidden.
- Fail closed if a required secret is missing.
- Masking only the final text report does not guarantee secret safety.

Secrets must be absent from all of the following:

| Channel | Requirement |
|---|---|
| CLI output | Text reports and usage messages never print secret values |
| Structured reports | JSON, Markdown, HTML, and later CI artifacts use the same masking rules |
| Error messages | Exception text, HTTP failure text, and validation messages never echo secrets |
| Debug / diagnostic output | Verbose or diagnostic modes, if added, remain redacted by default |
| Test failure output | Assertion messages and fixture dumps must not print live secrets |
| AI context and prompts | V3.1 inputs, prompts, and model outputs receive redacted context only |

A secret that appears in any one of those channels is a masking failure, even if the final summary report is clean.

### 8.3 OpenAPI and `$ref` recommendation

- Load only local OpenAPI documents.
- Resolve only local references, with realpath containment similar to AJV loading.
- Keep external `$ref` disabled.
- Evaluate any future remote-ref feature as its own SSRF project.

### 8.4 Passive versus active security testing

V3.0 should inspect the response already obtained by the contract run. Extra requests, fuzzing, auth bypass attempts, and exploit payloads are active testing and are out of scope unless a later dedicated program is approved.

---

## 9. Testing Strategy

### 9.1 Current strategy

**Verified current implementation:** `npm test` runs a mocked suite. `node:dns` and `node:https` are replaced in the test process. Production CLI does not load those mocks.

This suite is valuable regression coverage. It does not prove real DNS or TLS behavior.

### 9.2 Recommended future layers

| Layer | Purpose | Release |
|---|---|---|
| Unit / mocked regression | Fast lock of classification, policy, redaction | Keep from V1.1 onward |
| CLI contract tests | Exit codes and text report | Keep; extend carefully in V2 |
| Real DNS/TLS integration | Live pinning, rebinding, handshakes | When public fixtures exist |
| V2 request-core tests | Methods, headers, body, auth, masking | V2.0 |
| OpenAPI/batch tests | Local spec import, plan review, aggregate caps | V2.1 |
| Report/CI tests | JSON redaction, exit-code compatibility | V2.2 |
| Passive security tests | Header and exposure findings without secret echo | V3.0 |
| AI authorization tests | Generated plans do not execute; secrets stay out of prompts | V3.1 |

### 9.3 Required properties of future tests

- Production security controls stay enabled.
- No localhost or private-IP fixture is used as a production target.
- Mutating-method tests use controlled fixtures and explicit authorization for both interactive and non-interactive paths.
- OpenAPI and AI-plan tests prove that listed mutating methods do not run without authorization.
- Secret fixtures use sentinel values and assert absence from CLI output, structured reports, errors, diagnostics, and test failure output.
- Mocked tests remain labeled as mocked.
- Node compatibility tests record suite pass/fail separately from production CLI verification.

---

## 10. Backward Compatibility and Migration Strategy

### 10.1 Compatibility baseline

The published V1.0 invocation remains:

```text
node verify-contract.mjs <https-url> <schema-file>
```

Expected preserved defaults:

- GET
- HTTP 200
- `application/json`
- draft-07
- no auth
- public HTTPS only
- 10-second timeout
- 1 MiB response cap
- no redirects
- exit codes 0 / 1 / 2
- PASS / FAIL / NOT_RUN

### 10.2 Migration rules

| Change | Compatibility rule |
|---|---|
| New methods, headers, auth, status overrides | Opt-in only; old CLI form unchanged |
| JSON Schema 2019-09 / 2020-12 | Additive; draft-07 remains default |
| JSON report | Additive flag or separate command; text remains default |
| Batch / OpenAPI | New entry path; single-request path unchanged |
| Security findings | Separate channel unless PO changes PASS meaning |
| AI assistance | Separate interface; cannot alter CLI defaults |
| Exit codes | V1.0 codes remain valid for the single-request path |

### 10.3 Breaking changes to avoid

- Changing the two-argument V1.0 CLI into a required config file
- Making authentication mandatory
- Following redirects
- Allowing private networks by default
- Treating advisory security findings as V1.0 FAIL without a versioned policy change
- Raising or removing hard timeout and size caps without PO approval

---

## 11. Release Acceptance Criteria

These criteria are **recommendations** for later PO-approved releases.

### V1.1 Closeout

V1.1 Closeout is accepted. The accepted working-tree documentation already records the following. These criteria remain the compatibility baseline:

- Accepted working-tree documentation matches verified behavior and the four Node.js statements in section 2.6.
- Node support claims do not treat the Node 18 test-runner failure as proof that production CLI is broken.
- Node support claims do not assert full Node 18 support without independent production CLI verification.
- V1.0 CLI contract still holds.
- Security controls remain enabled.
- Real DNS/TLS debt is recorded if fixtures are still unavailable.
- Real DNS/TLS integration testing is not treated as a mandatory V1.1 blocker while fixtures are unavailable.
- No V2 feature is slipped into V1.1.
- Accepted documentation changes remain uncommitted until the Product Owner authorizes Git operations.

### V2.0

- V1.0 GET path still works with the old CLI form.
- Approved increments can ship independently; unapproved increments stay out.
- New methods require explicit input and, for mutating methods, explicit authorization in both CLI and CI.
- OpenAPI or AI artifacts cannot authorize mutating methods.
- If auth ships, secrets are absent from CLI output, structured reports, errors, diagnostics, and test failure output.
- SSRF, TLS, redirect, timeout, and size policy still apply.
- Default expected status remains 200 unless overridden.

### V2.1

- Required V2.0 request-core capabilities and security controls for the approved V2.1 scope are already present.
- Appropriate secret handling is present if V2.1 sends, stores, or reports secrets.
- Authentication increment D is present only if V2.1 uses authentication or secret-bearing headers. Unauthenticated OpenAPI or batch work does not require increment D.
- Authentication does not ship before verified multi-channel secret masking.
- Only local OpenAPI documents are loaded.
- External `$ref` fetching remains disabled.
- Batch execution reuses the V2.0 policy engine.
- A human-reviewable plan exists before multi-request execution.
- Mutating methods discovered in OpenAPI still require V2.0 authorization.
- Batch request count, concurrency, overall deadline, aggregate body budget, per-request caps, and cancellation behavior are decided and tested. Numeric values are chosen in V2.1 design, not in this roadmap.

### V2.2

- JSON output is documented and redacted.
- CI examples do not weaken TLS or SSRF policy.
- V1.0 exit codes remain valid for the single-request path.

### V3.0

- Checks are passive by default.
- Findings do not echo secrets.
- Contract PASS/FAIL remains distinct from advisory findings unless PO changes that rule.
- No active penetration testing is introduced.

### V3.1

- AI cannot execute requests by itself.
- Destructive or secret-bearing actions require explicit authorization.
- An AI-generated plan does not authorize POST, PUT, PATCH, or DELETE.
- Secrets stay out of AI context, prompts, and explanations.
- Contracts are not modified without explicit authorization.

---

## 12. Recommended Implementation Order

1. V1.1 Closeout — accepted.
2. Roadmap correction — complete; final Product Owner review pending.
3. Roadmap approval — pending explicit Product Owner decision.
4. Remaining open Product Owner decisions, including Node support policy using section 2.6, HTTP 300 classification, license selection, and package version/release policy. Accepted documentation changes remain uncommitted until the Product Owner authorizes Git operations.
5. Keep real DNS/TLS integration tests queued as deferred debt until public fixtures exist. Do not treat that debt as a mandatory V1.1 blocker while fixtures are unavailable.
6. V2.0 Sprint Planning — prohibited until roadmap approval and explicit scope authorization. A later approved design sprint may cover increment boundaries, config shape, secret handling across all output channels, mutating-method authorization for CLI and CI, and the compatibility matrix.
7. V2.0 implementation in separately approved sprints, one increment at a time. Auth ships only with or after verified multi-channel masking. The Product Owner chooses which increments belong in the first V2.0 release.
8. V2.1 local OpenAPI and batch, after the required V2.0 request-core capabilities and security controls exist, including appropriate secret handling. Authentication increment D is not required for unauthenticated OpenAPI or batch work. External `$ref` remains denied. Batch numeric limits are decided before implementation.
9. V2.2 JSON reporting and CI examples.
10. V3.0 passive security findings.
11. V3.1 AI assistance behind an authorization gate.

Do not start step 6 or later from this document alone.

---

## 13. Deferred Features and Explicit Non-Goals

### 13.1 Deferred

- Real DNS pinning, rebinding, and TLS handshake verification, until a user-controlled public domain and HTTPS fixture exist.
- External `$ref` fetching.
- OpenAPI remote resolution.
- Historical hosted monitoring.
- HTML reports, if escaping and secret handling are not ready in V2.2.
- Executable custom business-rule plugins.
- Additional Node versions beyond those later verified.

### 13.2 Explicit non-goals unless a later PO decision reverses them

- Private-network or localhost access
- TLS verification disablement
- Custom CA flags in production
- Redirect following
- Active penetration testing in V3.0
- Autonomous AI execution of requests or contract edits
- Automatic dependency installation
- Silent Agensi listing changes
- Weakening SSRF, pinning, timeout, or size policy to make tests easier

### 13.3 Prioritized feature table

| Feature | Release | Dependencies | Complexity | Security considerations | Acceptance criteria |
|---|---|---|---|---|---|
| Open V1.1 Product Owner policy decisions; accepted documentation awaiting a separate Product Owner Git decision | After accepted V1.1 Closeout | Sprint 2D evidence; accepted working-tree docs; PO Git authorization | Low | Docs must not suggest bypasses | Claims separate runtime minimum, suite pass/fail, and unverified production CLI. Accepted docs remain uncommitted until PO authorizes a commit. |
| Real DNS/TLS integration tests | Deferred | Public fixtures | High | No private-IP or TLS bypass | Live evidence recorded, or debt remains explicit and non-blocking while fixtures are unavailable |
| Preserve V1.0 GET default | V2.0 | Current CLI | Medium | Policy regression | Old invocation still performs one public HTTPS GET |
| Opt-in HTTP methods | V2.0 increment A | Authorization design for CLI and CI | High | Destructive requests | Default GET; mutating verbs need explicit opt-in; OpenAPI/AI plans do not authorize |
| Headers, query, JSON body | V2.0 increments A/B | Size caps; redaction | Medium | Secret leakage; oversized bodies | Caps enforced; secret headers wait for masking |
| Configurable expected status | V2.0 increment C | Validation split | Medium | False PASS | Default remains 200 |
| Response header validation | V2.0 increment C | Header capture | Medium | Header leakage | Asserted headers only; secrets masked |
| Env-based auth and masking | V2.0 increment D | Secret design | High | Credential exposure | Secrets absent from CLI, reports, errors, diagnostics, tests, and later AI prompts |
| JSON Schema 2019-09 / 2020-12 | V2.0 increment E | AJV/draft decision | High | Schema abuse | Draft-07 default preserved |
| Declarative extra rules | V2.0 or later | Rule language | High | Code execution | No `eval`; fail closed |
| Local OpenAPI 3.0/3.1 import | V2.1 | Required V2.0 request-core capabilities; appropriate secret handling if secrets are introduced | High | Untrusted spec | Local files only; size/depth caps. Increment D is not required for unauthenticated import. |
| Local OpenAPI `$ref` | V2.1 | Path containment | High | Path traversal | No network fetch |
| External `$ref` | Deferred | Separate SSRF design | High | SSRF / rebinding | Remains disabled |
| Batch execution | V2.1 | Reviewable plan; required V2.0 request-core capabilities; numeric limit decisions; appropriate secret handling if secrets are introduced | High | Amplification | Per-request policy; request-count, concurrency, deadline, aggregate body, and cancellation rules decided in V2.1 design. Increment D is not required for unauthenticated batch. |
| JSON / Markdown reports | V2.2 | Stable result model | Medium | Secret leakage | Redaction parity with text |
| CI examples | V2.2 | JSON report | Medium | Insecure pipeline samples | TLS and SSRF remain enabled |
| Contract comparison / breaking changes | V2.2 | Schema loading | High | False confidence | Documented, local-only compare |
| Passive security findings | V3.0 | Headers; redaction | High | Secret echo; scope creep | Passive only; distinct from contract result |
| Active penetration testing | Rejected for V3.0 | Dedicated program | High | Unauthorized harm | Not introduced |
| AI planning and explanations | V3.1 | V2.1/V2.2 artifacts | High | Unsafe execution; secret prompts | Advisory only; explicit authorization; AI plans do not authorize mutating methods |

---

## 14. Open Product Owner Questions

V1.1 Closeout and the documentation alignment in `README.md`, `SKILL.md`, and `PROJECT_DEVELOPMENT_PLAN.md` have been accepted. Those documentation changes remain uncommitted. This roadmap remains unapproved.

1. Should remaining open V1.1 policy decisions, including Node support policy, HTTP 300, license, and package version/release policy, be resolved before any V2.0 design?
2. What is the Node.js support policy, stated separately for production minimum, suite-pass versions, suite-fail versions, and unverified production CLI behavior?
3. Should Node 18 production CLI verification be scheduled, or should Node 18 remain unverified?
4. Should real DNS/TLS fixture acquisition be scheduled now, or remain deferred while other work continues?
5. Should V2.0 keep the two-argument CLI as the default and add a separate config path for advanced runs?
6. Which V2.0 increments belong in the first V2.0 release: A methods, B headers/body, C status/headers, D auth, E schema drafts?
7. What exact non-interactive authorization control should CI use for POST, PUT, PATCH, and DELETE?
8. Should security findings in V3.0 ever change PASS/FAIL, or remain advisory?
9. Should HTTP 300 remain `FAIL` / `HTTP_STATUS`, or be reclassified by explicit policy?
10. Should a license be assigned, or should the repository remain unlicensed?
11. What package version and release policy should apply, given that `package.json` remains `1.0.0`?
12. Should this roadmap file be committed, revised, or discarded?

Until those decisions are made, this document remains a planning artifact and a proposal awaiting Product Owner approval. V2.0 Sprint Planning remains prohibited until this roadmap is approved and the Product Owner explicitly authorizes scope.
