# E2-BL-06-FINAL-GATE-E-EVIDENCE-REVIEW-001

**Task type:** Read-only E2-BL-06 final Gate E evidence review  
**Date:** 2026-12-27  
**Repository:** `/private/tmp/agensi-api-response-contract-verifier-skill`  
**Branch observed:** `feature/increment-e2`  
**HEAD observed:** `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f`

This review inspects the current BL-06 implementation, tests, and reports. It does not re-run tests. It does not constitute Product Owner Gate E acceptance.

---

## 1. Overall verdict

**`READY WITH LIMITATIONS`**

The inspected source and tests are consistent with the authorized BL-06 compatibility boundary. Nested schema-location coverage is present for all seven requested locations. TD-01 remains active. Actual E2 reference resolution is not implemented.

This review did not independently re-execute the reported test runs. Standalone execution logs for the reported BL-06 counts were not found. The reported pass counts therefore remain report statements unless the Product Owner separately authorizes re-execution.

---

## 2. Exact files inspected

The requested implementation-report filename `E2-BL-06-IMPLEMENTATION-VERIFICATION-REPORT-001.md` is not present. The actual implementation report is:

`E2-BL-06-DRAFT-KEYWORD-COMPATIBILITY-IMPLEMENTATION-001.md`

| Path | SHA-256 | Inspection |
|---|---|---|
| `scripts/verify-contract.mjs` | `ad67515d0235a099e04f1941fcbd4701af895abddbf94bbd56c77e303257dbd6` | Complete file read |
| `tests/e2-bl-06-compatibility.test.mjs` | `f178ccaeca21c7d9a5cb0558b57e680986d59fd5746f7ee699eebefa5e20ccee` | Complete file read |
| `package.json` | `79c0a9ded81af71a6d945a245244703cb810f92f060ee9b28f4299e87155a1b5` | Complete file read |
| `package-lock.json` | `4b229baf27abfefdbab32992d79a3ccda0e78e8ecc95dcbeb2ecd5b74f475c96` | Complete file read |
| `E2-BL-06-DRAFT-KEYWORD-COMPATIBILITY-IMPLEMENTATION-001.md` | `dbb6bff7fb015386af666ede3f7be7bb035760c4e164e0406f9fac9be9bd2295` | Complete file read |
| `E2-BL-06-NESTED-SCHEMA-LOCATION-TEST-COVERAGE-001.md` | `a6381f6bfeed8ab6a590d4d8227e29e957605d5ddc09a313620b0842a02c579d` | Complete file read |

Supporting inspection:

- `.git/HEAD` → `refs/heads/feature/increment-e2`
- `.git/refs/heads/feature/increment-e2` → `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f`
- `.git/refs/heads/main` → `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f`
- HEAD tree blobs for tracked files, compared with the working tree
- `.git/index` entries compared with working-tree blob IDs
- `node_modules/ajv/package.json` version `8.20.0`
- `tests/helpers/register-mocks.mjs` DNS/HTTP counters
- `tests/schema.test.mjs` SHA-256 `bfa3b075a0e3c51d706509b41066db6cf0417611fc2c1ec4bfedca8df9ef5cf7`
- `tests/preflight.test.mjs` SHA-256 `fc830a6cf5e7e23ddec26fd3c01be522d45d37d69f65d3aea23426039afa5e6d`
- `/tmp/e2-bl06-demo/` input JSON files named in the implementation report
- `/tmp/e2-bl01-evidence/full-suite.stdout`, which records the earlier BL-01 suite of 301 tests

Repository observations for this review:

