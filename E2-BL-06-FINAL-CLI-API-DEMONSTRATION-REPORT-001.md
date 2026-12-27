# E2-BL-06-FINAL-CLI-API-DEMONSTRATION-REPORT-001

**Task type:** E2-BL-06 final CLI/API functional demonstration  
**Date:** 2026-12-27  
**Repository:** `/private/tmp/agensi-api-response-contract-verifier-skill`  
**Branch observed:** `feature/increment-e2`  
**HEAD observed:** `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f`

This report records CLI and programmatic API demonstrations of the current BL-06 compatibility behavior. It does not constitute Product Owner Gate E acceptance.

---

## 1. Verdict

**`PASS WITH LIMITATIONS`**

The required CLI and API demonstrations ran against the current implementation with mocked DNS/HTTP. Observed results match the authorized BL-06 boundary:

- Draft-07 fallback remains valid for a normal schema
- Unsupported declared drafts return `NOT_RUN / UNSUPPORTED_DRAFT`
- Unapproved E2 combinations return `NOT_RUN / AJV_COMPILE` before DNS and HTTP
- Approved E2 combinations are recognized by `verifyContract()` and remain blocked by TD-01 as `NOT_RUN / AJV_COMPILE`

The CLI does not print `e2Compatibility`. Recognition is observable through the programmatic API.

---

## 2. Preconditions

| Check | Observed value |
|---|---|
| Branch | `feature/increment-e2` |
| HEAD | `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f` |
| Staged changes | None. Index still records HEAD blob IDs |
| Unstaged working-tree differences from the index | `package.json`, `scripts/verify-contract.mjs` |
| AJV | `8.20.0` |
| `scripts/verify-contract.mjs` | `ad67515d0235a099e04f1941fcbd4701af895abddbf94bbd56c77e303257dbd6` |
| `tests/e2-bl-06-compatibility.test.mjs` | `f178ccaeca21c7d9a5cb0558b57e680986d59fd5746f7ee699eebefa5e20ccee` |
| `package.json` | `79c0a9ded81af71a6d945a245244703cb810f92f060ee9b28f4299e87155a1b5` |
| `package-lock.json` | `4b229baf27abfefdbab32992d79a3ccda0e78e8ecc95dcbeb2ecd5b74f475c96` |

These hashes match `E2-BL-06-FINAL-GATE-E-EVIDENCE-REVIEW-001.md` and `E2-BL-06-TEST-REEXECUTION-REPORT-001.md`.

Inspected before demonstration:

- CLI entry point: `scripts/verify-contract.mjs` `main()` / `formatReport()`
- Public API: exported `verifyContract()`
- Existing reports: implementation report, nested-coverage report, Gate E evidence review, test re-execution report

Git CLI was not invoked. Branch, HEAD, and staged state were read from `.git` files.

---

## 3. Demonstration method

No real external target API was contacted.

CLI demonstrations used the existing CLI script with the existing mock preload:

```text
node --experimental-test-module-mocks --import tests/helpers/cli-preload.mjs --import /tmp/e2-bl06-final-cli-api-demo/cli-counter-observer.mjs scripts/verify-contract.mjs https://api.example.com/resource <schema>
```

The counter observer is an external demonstration harness. It records mocked DNS/HTTP counts to a sidecar file. It does not change CLI stdout.

API demonstrations used an external harness that imports the exported `verifyContract()` and the existing mock module:

```text
node --experimental-test-module-mocks --import tests/helpers/register-mocks.mjs /tmp/e2-bl06-final-cli-api-demo/run-api-demo.mjs
```

Copies of those harness files are preserved under `E2-BL-06-FINAL-DEMO-EVIDENCE/harness/`.

CLI-visible fields are the `formatReport()` lines, including `Final result`, `Error code`, and `Network attempt`. DNS count and HTTP count are not CLI report fields. They were observed through mock counters.

---

## 4. CLI demonstration results

Target URL for every CLI case: `https://api.example.com/resource`

### 4.1 Required case: Draft-07 fallback remains valid

