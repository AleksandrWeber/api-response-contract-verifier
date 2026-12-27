# E2-BL-06-FINAL-GATE-E-PO-READINESS-ASSESSMENT-001

**Task type:** Read-only E2-BL-06 final Gate E readiness assessment  
**Date:** 2026-12-27  
**Repository:** `/private/tmp/agensi-api-response-contract-verifier-skill`  
**Branch observed:** `feature/increment-e2`  
**HEAD observed:** `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f`

This assessment inspects implementation, tests, raw execution logs, and CLI/API demonstration evidence. It does not constitute Product Owner Gate E acceptance. It does not authorize the next backlog item.

---

## 1. Overall verdict

**`READY WITH LIMITATIONS`**

The current BL-06 compatibility boundary is implemented, covered by preserved automated-test logs, and demonstrated through the CLI and `verifyContract()`. TD-01 remains active. Actual `$dynamicRef` / `$recursiveRef` resolution is not implemented.

The Product Owner may proceed to a Gate E decision for E2-BL-06 with the limitations in this assessment.

---

## 2. Executive summary

E2-BL-06 adds an explicit draft/keyword compatibility matrix:

- Draft-2020-12 approved: `$dynamicRef`, `$dynamicAnchor`
- Draft-2019-09 approved: `$recursiveRef`, `$recursiveAnchor`
- Draft-07 approved: none of the four E2 keywords

Unapproved combinations fail closed as `NOT_RUN / AJV_COMPILE` before DNS and HTTP. Unsupported declared drafts retain `UNSUPPORTED_DRAFT` precedence. Ordinary data is not classified as schema keywords. Strict mode and synchronous compilation remain in place.

Approved combinations are recognized on `contract.e2Compatibility`. Recognition does not enable execution. TD-01 still returns `NOT_RUN / AJV_COMPILE`.

The earlier Gate E evidence review recorded `READY WITH LIMITATIONS` in part because standalone BL-06 execution logs were then absent. Those logs now exist. This assessment verified the six raw logs, their hashes, the demonstration files, and the current source.

No evidence contradiction requiring a stop was found. No scope violation was found.

---

## 3. AC-by-AC assessment matrix

Approved wording, as recorded in the implementation report from the hash-matched Gate A reconstruction:

| AC | Approved criterion |
|---|---|
| `AC-E2-D02-01` | Draft-2020-12 supports `$dynamicRef` and `$dynamicAnchor`. Draft-2019-09 supports `$recursiveRef` and `$recursiveAnchor`. |
| `AC-E2-D02-02` | An unapproved E2 keyword/draft combination on an otherwise supported draft produces `NOT_RUN` / `AJV_COMPILE` before DNS and HTTP. |
| `AC-E2-D02-03` | An unsupported declared schema draft retains precedence and produces `NOT_RUN` / `UNSUPPORTED_DRAFT` before DNS and HTTP. |
| `AC-E2-D02-04` | Draft-07 fallback behavior remains unchanged. Draft-07 does not gain support for the four E2 keywords. |
| `AC-E2-D02-05` | Keyword-like names in `examples`, annotation locations, or ordinary data locations remain data and are not interpreted as schema reference keywords. |
| `AC-E2-D02-06` | AJV strict mode remains enabled. Strict mode alone is not treated as enforcement of the approved E2 keyword/draft combinations. |

Physical Gate A original remains unrecovered. AC wording is taken from the reconstruction cited by the implementation report.

### 3.1 `AC-E2-D02-01`

**Assessment: `PARTIAL`**

Implementation evidence: `APPROVED_E2_KEYWORDS` and `classifyE2Compatibility()` recognize the approved pairs. `prepareSchema()` still fail-closes remaining E2 constructs under TD-01. Production source does not register `$dynamicRef` or `$recursiveRef`.

Automated test evidence: focused log records both D02-01 recognition tests as passed. Those tests assert recognition and then `AJV_COMPILE`.

