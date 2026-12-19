# EM•porium build qualification

Build the applicable `em.prog` programs for each board/setup combination, record
outcomes and image sizes, and compare against an accepted baseline. Qualification
here is build-only: it does not load or execute target programs.

## Prerequisites

- A configured EM•porium checkout with Node.js, npm, Git, installed project
  dependencies (including `js-yaml`), emscript CLI and compiler toolchains.
- The original full-matrix utilities were tested on Ubuntu with Node.js v24.20.0
  and emscript CLI 26.4.3 / 26.4.4. The optimized workflow is a new revision.
- Prefer a clean Git worktree. The CLI uses shared generated workspace state
  and can regenerate configuration; do not run concurrent VS Code builds,
  standalone runners or qualification invocations against this checkout.

## Run qualification

From the repository root:

```sh
npm run qualify
```

This discovers the matrix, reduces redundant default setup builds when eligible,
runs selected builds sequentially, and compares the completed results with the
latest accepted timestamped baseline.

For exhaustive coverage or manual troubleshooting:

```sh
npm run qualify -- --full
npm run qualify -- --help
```

The equivalent direct invocation on Unix-like systems, after setting executable
permissions on the scripts, is:

```sh
./test/qualification/qualify.cjs
```

Or use `node test/qualification/qualify.cjs` on any supported host.

### Filtered pilots

Filters use exact names. Repeat a filter to select multiple values of that
dimension; different dimensions are combined with AND. Filters run against
the complete discovery matrix (no alias reduction) and cannot be combined with
`--full`. They do not requalify the unselected cases.

All programs and setups for a board:

```sh
npm run qualify -- --board NRF9151_DK
```

One program across all targets and setups:

```sh
npm run qualify -- --unit em.prog/em.examples.combo/Ex03_HelloBlinkerTickerButtonP.em.ts
```

One program, board and setup:

```sh
npm run qualify -- --board LP_EM_CC2340R5 \
    --setup ti.cc23xx://flash-llvm \
    --unit em.prog/em.examples.combo/Ex03_HelloBlinkerTickerButtonP.em.ts
```

### Optimized vs. exhaustive coverage

Discovery selects `em.prog` entry points exporting `em$run()`, named boards
from `em-boards`, and `setup-*.ini` definitions in each board package.
Boardless packages (including the bare-metal sandbox) are excluded. The RC-26.12
reference matrix comprises 19 programs (including two CoreMark), eight board
identifiers, 32 board/setup combinations and 608 candidate builds.

The optimizer recognizes a default setup only if its definition consists solely
of an `[em.lang]` section with a same-package `SetupExtends` declaration
pointing to another discovered setup and each matching target case exists.
Currently all seven board-bearing package default definitions inherit
`flash-llvm`. The default optimized run executes all non-default cases plus
one representative default build per board:

| Coverage | Builds at RC-26.12 reference scope |
| --- | ---: |
| Non-default configurations | 456 |
| Representative default builds | 8 |
| Optimized total | 464 |
| Intentionally omitted | 144 |
| Exhaustive total | 608 |

The representative is `Ex03_HelloBlinkerTickerButtonP`. Its default build and
inherited setup build must both be verified PASS with identical reported size
fields and image signatures. The comparison records each unexecuted case
as `ALIAS_OMITTED` when the pair verifies, or `ALIAS_UNVERIFIED` when it
does not. Neither classification is a measured PASS. If an alias check fails,
the overall exit status is 1: investigate and rerun explicitly with `--full`.
Configs with overrides or without a matching representative are not reduced.
Use `--full` for exhaustive release baseline evidence.

## Output and evidence

All generated files live under `test/qualification/results/`, ignored by Git.
The wrapper refuses to execute unless this directory is ignored and not tracked.
Each invocation has a fresh timestamped directory:

```text
test/qualification/results/<invocation>/
    matrix.json                       # complete discovery inventory
    matrix-optimized.json             # reduced selection and omissions, if used
    results/<build-run>/
        matrix.json                   # actual runner input
        results.json                  # raw measured outcomes
        *.log                         # diagnostics and properties output
        *-BOARD.txt / *-props.json      # captured board/distro binding
    comparisons/<comparison-run>/
        comparison.json
        comparison.md
    qualification.json                # completed invocation manifest
```