Input: `cli/inputs/01-draft07-fallback-valid.json`  
Omitted `$schema`.

| Item | Observed |
|---|---|
| Exit code | `0` |
| Contract status | `READY` |
| Final result | `PASS` |
| Error code | none |
| Network attempt | `yes` |
| Mock DNS count | `1` |
| Mock HTTP count | `1` |

The later mocked target request is target traffic after schema `READY`. This case demonstrates preserved Draft-07 fallback for a normal schema.

### 4.2 Required case: unsupported declared draft

Input: `cli/inputs/02-unsupported-declared-draft.json`

| Item | Observed |
|---|---|
| Exit code | `2` |
| Contract status | `UNSUPPORTED` |
| Final result | `NOT_RUN` |
| Error code | `UNSUPPORTED_DRAFT` |
| Network attempt | `no` |
| Mock DNS count | `0` |
| Mock HTTP count | `0` |

### 4.3 Required case: unapproved E2 combination

Input: `cli/inputs/03-unapproved-2020-recursiveRef.json`  
Draft 2020-12 with `$recursiveRef`.

| Item | Observed |
|---|---|
| Exit code | `2` |
| Contract status | `INVALID` |
| Final result | `NOT_RUN` |
| Error code | `AJV_COMPILE` |
| Network attempt | `no` |
| Mock DNS count | `0` |
| Mock HTTP count | `0` |

### 4.4 Required case: approved E2 combination blocked by TD-01

Input: `cli/inputs/04-approved-2020-dynamicRef.json`  
Draft 2020-12 with `$dynamicRef` and `$dynamicAnchor`.

| Item | Observed |
|---|---|
| Exit code | `2` |
| Contract status | `INVALID` |
| Final result | `NOT_RUN` |
| Error code | `AJV_COMPILE` |
| Network attempt | `no` |
| Mock DNS count | `0` |
| Mock HTTP count | `0` |

CLI stdout for this approved case is identical to the unapproved CLI case. The CLI does not print `recognizedApproved` or `unapproved`. Recognition of the approved pair is demonstrated by the API, not by CLI text.

### 4.5 Supplemental CLI cases

These cases support AC mapping. They are additional to the four required CLI demonstrations.

| Case | Input | Exit | Result | Network attempt | DNS | HTTP |
|---|---|---|---|---|---|---|
| Draft-07 fallback with `$dynamicRef` | `05-draft07-fallback-dynamicRef.json` | `2` | `NOT_RUN / AJV_COMPILE` | `no` | 0 | 0 |
| Keyword-like names in `examples` | `06-examples-keyword-like-data.json` | `0` | `PASS` | `yes` | 1 | 1 |

CLI stderr for every case contains only the Node experimental mock warning.

Complete commands and exit codes are in `E2-BL-06-FINAL-DEMO-EVIDENCE/execution-commands-and-exit-codes.txt`.

---

## 5. Programmatic API demonstration results

All four required combinations used `verifyContract()` with mocked DNS/HTTP.

| Case | `recognizedApproved` | `unapproved` | Contract status | Result | Error | `networkAttempted` | DNS | HTTP |
|---|---|---|---|---|---|---|---|---|
| Draft-2020-12 `$dynamicRef` | `["$dynamicRef", "$dynamicAnchor"]` | `[]` | `INVALID` | `NOT_RUN` | `AJV_COMPILE` | `false` | 0 | 0 |
| Draft-2020-12 `$recursiveRef` | `[]` | `["$recursiveRef"]` | `INVALID` | `NOT_RUN` | `AJV_COMPILE` | `false` | 0 | 0 |
| Draft-2019-09 `$recursiveRef` | `["$recursiveRef", "$recursiveAnchor"]` | `[]` | `INVALID` | `NOT_RUN` | `AJV_COMPILE` | `false` | 0 | 0 |
| Draft-2019-09 `$dynamicRef` | `[]` | `["$dynamicRef"]` | `INVALID` | `NOT_RUN` | `AJV_COMPILE` | `false` | 0 | 0 |