Demonstration evidence: API results show Draft-2020-12 `$dynamicRef`/`$dynamicAnchor` and Draft-2019-09 `$recursiveRef`/`$recursiveAnchor` in `recognizedApproved`, with `unapproved` empty, result `NOT_RUN / AJV_COMPILE`, DNS 0, HTTP 0.

Remaining limitation: recognition is not actual reference resolution. The approved wording says the drafts "support" those keywords. BL-06 delivered compatibility recognition. Resolution remains later work for E2-BL-03 and E2-BL-04. This assessment does not treat recognition as resolution.

### 3.2 `AC-E2-D02-02`

**Assessment: `PASS`**

Implementation evidence: unapproved combinations return `AJV_COMPILE` before compilation. `verifyContract()` returns `NOT_RUN` with `networkAttempted: false` when contract status is not `READY`.

Automated test evidence: focused log records the unapproved-combination test and the nested-location test as passed. Nested tests cover `allOf`, `oneOf`, `items`, `prefixItems`, `additionalProperties`, `dependentSchemas`, and `unevaluatedProperties`.

Demonstration evidence: CLI Draft-2020-12 `$recursiveRef` produced `NOT_RUN / AJV_COMPILE`, `Network attempt: no`, DNS 0, HTTP 0. API Draft-2020-12 `$recursiveRef` and Draft-2019-09 `$dynamicRef` were classified `unapproved` with the same fail-closed result.

Remaining limitation: nested tests use Draft-2020-12 and `$recursiveRef`. Demonstrations used mocked DNS/HTTP.

### 3.3 `AC-E2-D02-03`

**Assessment: `PASS`**

Implementation evidence: unsupported declared draft returns before external-`$ref` checking and before E2 classification.

Automated test evidence: focused log records the unsupported-draft precedence test as passed. That test includes `$dynamicRef` and `$recursiveRef`.

Demonstration evidence: CLI unsupported draft produced `NOT_RUN / UNSUPPORTED_DRAFT`, `Network attempt: no`, DNS 0, HTTP 0.

Remaining limitation: demonstration used mocked transport. The CLI demonstration schema did not itself include E2 keywords; the automated test did.

### 3.4 `AC-E2-D02-04`

**Assessment: `PASS`**

Implementation evidence: omitted `$schema` still falls back to Draft-07. Draft-07 has an empty approved set.

Automated test evidence: focused log records the Draft-07 fallback test as passed. Regression log records `T-E-01` as passed.

Demonstration evidence: CLI omitted `$schema` normal schema produced `PASS`. CLI omitted `$schema` with `$dynamicRef` produced `NOT_RUN / AJV_COMPILE`, DNS 0, HTTP 0.

Remaining limitation: demonstrations used mocked transport.

### 3.5 `AC-E2-D02-05`

**Assessment: `PASS`**

Implementation evidence: `collectE2Constructs()` walks schema locations only. `examples`, `default`, and `const` are not schema-location keywords.

Automated test evidence: focused log records both ordinary-data tests as passed, covering `examples`, `default`, `const`, and keyword-like property names.

Demonstration evidence: CLI schema with keyword-like names in `examples` produced `PASS`.

Remaining limitation: the CLI demonstration covers `examples` only. `const` and property-name cases are covered by automated tests.

### 3.6 `AC-E2-D02-06`

**Assessment: `PASS`**

Implementation evidence: compilers are constructed with `{ strict: true, allErrors: true }`. Explicit `classifyE2Compatibility()` rejects unapproved combinations, including on Draft-07, independently of AJV strict mode.

Automated test evidence: focused log records the strict-mode test as passed. Full-suite log records `T-E-15` as passed. The strict-mode test inspects source for `strict: true`, absence of `loadSchema` / `compileAsync`, and presence of the explicit matrix.

Demonstration evidence: fail-closed CLI/API results are consistent with explicit enforcement. CLI text does not display strict-mode configuration.

Remaining limitation: D02-06 is established primarily by source inspection and automated tests.

---

