# E2-BL-06-DRAFT-KEYWORD-COMPATIBILITY-IMPLEMENTATION-001

**Task type:** E2-BL-06 draft/keyword compatibility boundary implementation  
**Date:** 2026-12-27  
**Repository:** `/private/tmp/agensi-api-response-contract-verifier-skill`  
**Branch observed:** `feature/increment-e2`  
**HEAD observed:** `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f`

This increment implements E2-BL-06 only. It establishes the approved JSON Schema draft/keyword compatibility boundary. It does not implement `$dynamicRef` or `$recursiveRef` resolution.

---

## 1. Verdict

**`PASS`**

All six BL-06 Acceptance Criteria, as authorized for this increment, are implemented and supported by executed tests and mocked CLI/API demonstrations.

`AC-E2-D02-01` is implemented here as compatibility recognition of the approved pairs. Actual E2 reference resolution remains blocked by TD-01 and remains later work for E2-BL-03 and E2-BL-04.

---

## 2. Preflight repository state

| Item | Observed value |
|---|---|
| Branch | `feature/increment-e2` |
| HEAD | `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f` |
| Tracked changes before implementation | None |
| Staged changes | None |
| E2-BL-01 verification report | Present, SHA-256 `f0c0caf73a29af4d9f6a1a526415bf3323d2386794d8f29faaaeedc983d13e7d` |
| E2-BL-01 PO acceptance record | Present, SHA-256 `72fa51e6b524186b8a1cbced8b12f216f2dec5f6b02e61845b17d9fbd30bc860` |

Pre-existing untracked planning, audit, approval, and acceptance records were identified and preserved byte-identically.

Approved AC wording inspected from the hash-matched Gate A reconstruction:

| ID | Approved criterion |
|---|---|
| `AC-E2-D02-01` | Draft-2020-12 supports `$dynamicRef` and `$dynamicAnchor`. Draft-2019-09 supports `$recursiveRef` and `$recursiveAnchor`. |
| `AC-E2-D02-02` | An unapproved E2 keyword/draft combination on an otherwise supported draft produces `NOT_RUN` / `AJV_COMPILE` before DNS and HTTP. |
| `AC-E2-D02-03` | An unsupported declared schema draft retains precedence and produces `NOT_RUN` / `UNSUPPORTED_DRAFT` before DNS and HTTP. |
| `AC-E2-D02-04` | Draft-07 fallback behavior remains unchanged. Draft-07 does not gain support for the four E2 keywords. |
| `AC-E2-D02-05` | Keyword-like names in `examples`, annotation locations, or ordinary data locations remain data and are not interpreted as schema reference keywords. |
| `AC-E2-D02-06` | AJV strict mode remains enabled. Strict mode alone is not treated as enforcement of the approved E2 keyword/draft combinations. |

This increment did not change that wording.

---

## 3. Files changed and purpose

| Path | Purpose |
|---|---|
| `scripts/verify-contract.mjs` | Add explicit E2 keyword/draft compatibility classification and enforcement. Preserve unsupported-draft precedence, Draft-07 fallback, schema-location walking, AJV strict mode, and TD-01 containment. Expose recognition on the existing `verifyContract()` contract object. |
| `tests/e2-bl-06-compatibility.test.mjs` | Focused tests mapped to `AC-E2-D02-01` through `AC-E2-D02-06`, plus TD-01 preservation. Descriptive names only. No formal `T-E-*` IDs were allocated. |
| `package.json` | Add the new test file to the existing `npm test` command. Dependencies were not changed. |
| `E2-BL-06-DRAFT-KEYWORD-COMPATIBILITY-IMPLEMENTATION-001.md` | This implementation report. |

Unchanged:

- `package-lock.json`
- installed AJV `8.20.0`
- existing tests
- existing untracked audit and approval records

---

## 4. Implementation summary

Current E1 behavior already isolated all four E2 keywords on Draft-2019-09 and Draft-2020-12 as TD-01 containment. That isolation was not E2 support and did not distinguish approved pairs from unapproved pairs.

BL-06 adds an explicit compatibility matrix:

- Draft-2020-12 approved: `$dynamicRef`, `$dynamicAnchor`
- Draft-2019-09 approved: `$recursiveRef`, `$recursiveAnchor`
- Draft-07 approved: none of the four keywords

Processing order in `prepareSchema()`:

1. Unsupported declared draft → `UNSUPPORTED_DRAFT`
2. Existing external `$ref` rejection → `EXTERNAL_REF`
3. Explicit unapproved E2 keyword/draft combination → `AJV_COMPILE`
4. Existing TD-01 isolation of remaining E2 constructs on the two newer drafts → `AJV_COMPILE`
5. Synchronous `ajv.compile()` with `{ strict: true, allErrors: true }`

Keyword collection walks schema locations only. Names in `examples`, `default`, `const`, and other non-schema locations remain data.