Approved combinations were recognized. Recognition did not enable execution. TD-01 still produced `NOT_RUN / AJV_COMPILE` with DNS 0 and HTTP 0.

Raw API output: `E2-BL-06-FINAL-DEMO-EVIDENCE/api/outputs/api-demo-results.json`

---

## 6. TD-01 confirmation

TD-01 remains active.

- Approved Draft-2020-12 `$dynamicRef` / `$dynamicAnchor` remained `NOT_RUN / AJV_COMPILE`
- Approved Draft-2019-09 `$recursiveRef` / `$recursiveAnchor` remained `NOT_RUN / AJV_COMPILE`
- DNS and HTTP counts remained 0 for those approved cases
- No `$dynamicRef` or `$recursiveRef` resolution was enabled
- Production source was not modified

The separately preserved focused test log still records:

`TD-01 still blocks approved E2 execution and keeps DNS and HTTP at zero`

---

## 7. CLI-visible behavior versus API fields

| Observation | CLI | `verifyContract()` |
|---|---|---|
| Final status | Yes, `Final result` | Yes, `status` |
| Error code | Yes, `Error code` | Yes, `errors[0].code` |
| Network attempt | Yes, `Network attempt: yes/no` | Yes, `networkAttempted` |
| `e2Compatibility.recognizedApproved` | Not printed | Yes |
| `e2Compatibility.unapproved` | Not printed | Yes |
| DNS count | Not printed | Observable through mock counters |
| HTTP count | Not printed | Observable through mock counters |

This demonstration does not claim that the CLI exposes `e2Compatibility`.

---

## 8. Acceptance Criteria mapping

A demonstration alone does not prove every aspect of an AC. Automated tests and the preserved re-execution logs remain the broader evidence.

| AC | Demonstration evidence | Additional existing evidence |
|---|---|---|
| `AC-E2-D02-01` | API recognized Draft-2020-12 `$dynamicRef`/`$dynamicAnchor` and Draft-2019-09 `$recursiveRef`/`$recursiveAnchor`. Both remained TD-01 fail-closed. | Focused tests `AC-E2-D02-01 ...`; log `E2-BL-06-EXECUTION-EVIDENCE/focused.stdout.log` |
| `AC-E2-D02-02` | CLI and API: Draft-2020-12 `$recursiveRef` → `NOT_RUN / AJV_COMPILE`, DNS 0, HTTP 0. API also showed Draft-2019-09 `$dynamicRef` as unapproved. | Focused unapproved and nested-location tests |
| `AC-E2-D02-03` | CLI unsupported declared draft → `NOT_RUN / UNSUPPORTED_DRAFT`, DNS 0, HTTP 0 | Focused unsupported-draft precedence test |
| `AC-E2-D02-04` | CLI omitted `$schema` normal schema → `PASS`. CLI omitted `$schema` with `$dynamicRef` → `NOT_RUN / AJV_COMPILE` | Focused Draft-07 fallback test |
| `AC-E2-D02-05` | CLI `examples` containing keyword-like names → `PASS` | Focused ordinary-data tests, including `const`, `examples`, and property names |
| `AC-E2-D02-06` | CLI/API fail-closed results show explicit compatibility enforcement remains in the execution path. Strict-mode source inspection is not a CLI output. | Focused strict-mode test; source still uses `{ strict: true, allErrors: true }` |

`AC-E2-D02-01` remains recognition plus TD-01 containment. These demonstrations do not show actual E2 reference resolution.

---

## 9. Evidence files and SHA-256 hashes

Evidence root:

`/private/tmp/agensi-api-response-contract-verifier-skill/E2-BL-06-FINAL-DEMO-EVIDENCE/`