## 4. Implementation and security-boundary review

Current source hash: `ad67515d0235a099e04f1941fcbd4701af895abddbf94bbd56c77e303257dbd6`

| Check | Finding |
|---|---|
| Approved matrix | Implemented as recorded above |
| Draft-07 fallback | Omitted `$schema` still becomes Draft-07 with `DRAFT_NOT_DECLARED` |
| Unsupported-draft precedence | Checked before `$ref` and E2 classification |
| Ordinary data | Non-schema locations are not walked as schema |
| Strict mode | `{ strict: true, allErrors: true }` |
| Synchronous compilation | `ajv.compile()` remains in use |
| `loadSchema` / `compileAsync` | Absent from production source |
| TD-01 | `supportsE2Isolation(draft) && hasE2Construct(schema)` still returns `AJV_COMPILE` |
| E2 resolution | Not implemented; `$dynamicRef` / `$recursiveRef` are not registered with AJV |
| `$ref` behavior | Working-tree `hasExternalRef()` is identical to HEAD; still `$ref` only; still stops at `depth > 40` |
| CLI format | `formatReport()` is identical to HEAD and does not print `e2Compatibility` |
| AJV | Installed and lockfile version `8.20.0` |

Processing order in `prepareSchema()` remains:

1. Unsupported declared draft → `UNSUPPORTED_DRAFT`
2. External `$ref` → `EXTERNAL_REF`
3. Unapproved E2 combination → `AJV_COMPILE`
4. TD-01 isolation of remaining E2 constructs → `AJV_COMPILE`
5. Synchronous compile

Tracked working-tree changes from HEAD are `scripts/verify-contract.mjs` and `package.json`. `package.json` differs from HEAD only by adding `tests/e2-bl-06-compatibility.test.mjs` to `npm test`. `package-lock.json` matches HEAD. Existing `tests/schema.test.mjs` and `tests/preflight.test.mjs` match HEAD.

---

## 5. Test execution evidence audit

The six raw logs were read. Their SHA-256 hashes match `E2-BL-06-TEST-REEXECUTION-REPORT-001.md`.

| Log | SHA-256 | Bytes | Hash matches report |
|---|---|---|---|
| `focused.stdout.log` | `2ef3da92cf0074cae738a45360c96c65788f877c8e461c3ea7e4bb2890d31ac3` | 1507 | Yes |
| `focused.stderr.log` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | 0 | Yes |
| `regression.stdout.log` | `2cdbb7e473fc1e5d3717553f07c1c7841d9299c8bb300df767b893900383fbb4` | 9720 | Yes |
| `regression.stderr.log` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | 0 | Yes |
| `full-suite.stdout.log` | `a1259aecb2f10a9d7c40fbe705940bfaff67e5a933a9d3792c874b9f623058c4` | 30939 | Yes |
| `full-suite.stderr.log` | `8d7492de11bb27bb8c19f0821fab03e25d052f80007ca1c287e96ba3907457fd` | 95 | Yes |

Observed runner summaries:

| Run | tests | pass | fail | skipped | cancelled | todo |
|---|---|---|---|---|---|---|
| Focused | 10 | 10 | 0 | 0 | 0 | 0 |
| Regression | 88 | 88 | 0 | 0 | 0 | 0 |
| Full suite | 311 | 310 | 0 | 1 | 0 | 0 |

These counts match the expected results and the re-execution report.

Focused stdout lists all 10 BL-06 tests as passed, including nested-location and ordinary-data tests.

Full-suite stdout begins with the `npm test` expansion that includes `tests/e2-bl-06-compatibility.test.mjs`. Focused and regression logs do not themselves contain the command line. The re-execution report records those commands.

The raw test logs do not contain numeric process exit codes. The re-execution report records exit code `0` for all three runs. The preserved summaries show `fail 0` and completed runner totals, which is consistent with successful completion. This assessment independently verified the log contents and hashes. It did not re-execute the tests.

Skipped test, from full-suite stdout:

