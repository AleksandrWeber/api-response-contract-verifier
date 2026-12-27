# E2-BL-06-NESTED-SCHEMA-LOCATION-TEST-COVERAGE-001

**Task type:** E2-BL-06 nested schema-location test coverage  
**Date:** 2026-12-27  
**Repository:** `/private/tmp/agensi-api-response-contract-verifier-skill`  
**Branch observed:** `feature/increment-e2`  
**HEAD observed:** `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f`

This is supplemental test evidence for E2-BL-06. It does not constitute Gate E acceptance.

---

## 1. Objective and scope

Strengthen verification that `collectE2Constructs()` detects unapproved E2 keywords nested in schema locations, and that ordinary data is not interpreted as schema.

Allowed changes for this follow-up:

- Extend `tests/e2-bl-06-compatibility.test.mjs`
- Create this report

Not changed:

- `scripts/verify-contract.mjs`
- `package.json`
- `package-lock.json`
- approved Acceptance Criteria wording
- `$ref` handling
- TD-01 containment
- E2 reference resolution

No production defect was found. No production source change was required.

---

## 2. Exact test cases added

Two descriptive tests were added. No formal `T-E-*` IDs were allocated.

### 2.1 Nested unapproved schema-location detection

Test name:

`AC-E2-D02-02 nested unapproved E2 keywords in schema locations are detected before DNS and HTTP`

Draft: `https://json-schema.org/draft/2020-12/schema`  
Unapproved keyword: `$recursiveRef`

| Location | Nested schema shape |
|---|---|
| `allOf` | `allOf: [{ $recursiveRef: "#" }]` |
| `oneOf` | `oneOf: [{ $recursiveRef: "#" }]` |
| `items` | `type: "array", items: { $recursiveRef: "#" }` |
| `prefixItems` | `type: "array", prefixItems: [{ $recursiveRef: "#" }]` |
| `additionalProperties` | `type: "object", additionalProperties: { $recursiveRef: "#" }` |
| `dependentSchemas` | `type: "object", dependentSchemas: { id: { $recursiveRef: "#" } }` |
| `unevaluatedProperties` | `type: "object", unevaluatedProperties: { $recursiveRef: "#" }` |

Each case asserts:

- `contract.e2Compatibility.unapproved` equals `["$recursiveRef"]`
- `recognizedApproved` does not include `$recursiveRef` and is empty
- `status` is `NOT_RUN`
- error code is `AJV_COMPILE`
- `networkAttempted` is `false`
- DNS lookup count is `0`
- HTTP request count is `0`

### 2.2 Ordinary-data regression

Test name:

`AC-E2-D02-05 ordinary-data keyword-like names are not classified as schema keywords`

| Case | Shape |
|---|---|
| Property value under `const` | `properties.extra.const` contains `$dynamicRef` and `$recursiveRef` |
| Object inside `examples` | `examples: [{ $dynamicRef, $recursiveRef }]` |
| Property whose literal name resembles an E2 keyword | `properties.$dynamicRef` and `properties.$recursiveRef` |

Each case asserts `PASS`, contract `READY`, and empty `recognizedApproved` / `unapproved`.

The earlier BL-06 data test remains in place. This added test names the three required ordinary-data cases explicitly.

---

## 3. Mapping to BL-06 Acceptance Criteria

| AC | Relevance of this follow-up |
|---|---|
| `AC-E2-D02-01` | Nested detection does not reclassify an unapproved `$recursiveRef` as an approved Draft 2020-12 keyword. Approved-pair recognition remains covered by the existing BL-06 tests. |
| `AC-E2-D02-02` | Nested unapproved combinations in the seven schema locations return `NOT_RUN / AJV_COMPILE` before DNS and HTTP. |
| `AC-E2-D02-05` | Keyword-like names in `const`, `examples`, and property names remain data and do not become schema keywords. |
| `AC-E2-D02-06` | Nested unapproved detection is performed by explicit compatibility classification, not by AJV strict mode alone. Existing strict-mode tests remain in place. |