| Relative path | SHA-256 |
|---|---|
| `cli/inputs/01-draft07-fallback-valid.json` | `ee554d58b8aae9d59d2538b2511f33cab1e5bcc5cd28e9f028ac3ecb66fedfe6` |
| `cli/inputs/02-unsupported-declared-draft.json` | `23f817cadca83b3ac08fac474ecd8502eb5766077b76025b6729239537d4db25` |
| `cli/inputs/03-unapproved-2020-recursiveRef.json` | `7aa8ff47894aa6f476e3b33ff9163bbd813b073b6f54999f2f2bd66cc6c06ba7` |
| `cli/inputs/04-approved-2020-dynamicRef.json` | `891e2374239e4b98889165e36d0f85466d14859d276f98c5057b08020e320200` |
| `cli/inputs/05-draft07-fallback-dynamicRef.json` | `62b3ce4f1377512a3c6634687e87fb08a6ab90aca0b5b331c0b5ca01a3147c5c` |
| `cli/inputs/06-examples-keyword-like-data.json` | `08fcf27b6a4206145bbf20b7c9b180947d5c2ab21908fc19eb46d454857ffc29` |
| `cli/outputs/01-draft07-fallback-valid.stdout.log` | `44cb86c1dc6999218f96fa5f8be7df2e8c5a156f063a0b61c14662ff5100f911` |
| `cli/outputs/01-draft07-fallback-valid.stderr.log` | `f430fe2512d606324ef5c7d1d506dfab11fdb3ca010f35c3bd046ff5d6b9b32e` |
| `cli/outputs/01-draft07-fallback-valid.counters.json` | `3960b2d419327b3694644d98066e72e47a6e7fa9d1c4f719d2a14b833bc40e1b` |
| `cli/outputs/02-unsupported-declared-draft.stdout.log` | `5c06a089c3eda4cacbe31848122a46ff8f3b28170d28df86702880cf59ad8634` |
| `cli/outputs/02-unsupported-declared-draft.stderr.log` | `a1fec463761c315b77c7d5aa7cc48075c8d174768af7101caa289c50adf31c25` |
| `cli/outputs/02-unsupported-declared-draft.counters.json` | `00990c368d4e7a56c6e954f9d2238eaf266dec7bd6d86496662edb3892e21ec5` |
| `cli/outputs/03-unapproved-2020-recursiveRef.stdout.log` | `ec6bcfe05cf4fb19974a67efd0d9edcc98ff2e23dcddc2bbd18790a473829edd` |
| `cli/outputs/03-unapproved-2020-recursiveRef.stderr.log` | `6fd71b4dd62fb8211490c11cc878a7cc69246a94b24dc478cc782cbd4a4a7b66` |
| `cli/outputs/03-unapproved-2020-recursiveRef.counters.json` | `00990c368d4e7a56c6e954f9d2238eaf266dec7bd6d86496662edb3892e21ec5` |
| `cli/outputs/04-approved-2020-dynamicRef.stdout.log` | `ec6bcfe05cf4fb19974a67efd0d9edcc98ff2e23dcddc2bbd18790a473829edd` |
| `cli/outputs/04-approved-2020-dynamicRef.stderr.log` | `ae8d2d1ddbc404a14cdac406e62a8c86c374b045f791d939610782e75507b5c1` |
| `cli/outputs/04-approved-2020-dynamicRef.counters.json` | `00990c368d4e7a56c6e954f9d2238eaf266dec7bd6d86496662edb3892e21ec5` |
| `cli/outputs/05-draft07-fallback-dynamicRef.stdout.log` | `ec6bcfe05cf4fb19974a67efd0d9edcc98ff2e23dcddc2bbd18790a473829edd` |
| `cli/outputs/05-draft07-fallback-dynamicRef.stderr.log` | `e240748b966f4716f5b6c2c8b65dc9d0013a9c6d2536dd25a94b3d952b8c5d3b` |
| `cli/outputs/05-draft07-fallback-dynamicRef.counters.json` | `00990c368d4e7a56c6e954f9d2238eaf266dec7bd6d86496662edb3892e21ec5` |
| `cli/outputs/06-examples-keyword-like-data.stdout.log` | `44cb86c1dc6999218f96fa5f8be7df2e8c5a156f063a0b61c14662ff5100f911` |
| `cli/outputs/06-examples-keyword-like-data.stderr.log` | `268cf962d679cca76c572d5ae8db18246265c4488b2a98dfe82da71138278f41` |
| `cli/outputs/06-examples-keyword-like-data.counters.json` | `3960b2d419327b3694644d98066e72e47a6e7fa9d1c4f719d2a14b833bc40e1b` |
| `api/inputs/01-2020-dynamicRef-approved.json` | `891e2374239e4b98889165e36d0f85466d14859d276f98c5057b08020e320200` |
| `api/inputs/02-2020-recursiveRef-unapproved.json` | `7aa8ff47894aa6f476e3b33ff9163bbd813b073b6f54999f2f2bd66cc6c06ba7` |
| `api/inputs/03-2019-recursiveRef-approved.json` | `034d1faea944759a54897a7098e010fc04251eab56f32cf666a748459972d4b3` |
| `api/inputs/04-2019-dynamicRef-unapproved.json` | `f5a6ebbe07b485eb92b1f4d4ce30027d8f74bb53e5643710241ab8a3d021b1f8` |
| `api/outputs/api-demo-results.json` | `eede7f0e347636812108b6c650010a86291d3566519a0a998ad9d988b02f5639` |
| `api/outputs/api-demo.stdout.log` | `eede7f0e347636812108b6c650010a86291d3566519a0a998ad9d988b02f5639` |
| `api/outputs/api-demo.stderr.log` | `5576a263aa46c60f83418032ebaf6cc67725eab13db3ca4757272ae0808cb2c2` |
| `execution-commands-and-exit-codes.txt` | `a27f89128fac9bc9785016887fdce8f1645759f41011141e7c282dab6280506b` |
| `harness/cli-counter-observer.mjs` | `9d3d5e7c690fa21ff9fc6992548ceefb13dee7b75136931d1031c87283f2c144` |
| `harness/run-api-demo.mjs` | `15af635e5d22171387412fce65ca6de27bb4a6c3eb29e2f0aa261081b35ebac6` |