```text
﹣ T-C-02-09 case-mismatched expected filename rejected on a case-sensitive filesystem (0.570417ms) # filesystem does not distinguish case
```

`T-C-02-09` remains SKIPPED. SKIPPED is not PASS.

Full-suite stderr contains the npm `devdir` warning. Focused and regression stderr files are empty.

The earlier nested report's counts of 10 / 88 / 311 are now supported by these preserved logs. The implementation report's earlier counts of 8 / 86 / 309 remain a prior snapshot from before the nested tests were added.

---

## 6. CLI/API demonstration audit

Demonstration files were read. Every demonstration-file hash listed in `E2-BL-06-FINAL-CLI-API-DEMONSTRATION-REPORT-001.md` matches the current file.

CLI stdout observations:

| Case | Final result | Error code | Network attempt | DNS | HTTP |
|---|---|---|---|---|---|
| Draft-07 fallback, omitted `$schema` | `PASS` | none | `yes` | 1 | 1 |
| Unsupported declared draft | `NOT_RUN` | `UNSUPPORTED_DRAFT` | `no` | 0 | 0 |
| Unapproved Draft-2020-12 `$recursiveRef` | `NOT_RUN` | `AJV_COMPILE` | `no` | 0 | 0 |
| Approved Draft-2020-12 `$dynamicRef` | `NOT_RUN` | `AJV_COMPILE` | `no` | 0 | 0 |
| Draft-07 fallback with `$dynamicRef` | `NOT_RUN` | `AJV_COMPILE` | `no` | 0 | 0 |
| Keyword-like names in `examples` | `PASS` | none | `yes` | 1 | 1 |

The Draft-07 `PASS` cases contacted the mocked target after schema `READY`. Fail-closed E2 and unsupported-draft cases recorded DNS 0 and HTTP 0.

API observations from `api-demo-results.json`:

| Combination | `recognizedApproved` | `unapproved` | Result | DNS | HTTP |
|---|---|---|---|---|---|
| 2020-12 `$dynamicRef` | `$dynamicRef`, `$dynamicAnchor` | empty | `NOT_RUN / AJV_COMPILE` | 0 | 0 |
| 2020-12 `$recursiveRef` | empty | `$recursiveRef` | `NOT_RUN / AJV_COMPILE` | 0 | 0 |
| 2019-09 `$recursiveRef` | `$recursiveRef`, `$recursiveAnchor` | empty | `NOT_RUN / AJV_COMPILE` | 0 | 0 |
| 2019-09 `$dynamicRef` | empty | `$dynamicRef` | `NOT_RUN / AJV_COMPILE` | 0 | 0 |

TD-01 remains active: approved combinations were recognized and still failed closed before DNS and HTTP.

The CLI does not expose `e2Compatibility`. `formatReport()` does not print that field. CLI stdout for the unapproved and approved E2 cases is identical. Recognition is an API observation.

Commands used the mock preload and `https://api.example.com/resource`. No real external target API traffic is evidenced.

Command exit codes are recorded in `execution-commands-and-exit-codes.txt`: CLI `PASS` cases `0`, CLI fail-closed cases `2`, API harness `0`. Those recorded codes match the CLI contract (`PASS` → 0, `NOT_RUN` → 2).

---

## 7. Repository state and scope audit

Inspected without Git CLI and without modifying the repository.