The existing API now returns `contract.e2Compatibility` with `recognizedApproved` and `unapproved`. No new public error code was introduced. CLI text format is unchanged.

Approved combinations are recognized, then still fail closed under TD-01. That preserves the authorized boundary: recognition is distinct from enabling resolution.

---

## 5. AC-to-code/test/demo evidence mapping

| AC | Code | Test | Demo | Status |
|---|---|---|---|---|
| `AC-E2-D02-01` | `APPROVED_E2_KEYWORDS`; `classifyE2Compatibility()` records approved pairs | Draft 2020-12 and Draft 2019-09 recognition tests | Approved `$dynamicRef` / `$dynamicAnchor` recognized; CLI remains `NOT_RUN / AJV_COMPILE` under TD-01 | Implemented as recognition; resolution not enabled |
| `AC-E2-D02-02` | Unapproved combinations return `AJV_COMPILE` before compile | Unapproved-combination test asserts DNS 0 / HTTP 0 | `$recursiveRef` on Draft 2020-12 → `NOT_RUN / AJV_COMPILE`, `Network attempt: no` | Implemented |
| `AC-E2-D02-03` | Unsupported draft check remains before compatibility classification | Unsupported-draft precedence test | Unsupported URI plus `$dynamicRef` → `NOT_RUN / UNSUPPORTED_DRAFT` | Implemented |
| `AC-E2-D02-04` | Draft-07 has an empty approved set; omitted `$schema` still falls back to Draft-07 | Draft-07 fallback test; existing `T-E-01`, `T-E-09`, `T-TD-01-08`, `T-M1-06` | Omitted `$schema` with `$dynamicRef` → Draft-07 `AJV_COMPILE` | Implemented |
| `AC-E2-D02-05` | `collectE2Constructs()` walks schema locations only | Data/annotation test; existing `T-TD-01-06`, `T-TD-01-H1-04` | Keyword-like names in `examples` → `PASS` | Implemented |
| `AC-E2-D02-06` | Compilers still use `strict: true`; explicit matrix enforces pairs | Strict-mode and source-enforcement test; existing `T-E-15`, `T-E-22` | Source inspection plus unknown-keyword fail-closed | Implemented |

---

## 6. Test commands and results

Dependencies were not installed or updated.

### 6.1 Focused BL-06 tests

```text
node --experimental-test-module-mocks --import ./tests/helpers/register-mocks.mjs --test --test-concurrency=1 tests/e2-bl-06-compatibility.test.mjs
```

| Item | Result |
|---|---|
| Exit code | `0` |
| tests | 8 |
| pass | 8 |
| fail | 0 |
| skipped | 0 |

### 6.2 BL-06 plus E1 schema/preflight regression

```text
node --experimental-test-module-mocks --import ./tests/helpers/register-mocks.mjs --test --test-concurrency=1 tests/e2-bl-06-compatibility.test.mjs tests/schema.test.mjs tests/preflight.test.mjs tests/deep-external-ref.test.mjs
```

| Item | Result |
|---|---|
| Exit code | `0` |
| tests | 86 |
| pass | 86 |
| fail | 0 |
| skipped | 0 |

This run included existing `T-E-01`–`T-E-25`, `T-E-44`–`T-E-49`, `T-E-66`–`T-E-74`, `T-TD-01-*`, and `T-M1-*`.

### 6.3 Full suite

```text
npm test
```

| Item | Result |
|---|---|
| Exit code | `0` |
| tests | 309 |
| suites | 26 |
| pass | 308 |
| fail | 0 |
| skipped | 1 |

Skipped test: `T-C-02-09` on this case-insensitive host. SKIPPED is not PASS.

npm printed: `Unknown env config "devdir"`. That warning did not fail the suite.

---

## 7. CLI/API demonstration

All demonstrations used the existing mocked harness. They are not live-network evidence.

Established CLI invocation:

```text
runCli({ args: ["https://api.example.com/resource", "<schema-file>"], scenario: "pass" })
```

`runCli()` starts `scripts/verify-contract.mjs` with `tests/helpers/cli-preload.mjs`.

API recognition was observed through `verifyContract()`.

### 7.1 Approved combination

Input: `/tmp/e2-bl06-demo/approved-2020-dynamicRef.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$dynamicRef": "#node",
  "$defs": { "node": { "$dynamicAnchor": "node", "type": "string" } }
}
```

CLI exit `2`:

```text
Contract status: INVALID
Error code: AJV_COMPILE
Network attempt: no
Final result: NOT_RUN
```

API:

```json
{
  "status": "NOT_RUN",
  "error": "AJV_COMPILE",
  "e2Compatibility": {
    "recognizedApproved": ["$dynamicRef", "$dynamicAnchor"],
    "unapproved": []
  },
  "dns": 0,
  "http": 0
}
```

This proves recognition of the approved Draft 2020-12 pair and preservation of TD-01 fail-closed behavior.

### 7.2 Unapproved combination