- Current branch ref is `feature/increment-e2`
- Current HEAD is the expected base commit
- HEAD `scripts/verify-contract.mjs` SHA-256 is `0abd644793a70ef2170533370dab26db2f7b6b2cf6a94f10ec0ee69738e24625`
- HEAD `package.json` SHA-256 is `1c865e80a1330daa0ef139df22c5b76b87d40d7bc5a0fee3959b5efe726fec65`
- HEAD and working-tree `package-lock.json` SHA-256 are both `4b229baf27abfefdbab32992d79a3ccda0e78e8ecc95dcbeb2ecd5b74f475c96`
- Among the 32 tracked files, only `scripts/verify-contract.mjs` and `package.json` differ from HEAD
- The git index still records the HEAD blob IDs for those two files; the working-tree changes are unstaged
- Existing schema and preflight tests match the hashes recorded in the BL-01 verification report and match HEAD
- No tests were run in this review
- No Git write operation was performed

---

## 3. Seven-location test coverage matrix

The nested test is:

`AC-E2-D02-02 nested unapproved E2 keywords in schema locations are detected before DNS and HTTP`

It uses Draft 2020-12 and unapproved `$recursiveRef`.

| Location | Present in test | `unapproved` contains `$recursiveRef` | `recognizedApproved` empty | `NOT_RUN / AJV_COMPILE` | `networkAttempted` false | DNS 0 | HTTP 0 |
|---|---|---|---|---|---|---|---|
| `allOf` | Yes | Asserted | Asserted | Asserted | Asserted | Asserted | Asserted |
| `oneOf` | Yes | Asserted | Asserted | Asserted | Asserted | Asserted | Asserted |
| `items` | Yes | Asserted | Asserted | Asserted | Asserted | Asserted | Asserted |
| `prefixItems` | Yes | Asserted | Asserted | Asserted | Asserted | Asserted | Asserted |
| `additionalProperties` | Yes | Asserted | Asserted | Asserted | Asserted | Asserted | Asserted |
| `dependentSchemas` | Yes | Asserted | Asserted | Asserted | Asserted | Asserted | Asserted |
| `unevaluatedProperties` | Yes | Asserted | Asserted | Asserted | Asserted | Asserted | Asserted |

The nested report's location table matches the test source.

Coverage limitation: the nested cases use one supported draft and one unapproved keyword. They verify location traversal, not every draft/keyword pair.

This review inspected the assertions. It did not re-execute them.

---

## 4. Ordinary-data regression assessment

Two ordinary-data tests are present.

### 4.1 Existing BL-06 data test

`AC-E2-D02-05 keyword-like names in examples, annotations, and ordinary data remain data`

Covers:

- `examples` on Draft 2020-12 and Draft-07
- `default` on Draft 2019-09
- `const` under a property schema
- property names `$dynamicRef` and `$recursiveAnchor`

Each case asserts `PASS`, contract `READY`, and empty `recognizedApproved` / `unapproved`.

### 4.2 Supplemental ordinary-data test

`AC-E2-D02-05 ordinary-data keyword-like names are not classified as schema keywords`

Covers the three requested representative cases:

- property value under `const`
- object inside `examples`
- property names `$dynamicRef` and `$recursiveRef`

Each case asserts `PASS`, contract `READY`, and empty E2 classification.

Assessment:

- The required ordinary-data cases are present.
- Successful validation behavior is asserted.
- False E2 classification is asserted as empty.
- These success-path tests do not assert DNS 0 / HTTP 0. That is consistent with a `PASS` path that contacts the mocked target API after schema `READY`.
- The supplemental ordinary-data test overlaps the earlier D02-05 test. The overlap is redundant rather than contradictory.

This review inspected the assertions. It did not re-execute them.

---

## 5. Implementation consistency findings

### 5.1 Schema traversal

`collectE2Constructs()` walks schema locations only.

| Requested location | Implementation handling |
|---|---|
| `allOf` | `SCHEMA_ARRAY_KEYWORDS` |
| `oneOf` | `SCHEMA_ARRAY_KEYWORDS` |
| `items` | `SCHEMA_VALUE_KEYWORDS`; object or array values are enqueued |
| `prefixItems` | `SCHEMA_ARRAY_KEYWORDS` |
| `additionalProperties` | `SCHEMA_VALUE_KEYWORDS` |
| `dependentSchemas` | `SCHEMA_MAP_KEYWORDS` |
| `unevaluatedProperties` | `SCHEMA_VALUE_KEYWORDS` |