| Item | Observed |
|---|---|
| Branch | `feature/increment-e2` |
| HEAD | `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f` |
| Index entries | 32, all stage 0 |
| Staged changes | None. Index blob IDs still match HEAD for tracked files |
| Unstaged tracked modifications | `scripts/verify-contract.mjs`, `package.json` |
| Untracked BL-06 implementation/test file | `tests/e2-bl-06-compatibility.test.mjs` |
| Untracked BL-06 reports and evidence | implementation report, nested report, Gate E evidence review, re-execution report, demonstration report, `E2-BL-06-EXECUTION-EVIDENCE/`, `E2-BL-06-FINAL-DEMO-EVIDENCE/` |
| `scripts/verify-contract.mjs` | `ad67515d0235a099e04f1941fcbd4701af895abddbf94bbd56c77e303257dbd6` |
| `package.json` | `79c0a9ded81af71a6d945a245244703cb810f92f060ee9b28f4299e87155a1b5` |
| `package-lock.json` | `4b229baf27abfefdbab32992d79a3ccda0e78e8ecc95dcbeb2ecd5b74f475c96` |
| `tests/e2-bl-06-compatibility.test.mjs` | `f178ccaeca21c7d9a5cb0558b57e680986d59fd5746f7ee699eebefa5e20ccee` |

HEAD reflog shows the branch remaining at `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f`. No later commit is present.

Scope remains BL-06: compatibility classification, tests, reports, and evidence. No `$dynamicRef` / `$recursiveRef` resolution, no TD-01 retirement, and no new public error code were introduced.

This assessment performed no Git operations and created only this report.

---

## 8. Complete limitations and unresolved items

- `AC-E2-D02-01` is recognition, not actual E2 reference resolution.
- TD-01 still blocks approved E2 execution.
- `T-C-02-09` was skipped on this host. SKIPPED is not PASS.
- Tests and demonstrations used mocked DNS/HTTP.
- CLI does not print `e2Compatibility`.
- Nested coverage uses Draft-2020-12 and `$recursiveRef`.
- Raw test logs do not contain numeric process exit codes; the re-execution report records exit code `0`.
- Physical approved Gate A proposal remains unrecovered.
- `AC-E-09-07` remains `PARTIAL` from earlier increments.
- BL-06 source, tests, reports, and evidence are uncommitted.
- npm printed `Unknown env config "devdir"` on the full-suite run.
- This assessment is not Gate E acceptance.

No production defect was identified. No missing required evidence file was found. No contradiction with the preserved logs or demonstration files was found.

---

## 9. Recommendation to the Product Owner

Recommendation: proceed to a Gate E decision for E2-BL-06 with the limitations above.

Accept BL-06, if accepted, as the draft/keyword compatibility boundary only. Do not treat BL-06 as delivery of `$dynamicRef` or `$recursiveRef` resolution. Do not retire TD-01 on the basis of this increment.

This assessment does not accept Gate E. It does not authorize E2-BL-07 or any later backlog item.

---

## 10. SHA-256 hashes

### 10.1 Current implementation and tests

| Path | SHA-256 |
|---|---|
| `scripts/verify-contract.mjs` | `ad67515d0235a099e04f1941fcbd4701af895abddbf94bbd56c77e303257dbd6` |
| `tests/e2-bl-06-compatibility.test.mjs` | `f178ccaeca21c7d9a5cb0558b57e680986d59fd5746f7ee699eebefa5e20ccee` |
| `package.json` | `79c0a9ded81af71a6d945a245244703cb810f92f060ee9b28f4299e87155a1b5` |
| `package-lock.json` | `4b229baf27abfefdbab32992d79a3ccda0e78e8ecc95dcbeb2ecd5b74f475c96` |

### 10.2 Reports

| Path | SHA-256 |
|---|---|
| `E2-BL-06-DRAFT-KEYWORD-COMPATIBILITY-IMPLEMENTATION-001.md` | `dbb6bff7fb015386af666ede3f7be7bb035760c4e164e0406f9fac9be9bd2295` |
| `E2-BL-06-NESTED-SCHEMA-LOCATION-TEST-COVERAGE-001.md` | `a6381f6bfeed8ab6a590d4d8227e29e957605d5ddc09a313620b0842a02c579d` |
| `E2-BL-06-FINAL-GATE-E-EVIDENCE-REVIEW-001.md` | `8282d600b6f8eecf57444ec598383c1ace0d3abe816417b1aeb48df453c1e139` |
| `E2-BL-06-TEST-REEXECUTION-REPORT-001.md` | `dd3bb9b5aa1127914ab3567cd18caed55ccb756b6e70754272222ffb290aa4fc` |
| `E2-BL-06-FINAL-CLI-API-DEMONSTRATION-REPORT-001.md` | `14216e6b4a0f21c84f5ec292696eaa4aa568f4771569a77b99b2b40e7d67ce0f` |

