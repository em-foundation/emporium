# RP2040 runtime qualification (v1 pilot)

Install the contents of this bundle into `test/qualification/` in the existing
Emporium repository. No existing qualification scripts need to be replaced.
Requires Node.js, Git, an already provisioned Emporium checkout and Wokwi CLI
v0.29.1 (pilot version; other versions are not yet validated). Set
`WOKWI_CLI_TOKEN` in the environment, never in source files or command arguments.

Start from the repository root:

```sh
node test/qualification/test-runtime.cjs test/qualification/runtime-fixtures
node test/qualification/test-runtime-mock.cjs
node test/qualification/qualify-runtime.cjs --list
node test/qualification/qualify-runtime.cjs --case HelloP
```

Once the real HelloP pilot succeeds, run all cases:

```sh
node test/qualification/qualify-runtime.cjs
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
* 16 console-verifiable programs (8 observed and 8 completion-only proposals)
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
  additionally requires zero counts on the last two reports.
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
The first real execution must be performed in the user's provisioned checkout.
The eight completion-only programs and full combined run remain unvalidated
on the real simulator. This package does not modify package.json or GitHub
workflows; add an npm entry only after the local pilot has been reviewed.
