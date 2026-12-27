# E2-BL-06-TEST-REEXECUTION-REPORT-001

**Task type:** Authorized E2-BL-06 test re-execution and execution-evidence preservation  
**Date:** 2026-12-27  
**Repository:** `/private/tmp/agensi-api-response-contract-verifier-skill`  
**Branch observed:** `feature/increment-e2`  
**HEAD observed:** `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f`

This report records the authorized re-execution of the E2-BL-06 test suites. Raw stdout and stderr were preserved without editing. This report does not constitute Product Owner Gate E acceptance.

---

## 1. Verdict

**`PASS WITH LIMITATIONS`**

The three authorized executions completed with exit code `0`. The focused and regression runs recorded 0 failed and 0 skipped. The full suite recorded 311 tests, 310 passed, 0 failed, and 1 skipped.

The skipped test is `T-C-02-09`. SKIPPED is not PASS.

The executions used the existing mocked DNS/HTTP harness. They are not live-network evidence.

---

## 2. Preconditions

| Check | Observed value |
|---|---|
| Branch | `feature/increment-e2` from `.git/HEAD` |
| HEAD | `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f` |
| Staged changes | None. `.git/index` still records the HEAD blob IDs, including `package.json` `5bc5271a99dbd8a29b5bd8f06ba648ed3b761236` and `scripts/verify-contract.mjs` `b7a113446fc221c07eddba73134567ae2dab5950` |
| Unstaged working-tree differences from the index | `package.json`, `scripts/verify-contract.mjs` |
| AJV | `8.20.0` |
| `scripts/verify-contract.mjs` SHA-256 | `ad67515d0235a099e04f1941fcbd4701af895abddbf94bbd56c77e303257dbd6` |
| `tests/e2-bl-06-compatibility.test.mjs` SHA-256 | `f178ccaeca21c7d9a5cb0558b57e680986d59fd5746f7ee699eebefa5e20ccee` |
| `package.json` SHA-256 | `79c0a9ded81af71a6d945a245244703cb810f92f060ee9b28f4299e87155a1b5` |
| `package-lock.json` SHA-256 | `4b229baf27abfefdbab32992d79a3ccda0e78e8ecc95dcbeb2ecd5b74f475c96` |
| BL-06 focused test count in source | 10 `test(...)` cases |
| `package.json` `npm test` | Includes `tests/e2-bl-06-compatibility.test.mjs` |

These hashes match the files inspected in `E2-BL-06-FINAL-GATE-E-EVIDENCE-REVIEW-001.md`.

Git CLI was not invoked. Branch, HEAD, and staged state were read from `.git/HEAD`, `.git/refs/heads/feature/increment-e2`, and `.git/index`.

`E2-BL-06-EXECUTION-EVIDENCE/` did not exist before this task. No existing evidence file was overwritten.

---

## 3. Environment

| Item | Value |
|---|---|
| Execution date | 2026-12-27 |
| Local time zone | EET (`+0200`) |
| Host | `Darwin MacBook-Air-Oleksandr.local 24.6.0 Darwin Kernel Version 24.6.0: Mon Jan 19 22:01:41 PST 2026; root:xnu-11417.140.69.708.3~1/RELEASE_ARM64_T8132 arm64` |
| Node.js | `v24.11.1` |
| npm | `11.6.2` |
| Working directory | `/private/tmp/agensi-api-response-contract-verifier-skill` |
| Transport | Existing mocked DNS/HTTP harness via `tests/helpers/register-mocks.mjs` |

Dependencies were not installed, upgraded, or removed.

---

## 4. Exact commands executed

### A. Focused BL-06 tests

```text
node --experimental-test-module-mocks --import ./tests/helpers/register-mocks.mjs --test --test-concurrency=1 tests/e2-bl-06-compatibility.test.mjs
```

### B. BL-06 regression tests

```text
node --experimental-test-module-mocks --import ./tests/helpers/register-mocks.mjs --test --test-concurrency=1 tests/e2-bl-06-compatibility.test.mjs tests/schema.test.mjs tests/preflight.test.mjs tests/deep-external-ref.test.mjs
```

### C. Full test suite

```text
npm test
```

---

## 5. Exit codes and test counts

Counts below are taken from the preserved runner summaries.

| Run | Exit code | tests | pass | fail | skipped | cancelled | todo |
|---|---|---|---|---|---|---|---|
| Focused | `0` | 10 | 10 | 0 | 0 | 0 | 0 |
| Regression | `0` | 88 | 88 | 0 | 0 | 0 | 0 |
| Full suite | `0` | 311 | 310 | 0 | 1 | 0 | 0 |

These results match the previously reported counts:

- Focused: 10 passed, 0 failed, 0 skipped
- Regression: 88 passed, 0 failed, 0 skipped
- Full suite: 311 total, 310 passed, 0 failed, 1 skipped

Focused stdout lists all 10 BL-06 tests as passed, including:

- `AC-E2-D02-02 nested unapproved E2 keywords in schema locations are detected before DNS and HTTP`
- `AC-E2-D02-05 ordinary-data keyword-like names are not classified as schema keywords`

---

## 6. Skipped test identity and reason

Full-suite stdout line:

```text
﹣ T-C-02-09 case-mismatched expected filename rejected on a case-sensitive filesystem (0.570417ms) # filesystem does not distinguish case
```

| Item | Value |
|---|---|
| Identity | `T-C-02-09` |
| Full name | `T-C-02-09 case-mismatched expected filename rejected on a case-sensitive filesystem` |
| Reason | `filesystem does not distinguish case` |
| Result | SKIPPED |

SKIPPED is not PASS. This re-execution did not run `T-C-02-09` on a case-sensitive filesystem.

Focused and regression runs recorded `skipped 0`.

---

## 7. Raw log files

Directory:

`/private/tmp/agensi-api-response-contract-verifier-skill/E2-BL-06-EXECUTION-EVIDENCE/`

| File | Absolute path | Bytes | SHA-256 |
|---|---|---|---|
| `focused.stdout.log` | `/private/tmp/agensi-api-response-contract-verifier-skill/E2-BL-06-EXECUTION-EVIDENCE/focused.stdout.log` | 1507 | `2ef3da92cf0074cae738a45360c96c65788f877c8e461c3ea7e4bb2890d31ac3` |
| `focused.stderr.log` | `/private/tmp/agensi-api-response-contract-verifier-skill/E2-BL-06-EXECUTION-EVIDENCE/focused.stderr.log` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `regression.stdout.log` | `/private/tmp/agensi-api-response-contract-verifier-skill/E2-BL-06-EXECUTION-EVIDENCE/regression.stdout.log` | 9720 | `2cdbb7e473fc1e5d3717553f07c1c7841d9299c8bb300df767b893900383fbb4` |
| `regression.stderr.log` | `/private/tmp/agensi-api-response-contract-verifier-skill/E2-BL-06-EXECUTION-EVIDENCE/regression.stderr.log` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `full-suite.stdout.log` | `/private/tmp/agensi-api-response-contract-verifier-skill/E2-BL-06-EXECUTION-EVIDENCE/full-suite.stdout.log` | 30939 | `a1259aecb2f10a9d7c40fbe705940bfaff67e5a933a9d3792c874b9f623058c4` |
| `full-suite.stderr.log` | `/private/tmp/agensi-api-response-contract-verifier-skill/E2-BL-06-EXECUTION-EVIDENCE/full-suite.stderr.log` | 95 | `8d7492de11bb27bb8c19f0821fab03e25d052f80007ca1c287e96ba3907457fd` |

Focused and regression stderr files are empty. Full-suite stderr contains:

```text
npm warn Unknown env config "devdir". This will stop working in the next major version of npm.
```

That warning did not fail the suite. Exit code remained `0`.

The empty stderr SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` is the SHA-256 of an empty file.

---

## 8. Unchanged production source and package manifests

After execution, the following hashes were unchanged:

| Path | SHA-256 |
|---|---|
| `scripts/verify-contract.mjs` | `ad67515d0235a099e04f1941fcbd4701af895abddbf94bbd56c77e303257dbd6` |
| `tests/e2-bl-06-compatibility.test.mjs` | `f178ccaeca21c7d9a5cb0558b57e680986d59fd5746f7ee699eebefa5e20ccee` |
| `package.json` | `79c0a9ded81af71a6d945a245244703cb810f92f060ee9b28f4299e87155a1b5` |
| `package-lock.json` | `4b229baf27abfefdbab32992d79a3ccda0e78e8ecc95dcbeb2ecd5b74f475c96` |
| `tests/schema.test.mjs` | `bfa3b075a0e3c51d706509b41066db6cf0417611fc2c1ec4bfedca8df9ef5cf7` |
| `tests/preflight.test.mjs` | `fc830a6cf5e7e23ddec26fd3c01be522d45d37d69f65d3aea23426039afa5e6d` |

This task created only:

- `E2-BL-06-EXECUTION-EVIDENCE/` and the six raw log files
- `E2-BL-06-TEST-REEXECUTION-REPORT-001.md`

Previous evidence reports were not modified.

---

## 9. Git confirmation

No Git operations were performed.

- No `git` command was invoked
- Nothing was staged, committed, pushed, merged, or branched
- HEAD remained `539147e2b3386b912ab410cdbbf2a24bb4eaeb3f`
- Branch remained `feature/increment-e2`

---

## 10. Limitations

- `T-C-02-09` was skipped on this case-insensitive host. SKIPPED is not PASS.
- Executions used mocked DNS/HTTP.
- npm printed `Unknown env config "devdir"` on the full-suite run.
- This report records test re-execution evidence. It is not Gate E acceptance.
- The next backlog item is not authorized.

**Verdict: `PASS WITH LIMITATIONS`**