### 10.3 Raw test logs

| Path | SHA-256 |
|---|---|
| `E2-BL-06-EXECUTION-EVIDENCE/focused.stdout.log` | `2ef3da92cf0074cae738a45360c96c65788f877c8e461c3ea7e4bb2890d31ac3` |
| `E2-BL-06-EXECUTION-EVIDENCE/focused.stderr.log` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `E2-BL-06-EXECUTION-EVIDENCE/regression.stdout.log` | `2cdbb7e473fc1e5d3717553f07c1c7841d9299c8bb300df767b893900383fbb4` |
| `E2-BL-06-EXECUTION-EVIDENCE/regression.stderr.log` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `E2-BL-06-EXECUTION-EVIDENCE/full-suite.stdout.log` | `a1259aecb2f10a9d7c40fbe705940bfaff67e5a933a9d3792c874b9f623058c4` |
| `E2-BL-06-EXECUTION-EVIDENCE/full-suite.stderr.log` | `8d7492de11bb27bb8c19f0821fab03e25d052f80007ca1c287e96ba3907457fd` |

### 10.4 Demonstration evidence

| Path | SHA-256 |
|---|---|
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/inputs/01-draft07-fallback-valid.json` | `ee554d58b8aae9d59d2538b2511f33cab1e5bcc5cd28e9f028ac3ecb66fedfe6` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/inputs/02-unsupported-declared-draft.json` | `23f817cadca83b3ac08fac474ecd8502eb5766077b76025b6729239537d4db25` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/inputs/03-unapproved-2020-recursiveRef.json` | `7aa8ff47894aa6f476e3b33ff9163bbd813b073b6f54999f2f2bd66cc6c06ba7` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/inputs/04-approved-2020-dynamicRef.json` | `891e2374239e4b98889165e36d0f85466d14859d276f98c5057b08020e320200` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/inputs/05-draft07-fallback-dynamicRef.json` | `62b3ce4f1377512a3c6634687e87fb08a6ab90aca0b5b331c0b5ca01a3147c5c` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/inputs/06-examples-keyword-like-data.json` | `08fcf27b6a4206145bbf20b7c9b180947d5c2ab21908fc19eb46d454857ffc29` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/01-draft07-fallback-valid.stdout.log` | `44cb86c1dc6999218f96fa5f8be7df2e8c5a156f063a0b61c14662ff5100f911` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/01-draft07-fallback-valid.stderr.log` | `f430fe2512d606324ef5c7d1d506dfab11fdb3ca010f35c3bd046ff5d6b9b32e` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/01-draft07-fallback-valid.counters.json` | `3960b2d419327b3694644d98066e72e47a6e7fa9d1c4f719d2a14b833bc40e1b` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/02-unsupported-declared-draft.stdout.log` | `5c06a089c3eda4cacbe31848122a46ff8f3b28170d28df86702880cf59ad8634` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/02-unsupported-declared-draft.stderr.log` | `a1fec463761c315b77c7d5aa7cc48075c8d174768af7101caa289c50adf31c25` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/02-unsupported-declared-draft.counters.json` | `00990c368d4e7a56c6e954f9d2238eaf266dec7bd6d86496662edb3892e21ec5` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/03-unapproved-2020-recursiveRef.stdout.log` | `ec6bcfe05cf4fb19974a67efd0d9edcc98ff2e23dcddc2bbd18790a473829edd` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/03-unapproved-2020-recursiveRef.stderr.log` | `6fd71b4dd62fb8211490c11cc878a7cc69246a94b24dc478cc782cbd4a4a7b66` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/03-unapproved-2020-recursiveRef.counters.json` | `00990c368d4e7a56c6e954f9d2238eaf266dec7bd6d86496662edb3892e21ec5` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/04-approved-2020-dynamicRef.stdout.log` | `ec6bcfe05cf4fb19974a67efd0d9edcc98ff2e23dcddc2bbd18790a473829edd` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/04-approved-2020-dynamicRef.stderr.log` | `ae8d2d1ddbc404a14cdac406e62a8c86c374b045f791d939610782e75507b5c1` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/04-approved-2020-dynamicRef.counters.json` | `00990c368d4e7a56c6e954f9d2238eaf266dec7bd6d86496662edb3892e21ec5` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/05-draft07-fallback-dynamicRef.stdout.log` | `ec6bcfe05cf4fb19974a67efd0d9edcc98ff2e23dcddc2bbd18790a473829edd` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/05-draft07-fallback-dynamicRef.stderr.log` | `e240748b966f4716f5b6c2c8b65dc9d0013a9c6d2536dd25a94b3d952b8c5d3b` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/05-draft07-fallback-dynamicRef.counters.json` | `00990c368d4e7a56c6e954f9d2238eaf266dec7bd6d86496662edb3892e21ec5` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/06-examples-keyword-like-data.stdout.log` | `44cb86c1dc6999218f96fa5f8be7df2e8c5a156f063a0b61c14662ff5100f911` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/06-examples-keyword-like-data.stderr.log` | `268cf962d679cca76c572d5ae8db18246265c4488b2a98dfe82da71138278f41` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/cli/outputs/06-examples-keyword-like-data.counters.json` | `3960b2d419327b3694644d98066e72e47a6e7fa9d1c4f719d2a14b833bc40e1b` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/api/inputs/01-2020-dynamicRef-approved.json` | `891e2374239e4b98889165e36d0f85466d14859d276f98c5057b08020e320200` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/api/inputs/02-2020-recursiveRef-unapproved.json` | `7aa8ff47894aa6f476e3b33ff9163bbd813b073b6f54999f2f2bd66cc6c06ba7` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/api/inputs/03-2019-recursiveRef-approved.json` | `034d1faea944759a54897a7098e010fc04251eab56f32cf666a748459972d4b3` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/api/inputs/04-2019-dynamicRef-unapproved.json` | `f5a6ebbe07b485eb92b1f4d4ce30027d8f74bb53e5643710241ab8a3d021b1f8` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/api/outputs/api-demo-results.json` | `eede7f0e347636812108b6c650010a86291d3566519a0a998ad9d988b02f5639` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/api/outputs/api-demo.stdout.log` | `eede7f0e347636812108b6c650010a86291d3566519a0a998ad9d988b02f5639` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/api/outputs/api-demo.stderr.log` | `5576a263aa46c60f83418032ebaf6cc67725eab13db3ca4757272ae0808cb2c2` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/execution-commands-and-exit-codes.txt` | `a27f89128fac9bc9785016887fdce8f1645759f41011141e7c282dab6280506b` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/harness/cli-counter-observer.mjs` | `9d3d5e7c690fa21ff9fc6992548ceefb13dee7b75136931d1031c87283f2c144` |
| `E2-BL-06-FINAL-DEMO-EVIDENCE/harness/run-api-demo.mjs` | `15af635e5d22171387412fce65ca6de27bb4a6c3eb29e2f0aa261081b35ebac6` |

### 10.5 Assessment report

SHA-256 of this assessment report before section 10.6 was added:

`61d342cffa29f9151605efe4366319fd7195ab8f716dab1d2e99073f1c7b15d0`

A file cannot contain the SHA-256 of its own final bytes. Section 10.6 records the digest of the report body through section 10.5.

### 10.6 Digest note

The delivered assessment file includes this digest note. The SHA-256 of the delivered file, including this note, is computed after write and stated with the assessment delivery.

**Verdict: `READY WITH LIMITATIONS`**

This assessment does not constitute Product Owner Gate E acceptance.