The seven nested test locations are handled by the current traversal. The schema-location sets themselves were already present at HEAD for E1 TD-01 isolation. BL-06 reused those sets for compatibility classification.

### 5.2 Ordinary data

`examples`, `default`, and `const` are not in the schema-location sets. Property names under `properties` are not treated as schema keywords; only nested schema values are walked. This matches the ordinary-data tests.

### 5.3 Approved combinations

`APPROVED_E2_KEYWORDS` is:

- Draft-2020-12: `$dynamicRef`, `$dynamicAnchor`
- Draft-2019-09: `$recursiveRef`, `$recursiveAnchor`

Draft-07 has no approved set, so any of the four keywords is unapproved. Existing BL-06 recognition tests assert the approved pairs. Approved keywords remain fail-closed under TD-01.

### 5.4 Unsupported-draft precedence

`prepareSchema()` returns `UNSUPPORTED_DRAFT` before external-`$ref` checking and before E2 compatibility classification. The BL-06 unsupported-draft test asserts this precedence.

### 5.5 Unapproved combinations before DNS and HTTP

Unapproved E2 combinations return `AJV_COMPILE` inside `prepareSchema()`. `verifyContract()` returns `NOT_RUN` with `networkAttempted: false` whenever contract status is not `READY`, before `evaluateTarget()`. The nested and unapproved-combination tests assert DNS 0 and HTTP 0.

### 5.6 TD-01

After unapproved rejection, `supportsE2Isolation(draft) && hasE2Construct(schema)` still returns `AJV_COMPILE`. The TD-01 preservation test remains in the BL-06 file. Production source registers `$anchor` only. It does not register `$dynamicRef` or `$recursiveRef`.

### 5.7 Compilation and strict mode

Compilers are still constructed with `{ strict: true, allErrors: true }`. Compilation remains synchronous `ajv.compile()`. Production source contains neither `loadSchema` nor `compileAsync`. HEAD source also lacked those identifiers.

### 5.8 `$ref` handling

Working-tree `hasExternalRef()` is identical to the HEAD function. It still inspects `$ref` only and still stops at `depth > 40`. External `$ref` rejection still occurs before E2 compatibility classification.

### 5.9 Discrepancies

No discrepancy was found between the nested test assertions and the current production traversal or fail-closed path.

Observed report differences that are not production defects:

- The implementation report records the pre-follow-up counts 8 / 86 / 309.
- The nested report records the post-follow-up counts 10 / 88 / 311.
- Those counts are consistent with two later tests being added.
- The implementation report verdict is `PASS`. The nested report verdict is `PASS WITH LIMITATIONS`.
- `AC-E2-D02-01` approved wording says the drafts "support" the approved keywords. The implementation recognizes those pairs and still fail-closes them under TD-01. The implementation report discloses that resolution is not enabled.

`formatReport()` is identical to HEAD and still does not print `e2Compatibility`.

---

## 6. Test-result evidence assessment

This review did not run tests.

| Reported result | Where documented | Independently re-executed in this review | Standalone execution log found |
|---|---|---|---|
| Focused: 10 passed, 0 failed, 0 skipped | Nested report §4.1 | No | No |
| Regression: 88 passed, 0 failed, 0 skipped | Nested report §4.2 | No | No |
| Full suite: 311 total, 310 passed, 0 failed, 1 skipped | Nested report §4.3 | No | No |
| Skipped test is `T-C-02-09` | Nested report §4.3; implementation report §6.3 | No | No BL-06 log; earlier BL-01 log records the same skip identity on a 301-test suite |

The nested report documents the four requested result lines consistently.

The implementation report documents earlier counts from before the nested tests existed. That earlier report is a prior snapshot.

Available related artifacts that are not BL-06 execution logs:

- `/tmp/e2-bl06-demo/` contains the five demonstration input schemas named in the implementation report. No corresponding stdout/stderr capture was found beside those inputs.
- `/tmp/e2-bl01-evidence/full-suite.stdout` records `ℹ tests 301`, `ℹ pass 300`, `ℹ fail 0`, `ℹ skipped 1`. That is BL-01 baseline evidence, not the reported BL-06 suite of 311 tests.
- Agent transcripts for this session store tool invocations. They do not contain the runner summary lines `ℹ tests 10`, `ℹ pass 88`, or `ℹ pass 310`.

Because this review was not authorized to re-run tests, and because no BL-06 execution log was found, the pass counts are treated as documented claims, not as newly verified execution results.

The current test file contains 10 `test(...)` cases, which matches the nested report's focused count of 10. That is source-count evidence, not execution evidence.

The current `package.json` `npm test` command includes the BL-06 file in addition to the 17 files present at HEAD. A 311-test full suite is therefore a plausible count relative to the BL-01 301-test baseline plus 10 BL-06 tests. Plausibility is not execution evidence.

---

## 7. Scope and governance assessment

| Question | Finding |
|---|---|
| Only authorized BL-06 files changed | Tracked working-tree differences from HEAD are `scripts/verify-contract.mjs` and `package.json`. The new untracked BL-06 files are `tests/e2-bl-06-compatibility.test.mjs`, the implementation report, and the nested-coverage report. Other untracked files are earlier planning, audit, Gate, and BL-01 records. |
| Production source and package manifests unchanged in the supplemental follow-up | Current hashes of `scripts/verify-contract.mjs`, `package.json`, and `package-lock.json` match the hashes recorded in the nested report as unchanged during that follow-up. |
| Git operations | This review performed none. HEAD remains `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f`. The index still matches HEAD. BL-06 tracked changes are unstaged. |
| Functionality outside BL-06 | Working-tree source adds compatibility classification and `e2Compatibility` on the contract object. `$dynamicRef` / `$recursiveRef` resolution was not introduced. No new public error code was added. CLI format remains unchanged from HEAD. |
| Supplemental evidence claims Gate E acceptance | No. The nested report states that it is not Gate E acceptance. |

`package.json` differs from HEAD only by appending `tests/e2-bl-06-compatibility.test.mjs` to `npm test`. Dependencies remain `ajv` `8.20.0`. Lockfile AJV remains `8.20.0`.

This review created only `E2-BL-06-FINAL-GATE-E-EVIDENCE-REVIEW-001.md`.

---

## 8. Limitations and unresolved issues

- This review did not re-run tests.
- Standalone execution logs for the reported BL-06 runs were not found.
- `AC-E2-D02-01` is implemented as recognition. Approved E2 keywords still fail closed under TD-01. Actual resolution remains later work.
- Nested coverage uses Draft 2020-12 and `$recursiveRef` only.
- Tests and demonstrations used mocked DNS/HTTP.
- `T-C-02-09` remains a documented skip on this host. SKIPPED is not PASS.
- Physical approved Gate A proposal remains unrecovered.
- `AC-E-09-07` remains `PARTIAL`.
- BL-06 source, tests, and reports are not committed.
- CLI output does not print `e2Compatibility`; recognition is observable through `verifyContract()`.
- The requested implementation-report filename was not present; the actual report filename was used.
- Demonstration input files exist under `/tmp/e2-bl06-demo/`. Captured demonstration output was not found there.

No production defect was identified by source and test inspection.

---

## 9. Recommendation

Recommendation: the Product Owner may proceed to a Gate E decision for E2-BL-06 with the limitations above.

This review recommends acceptance consideration only for the BL-06 compatibility boundary. BL-06 delivers recognition and fail-closed enforcement of the approved draft/keyword pairs. `$dynamicRef` and `$recursiveRef` resolution remain later work. TD-01 remains in force.

If the Product Owner requires independently re-executed test logs before Gate E, those runs should be authorized separately.

---

## 10. Review is not acceptance

This review does not constitute Product Owner Gate E acceptance.

It does not authorize the next backlog item.

It does not authorize Git operations.

**Verdict: `READY WITH LIMITATIONS`**