Input: Draft 2020-12 schema containing `$recursiveRef`.

CLI exit `2`:

```text
Error code: AJV_COMPILE
Network attempt: no
Final result: NOT_RUN
```

API:

```json
{
  "e2Compatibility": {
    "recognizedApproved": [],
    "unapproved": ["$recursiveRef"]
  },
  "dns": 0,
  "http": 0
}
```

### 7.3 Unsupported-draft precedence

Input: unsupported `$schema` plus `$dynamicRef`.

CLI exit `2`:

```text
Contract status: UNSUPPORTED
Error code: UNSUPPORTED_DRAFT
Network attempt: no
Final result: NOT_RUN
```

Compatibility processing did not override this result.

### 7.4 Draft-07 fallback

Input: omitted `$schema` with `$dynamicRef`.

API draft: `http://json-schema.org/draft-07/schema#`  
Warning: `DRAFT_NOT_DECLARED`  
`unapproved`: `["$dynamicRef"]`  
CLI: `NOT_RUN / AJV_COMPILE`, `Network attempt: no`

### 7.5 Keyword-like names in ordinary data

Input: Draft 2020-12 object schema with `examples` containing `$dynamicRef` and `$recursiveRef`.

CLI exit `0`:

```text
Contract status: READY
Contract validation: PASS
Network attempt: yes
Final result: PASS
```

The later target request is mocked target traffic, not schema retrieval. Compatibility classification remained empty.

### 7.6 TD-01 containment

Approved `$dynamicRef` remains `NOT_RUN / AJV_COMPILE` with DNS 0 and HTTP 0. Actual E2 execution remains unavailable.

---

## 8. DNS/HTTP evidence for preflight failures

| Case | Public result | DNS | HTTP |
|---|---|---|---|
| Approved `$dynamicRef` on Draft 2020-12 | `NOT_RUN / AJV_COMPILE` | 0 | 0 |
| Unapproved `$recursiveRef` on Draft 2020-12 | `NOT_RUN / AJV_COMPILE` | 0 | 0 |
| Unsupported draft with E2 keywords | `NOT_RUN / UNSUPPORTED_DRAFT` | 0 | 0 |
| Draft-07 fallback with `$dynamicRef` | `NOT_RUN / AJV_COMPILE` | 0 | 0 |

These counts come from the mocked transport counters in the focused tests and API demonstration.

---

## 9. Security confirmations

| Control | Evidence |
|---|---|
| AJV strict mode remains enabled | Source still constructs compilers with `{ strict: true, allErrors: true }`. `T-E-15` and the BL-06 strict-mode test passed. |
| Strict mode is not the sole enforcement | Explicit `classifyE2Compatibility()` rejects unapproved combinations before compilation, including Draft-07. |
| TD-01 remains in place | `supportsE2Isolation(draft) && hasE2Construct(schema)` still returns `AJV_COMPILE`. Existing `T-TD-01-*` tests passed. |
| No `loadSchema` or `compileAsync` | Neither identifier is present in production source. |
| No remote schema loading | Compilation remains synchronous `ajv.compile()`. External `$ref` rejection is unchanged. |
| `$ref` walk unchanged | `hasExternalRef()` was not modified. `T-E-44`–`T-E-49` and `T-E-73` passed. |
| AJV version | Installed AJV remains `8.20.0`. Lockfile unchanged. |

---

## 10. Completed and incomplete ACs

Completed for this BL-06 increment:

- `AC-E2-D02-01` as approved-pair recognition
- `AC-E2-D02-02`
- `AC-E2-D02-03`
- `AC-E2-D02-04`
- `AC-E2-D02-05`
- `AC-E2-D02-06`

Not delivered by this increment, and not authorized here:

- Actual `$dynamicRef` / `$dynamicAnchor` resolution (`E2-BL-03`)
- Actual `$recursiveRef` / `$recursiveAnchor` resolution (`E2-BL-04`)
- External and file-form E2 reference rejection (`E2-BL-02`)
- TD-01 retirement (`E2-BL-07`)

---

## 11. Known limitations and blockers

- Approved E2 keywords remain fail-closed under TD-01. Recognition is not execution.
- CLI output does not print `e2Compatibility`. Recognition is observable through `verifyContract()`.
- Demonstrations used mocks.
- `T-C-02-09` was skipped on this host.
- Physical approved Gate A proposal remains unrecovered; AC wording was inspected from the hash-matched reconstruction.
- `AC-E-09-07` remains `PARTIAL`.
- No blocker required stopping implementation.

---

## 12. Git state

Read-only observation after implementation:

- Branch: `feature/increment-e2`
- HEAD: `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f`
- Tracked modifications: `scripts/verify-contract.mjs`, `package.json`
- Untracked new files: `tests/e2-bl-06-compatibility.test.mjs`, this report
- Staged files: none
- No Git write operation was performed

The Product Owner retains all Git operations.

---

## Final verdict

**`PASS`**