The wrapper prints exact report/result paths. It keeps the build and comparison
exit codes separate, checks the baseline and matrix fingerprints, and compares
completed runs even when the runner reports failed builds. Incomplete or
tool-error runs stop with their partial evidence preserved.

A lock at `results/.qualify.lock/` prevents simultaneous wrapper invocations.
An interrupted process can leave a stale lock; remove it only after confirming
no qualification or other build is active against the checkout. The lock does
not coordinate standalone runners or VS Code builds.

## Comparison

The baseline is selected by UTC completion timestamp from accepted baseline
filenames under `test/qualification/baselines/`. Specify an alternative
explicitly when needed; for example, to compare with the historical 80f6382 run:

```sh
npm run qualify -- --baseline test/qualification/baselines/RC-26.12-20261219T022835Z-80f6382-build-baseline.json
```

Comparison matches qualified board, setup and program. PASS to FAIL is a
regression; FAIL to PASS is an improvement; FAIL to FAIL is an outstanding
failure. Missing cases in complete inventories, invalid/error cases and unverified
alias coverage require review. Intentional pilot nonselection and verified
representative-based alias omissions are distinguished from missing test cases.

For matching successful cases, compare each reported numeric size field (text,
const, data, bss and any extra numeric fields) independently:

- Significant size change: absolute delta >= 32 OR relative delta >= 5%, inclusive,
  in either direction. Nonzero change from zero is significant. The raw CLI
  numeric size units are presumed bytes; units have not been independently verified.
- Smaller size changes and signature-only changes are informational.
- Override thresholds explicitly, e.g. `npm run qualify -- --abs 64 --pct 10`.
- Changed toolchain and other recorded provenance are reported for review.

No baseline is modified or promoted by comparison.

### Overall qualification exit codes

| Code | Meaning |
| --- | --- |
| 0 | All selected builds passed and no new comparison review flags |
| 1 | At least one build failed, was invalid, or requires capture/comparison review (including unverified aliases) |
| 2 | Input, tool or incomplete-run error |

A filtered or optimized exit 0 is not exhaustive qualification, and no return
code implies hardware/runtime or formal release approval. Historical failed
cases stay outstanding until requalified. A completed run with build failures
can still have a useful comparison report.

The underlying build runner returns 0 for successful selected builds, 1 for
build/capture problems and 2 for runner errors. The standalone comparator
returns 0 for no new review flags, 1 for review and 2 for input/tool errors.
The orchestrator combines those results.

## Baseline history and acceptance

Keep historical baseline files unchanged. Names contain the UTC build completion
timestamp followed by abbreviated source revision:

```text
RC-26.12-YYYYMMDDTHHMMSSZ-<sha>-build-baseline.json
```

| Source revision | CLI | PASS | FAIL | Status at original acceptance |
| --- | --- | ---: | ---: | --- |
| 2fc1509 | 26.4.3 | 500 | 108 | Initial accepted size reference |
| 80f6382 | 26.4.4 | 576 | 32 | Subsequent accepted size reference |

At 80f6382, all 76 CC2340 cases passed; the previous 500 successful cases had
unchanged sizes and image signatures. The remaining 32 failures at that revision
were the button-related examples on nRF91 and Silicon Labs (16 each).
Additional accepted baselines may be found in the baselines directory.

Review coverage, build provenance, changes and outstanding failures before
explicitly accepting and committing a new portable baseline from a complete
exhaustive run. Retain raw results/logs locally. No automatic baseline promotion.

## Utilities

- `qualify.cjs`: orchestrates all stages; optimized by default.
- `discover-matrix-v1.cjs`: complete inventory.
- `optimize-matrix-v1.cjs`: pure default alias reduction and coverage validation.
- `run-builds-v5.cjs`: qualified board binding, build evidence and coverage.
- `compare-builds-v2.cjs`: baseline comparison and alias verification.

Older versioned utilities remain available for reproducibility. The new
orchestrator uses the Git-ignored output tree, not the historical external
`~/emporium-test` folder. Preserve historical evidence when migrating.
