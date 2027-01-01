# RP2040 runtime qualification (v1)

The runtime qualification utilities are included in `test/qualification/`.
Local execution requires Node.js, Git, an already provisioned EM•porium
checkout and Wokwi CLI v0.29.1 (validated version). Set
`WOKWI_CLI_TOKEN` in the environment, never in source files or command arguments.

Start from the repository root:

```sh
node test/qualification/test-runtime.cjs test/qualification/runtime-fixtures
node test/qualification/test-runtime-mock.cjs
npm run qualify-runtime -- --list
npm run qualify-runtime -- --case HelloP
```

Run all cases:

```sh
npm run qualify-runtime
```

The script also supports repeated `--case ID` options, `--wokwi-cli PATH`,
`--root REPO`, and optional `--timing-pct 5` to enforce ±5% on each
five-second timestamp interval. Timing values are always recorded; the
tolerance is opt-in until agreed. Fixture-only verification requires no Wokwi,
token or repository checkout:

```sh
node test/qualification/qualify-runtime.cjs --fixtures test/qualification/runtime-fixtures
```

## Coverage and policy

* Fixed qualified board `rpi.2040://PI_PICO-sim$$`, setup
  `rpi.2040://flash-llvm`. Discover inventory with the existing discovery
  script and flag unclassified programs; this does not claim arbitrary setup
  or platform coverage.
* 16 console-verifiable programs (8 with program-specific output or framing checks and 8 completion-only checks)
  plus one button scenario, for 17 executions. Three standalone button
  examples are reported SKIP (GPIO observation not yet implemented).
* Require start markers, program-specific text/binary data, and EOT for
  finite successful programs. DebugP verifies expected output before deliberate
  failure, but does not prove its failure handler. Completion-only programs
  establish termination by the simulator deadline, not elapsed time or GPIO
  correctness. SleepyRunner verifies the CRC sequence, not timing.
* Continuous tests intentionally end at Wokwi exit 42. The button scenario
  must complete with exit 0 and independently pass console assertions.
  Ticker transition checks allow two reports for settling; the stopped phase
  additionally requires zero counts on the last two reports. The two autonomous
  combination examples require 15 consecutive five-second report slots and
  an automatic rate change at each observed aligned minute boundary. Either
  ordering of the print and rate-change callbacks at a shared boundary is
  accepted. Up to two transitions can occur in a 15-report capture when the
  RTC survives reset (e.g. nRF54L15); rates, exact status text, mismatch flags
  and zero firmware errors remain checked. Slot assignment uses the closest
  scheduled five-second boundary; optional timing thresholds are unchanged.
  The scripted button scenario retains its original phase expectations.
* The CRC sequence for SleepyRunner is a candidate reference captured from
  the successful pilot; the algorithm CRCs, final CRC and documented execution
  time for ActiveRunner derive from Emporium's CoreMark tour. Performance
  values are recorded, not thresholded. No historical runtime comparator or
  automatic baseline acceptance in this version.
* Exact report counts and console syntax are deliberate v1 checks derived
  from the pilot runs; unexpected changes require investigation, not automatic
  acceptance. The byte parser implements the observed console protocol
  (SOT, EOT, CR/LF, 0x81/0x82/0x84 binary records); unknown forms fail rather
  than being silently discarded.
* The runner does not modify checked-in source, diagram or project config.
  It removes the generated HEX before each new build to prevent stale-image
  reuse, verifies generated board/distro and CLI build header/signature, and
  snapshots firmware into each case directory. Existing simulator settings
  are copied but the temporary wokwi.toml omits the debugger port. Existing
  unconnected terminal/attribute diagram diagnostics are retained in logs.
* Builds and simulations execute sequentially. The existing build qualification
  lock is shared. Do not use VS Code/direct emscript builds at the same time.
  A stale lock is never automatically removed by a new runner.
* Each run creates a gitignored `test/qualification/results/runtime-.../`
  containing discovery, JSON and Markdown summaries, logs, console captures,
  firmware, board properties, simulator config and scenario where relevant.
  Source revision, working-tree status, CLI version/fingerprints and timing
  policy are recorded. Simulator server version is in each Wokwi log.
  Logs and generated firmware must not be committed. No VCD capture by default.
  Token is not passed into build subprocesses, and is not recorded in results.
* Exit 0: selected verification passed (declared skips are not passes);
  1: verification or compiler failure; 2: runner/tool/infrastructure error
  or new unclassified coverage. Walls are bounded by timeout; no automatic
  retries. A partial run is checkpointed after each case.

## Validation

All nine actual uploaded captures pass with a 5% timing tolerance. The test
script exercises malformed and altered captures, binary payloads containing
control bytes, count and checksum failures, and synthetic EOT-only cases. The
mock integration script exercises end-to-end orchestration without real
EmScript or Wokwi; it creates and removes a disposable Git checkout.
Local validation covered all executable cases (the initial full run had one
wall-timeout case, which passed after a timeout allowance correction and
individual rerun). GitHub-hosted full run
[50541531319](https://github.com/em-foundation/emporium/actions/runs/50541531319)
then passed all 17 executions, with 0 failures, 0 errors and 3 intentional
skips, at implementation commit `19cce25`. The runtime step took about
13 minutes 14 seconds. Timing was recorded but not enforced. The complete
[run evidence](https://github.com/em-foundation/emporium/actions/runs/50541531319/artifacts/17331633283)
was uploaded (30-day retention). This validates the configured simulator
checks, not arbitrary setups or physical hardware.

## GitHub Actions

The separate `RP2040 Runtime Qualification` workflow (`.github/workflows/qualify-runtime.yml`)
runs the full runtime matrix on every push to `main`, checking out the exact
pushed commit. It uses a separate hosted runner from Build Qualification,
so these two workflows can run concurrently. Within each checkout, builds and
simulations remain sequential. Rapid successive pushes may start overlapping
runtime jobs on isolated runners; monitor Wokwi usage and service limits.

To run manually, select **Actions → RP2040 Runtime Qualification → Run workflow**.
Use the workflow from `main`, select a trusted target ref (default `main`),
and leave case and timing tolerance blank for the full matrix with timing
measurement only. To spot-check, enter a case ID such as `HelloP`.
Manual target refs are intentionally restricted to the workflow's trusted
branch allowlist; revise it when adding or retiring development branches.

Configure the repository Actions secret `WOKWI_CLI_TOKEN` before running.
The workflow uses the proven selective build-only dependency provisioning
(no hardware-loading installers), installs the pinned Wokwi CLI, runs the
offline tests, executes runtime qualification, publishes a Markdown job summary
and uploads the timestamped runtime evidence (including failed runs when
available). Artifacts are retained for 30 days. No automated runtime baseline
promotion or timing gate is implied by a successful run.