CLI cases 03, 04, and 05 share the same stdout hash because the CLI prints the same `NOT_RUN / AJV_COMPILE` report for those fail-closed outcomes.

---

## 10. Unchanged files and Git confirmation

After demonstration, these hashes were unchanged:

| Path | SHA-256 |
|---|---|
| `scripts/verify-contract.mjs` | `ad67515d0235a099e04f1941fcbd4701af895abddbf94bbd56c77e303257dbd6` |
| `tests/e2-bl-06-compatibility.test.mjs` | `f178ccaeca21c7d9a5cb0558b57e680986d59fd5746f7ee699eebefa5e20ccee` |
| `package.json` | `79c0a9ded81af71a6d945a245244703cb810f92f060ee9b28f4299e87155a1b5` |
| `package-lock.json` | `4b229baf27abfefdbab32992d79a3ccda0e78e8ecc95dcbeb2ecd5b74f475c96` |

No Git operations were performed. HEAD remained `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f`.

This task created only the demonstration evidence directory and this report.

---

## 11. Remaining limitations

- Demonstrations used mocked DNS/HTTP. They are not live-network evidence.
- The CLI does not print `e2Compatibility`. Approved versus unapproved classification is an API observation.
- CLI stdout cannot distinguish an unapproved E2 combination from an approved combination that TD-01 still blocks. Both appear as `NOT_RUN / AJV_COMPILE`.
- `AC-E2-D02-01` remains recognition. Actual `$dynamicRef` / `$recursiveRef` resolution is not implemented.
- TD-01 remains in force.
- `AC-E2-D02-06` strict-mode enforcement is established by source inspection and automated tests, not by CLI text.
- Nested schema-location coverage remains in the automated tests, not in these representative CLI/API cases.
- `T-C-02-09` remains a documented skip on this host. SKIPPED is not PASS.
- This report is demonstration evidence only. It is not Gate E acceptance.

**Verdict: `PASS WITH LIMITATIONS`**