`AC-E2-D02-03` and `AC-E2-D02-04` were not the subject of the new nested cases. Existing BL-06 tests for those criteria were re-run and passed.

---

## 4. Exact commands and execution results

Dependencies were not installed or updated. Tests used the existing mocked harness.

### 4.1 Focused E2-BL-06 file

```text
node --experimental-test-module-mocks --import ./tests/helpers/register-mocks.mjs --test --test-concurrency=1 tests/e2-bl-06-compatibility.test.mjs
```

| Item | Result |
|---|---|
| Exit code | `0` |
| tests | 10 |
| pass | 10 |
| fail | 0 |
| skipped | 0 |

### 4.2 Relevant regression

```text
node --experimental-test-module-mocks --import ./tests/helpers/register-mocks.mjs --test --test-concurrency=1 tests/e2-bl-06-compatibility.test.mjs tests/schema.test.mjs tests/preflight.test.mjs tests/deep-external-ref.test.mjs
```

| Item | Result |
|---|---|
| Exit code | `0` |
| tests | 88 |
| pass | 88 |
| fail | 0 |
| skipped | 0 |

### 4.3 Full suite

```text
npm test
```

| Item | Result |
|---|---|
| Exit code | `0` |
| tests | 311 |
| suites | 26 |
| pass | 310 |
| fail | 0 |
| skipped | 1 |

Skipped test: `T-C-02-09 case-mismatched expected filename rejected on a case-sensitive filesystem`  
Skip reason: `filesystem does not distinguish case`

SKIPPED is not PASS. The existing skip behavior is preserved.

npm printed: `Unknown env config "devdir"`. That warning did not fail the suite.

---

## 5. Files changed

| Path | Change |
|---|---|
| `tests/e2-bl-06-compatibility.test.mjs` | Added nested schema-location tests and ordinary-data regression checks |
| `E2-BL-06-NESTED-SCHEMA-LOCATION-TEST-COVERAGE-001.md` | This report |

Confirmed unchanged during this follow-up:

| Path | SHA-256 |
|---|---|
| `scripts/verify-contract.mjs` | `ad67515d0235a099e04f1941fcbd4701af895abddbf94bbd56c77e303257dbd6` |
| `package.json` | `79c0a9ded81af71a6d945a245244703cb810f92f060ee9b28f4299e87155a1b5` |
| `package-lock.json` | `4b229baf27abfefdbab32992d79a3ccda0e78e8ecc95dcbeb2ecd5b74f475c96` |

`scripts/verify-contract.mjs` and `package.json` remain modified relative to HEAD from the earlier BL-06 implementation. This follow-up did not change them further.

---

## 6. TD-01 confirmation

TD-01 remains active.

- Existing test `TD-01 still blocks approved E2 execution and keeps DNS and HTTP at zero` passed.
- Existing `T-TD-01-*` tests passed in the regression and full-suite runs.
- Nested unapproved keywords still fail closed as `AJV_COMPILE` before network activity.
- This follow-up did not implement `$dynamicRef` or `$recursiveRef` resolution.

---

## 7. Remaining limitations

- Actual E2 reference resolution is not implemented.
- Approved E2 keywords remain fail-closed under TD-01.
- Nested cases used Draft 2020-12 with unapproved `$recursiveRef`. They verify location traversal, not every draft/keyword pair.
- Tests used mocked DNS/HTTP.
- `T-C-02-09` was skipped on this host.
- `AC-E-09-07` remains `PARTIAL`.
- This report is supplemental test evidence. It is not Gate E acceptance.

---

## 8. Git state

Read-only observation:

- Branch: `feature/increment-e2`
- HEAD: `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f`
- No Git write operation was performed
- Nothing was staged

---

## Verdict

**`PASS WITH LIMITATIONS`**

The additional nested schema-location and ordinary-data tests passed. Production source and package manifests were not modified by this follow-up. Gate E acceptance remains a Product Owner decision.
