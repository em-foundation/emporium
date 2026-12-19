# EM•porium build qualification

These Node.js utilities discover and build the applicable `em.prog` programs for each
board/setup combination, record build outcomes and image sizes, and compare them
against an explicitly accepted baseline. They do not load or execute target programs.

## Prerequisites

- A configured EM•porium checkout with Node.js, Git, installed project dependencies
  (including `js-yaml`), emscript CLI and the required compiler toolchains.
- Tested on Ubuntu with Node.js v24.20.0 and emscript CLI 26.4.3 / 26.4.4.
- A clean Git working tree for a qualification run. Do not run builds concurrently
  with VS Code builds or another runner against the same checkout: the CLI uses
  shared generated workspace files and can change generated configuration.

## Run a qualification

Run commands from an external working directory so generated matrices, results and
comparison reports do not enter the checkout. Adjust the checkout path if necessary.

```bash
REPO="$HOME/Git/github.com/em-foundation/emporium"
QUAL="$REPO/test/qualification"
mkdir -p "$HOME/emporium-test"
cd "$HOME/emporium-test"
git -C "$REPO" status --short --branch
node "$QUAL/discover-matrix-v1.cjs" "$REPO" > matrix.json
```

Discovery selects `em.prog` entry points exporting `em$run()`, named boards
from `em-boards`, and setup definitions from `setup-*.ini` in each board package.
It includes default setups, excludes boardless packages (including the bare-metal
sandbox), and uses all discovered board/setup combinations within each package.
The RC-26.12 reference discovery found 19 programs, 8 boards, 32 board/setup
combinations and 608 candidate builds.

For a full qualification:

```bash
node "$QUAL/run-builds-v4.cjs" matrix.json --all
```

For a filtered pilot (instead of the full command):

```bash
node "$QUAL/run-builds-v4.cjs" matrix.json \
    --board LP_EM_CC2340R5 \
    --unit em.prog/em.examples.combo/Ex03_HelloBlinkerTickerButtonP.em.ts
```

The runner executes builds sequentially with explicit qualified board and setup
arguments, verifies successful build bindings, records Git/tool provenance,
all reported size fields and image signatures, and saves results under a unique
`results/<run-directory>/` with individual logs and captured binding artifacts.
Use the exact output path printed by the runner. A filtered pilot does not
requalify the unselected cases.

Runner exit codes: 0 = all selected builds pass; 1 = failure, invalid result,
execution error or capture review; 2 = runner/input error. A completed full run
with known outstanding failures can return 1 and still be suitable for comparison.

## Compare with an accepted baseline

Specify an existing accepted baseline and the completed run's `results.json`.
Replace the example run directory with the exact path printed by the runner.

```bash
BASELINE="$QUAL/baselines/RC-26.12-20261219T022835Z-80f6382-build-baseline.json"
RUN_DIR="results/<run-directory>"
node "$QUAL/compare-builds-v1.cjs" "$BASELINE" "$RUN_DIR/results.json"
```

Comparison matches qualified board, setup and program. PASS to FAIL is a regression;
FAIL to PASS is an improvement; FAIL to FAIL remains an outstanding failure.
Missing cases in full runs and invalid/error cases require review. For matching
successful cases, each size metric (text, const, data, bss and any extra numeric
fields) is compared separately.

- Significant size change: absolute delta >= 32 or relative delta >= 5%, inclusive,
  in either direction. Any nonzero change from zero is significant. Sizes are raw
  CLI values, presumed bytes; units have not been independently verified.
- Minor size changes and image-signature-only changes are informational.
- Override thresholds explicitly with `--abs 32 --pct 5` if needed.
- The comparator writes Markdown and JSON reports under a unique
  `comparisons/<comparison-directory>/`; it never modifies the baseline or run.

Comparator exit codes: 0 = no new review flags (not release approval);
1 = review required; 2 = input or tool error. Outstanding failures and provenance
warnings must still be considered during release qualification.

## Baseline history and acceptance

Baselines record their source Git revision, build provenance, case-level outcomes
and sizes, and raw-results SHA-256. Keep earlier baselines unchanged. Names use
the UTC build completion timestamp, followed by the abbreviated source revision:

```text
RC-26.12-YYYYMMDDTHHMMSSZ-<sha>-build-baseline.json
```

| Source revision | CLI | PASS | FAIL | Status |
| --- | --- | ---: | ---: | --- |
| 2fc1509 | 26.4.3 | 500 | 108 | Historical accepted size reference |
| 80f6382 | 26.4.4 | 576 | 32 | Current accepted size reference |

At 80f6382, all 76 TI CC2340 cases pass, and the previous 500 successful cases
are unchanged in all reported sizes and image signatures. The remaining 32
failures are the button-related examples on nRF91 and Silicon Labs (16 each).

Do not promote a new baseline automatically. Review the complete comparison,
coverage, build provenance, outstanding failures and size changes; obtain
explicit acceptance before creating and committing another portable baseline.
Retain raw results and logs locally for investigation. Accepted successful
build sizes are not evidence of target loading, runtime behavior or release approval.
