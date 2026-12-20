# Physical hardware runtime qualification

This utility complements [build qualification](README.md) and
[RP2040 simulator runtime qualification](README-runtime.md). It uses the
same program-specific console analyzer as the simulator runner, but drives
a physical board through EmScript and captures its raw UART stream.

## Scope and prerequisites

- Ubuntu/Linux, an already provisioned EM•porium checkout, Node.js, Git,
  GNU `timeout` and `stty`.
- nRF52 DK only: `nordic.nrf52://NRF52_DK`, setup
  `nordic.nrf52://flash-llvm`, serial at 115200 baud, 8N1, no flow control.
  Validated locally with Node 24.20.0 and emscript-cli 26.4.4.
- Working J-Link flashing and permission to access the virtual serial port.
  No Wokwi token is needed. If the port is not accessible, resolve the user's
  serial-device permissions before running; do not run the runner as root.
- **Connect only the intended programming probe.** The `--port` argument
  selects the UART, not the J-Link probe; EmScript performs loading. A stable
  device path is not proof of programming-probe or target-MCU selection.
  Multi-probe discovery and explicit probe binding are future work.
- Close VS Code serial monitors and avoid other direct EmScript commands
  for the duration. The build, simulator and hardware qualification utilities
  share the same checkout lock, but direct CLI/IDE actions are not covered.

## Run

Find the intended serial interface:

```sh
ls -l /dev/serial/by-id/
```

From the repository root, set the path appropriate for your board. The
serial number below is a placeholder; **replace it with your own**.

```sh
PORT=/dev/serial/by-id/usb-SEGGER_J-Link_REPLACE_WITH_YOUR_SERIAL-if00

# List the known cases without hardware interaction.
npm run qualify-hardware -- --list

# Single example (explicitly authorize downloading firmware to the board).
npm run qualify-hardware -- --port "$PORT" --confirm-flash --case HelloP

# All sixteen unattended tests.
npm run qualify-hardware -- --port "$PORT" --confirm-flash
```

The equivalent direct command is `node test/qualification/qualify-hardware.cjs`.
Repeat `--case ID` to select multiple cases (the order supplied is used).
`--root REPO` permits an explicit checkout. `--help` lists the options.
The full run takes approximately six minutes on GC's pilot machine; this is
not a benchmark or runtime guarantee.

No manual reset or button press is needed. Each case replaces the previous
firmware. The last tested program remains loaded and may continue running
after the capture has finished. Do not press application buttons during the
unattended combo tests.

## Coverage and capture policy

The active runtime subset is 16 of the 19 runnable em.prog programs on one
board/setup. The three standalone button examples and the extra scripted
button-action scenario from Wokwi are not executed or counted as passes.

| Program | Verification | Maximum capture after load |
|---|---|---:|
| HelloP | Exact hello world, startup and EOT | 2 s |
| EmptyP | Startup and EOT, no application records | 2 s |
| DebugP | 11 text and 22 binary records; expected pre-failure output | 12 s |
| ActiveRunnerP | Four CoreMark CRCs; execution time recorded | 8 s |
| SleepyRunnerP | Ten CoreMark CRCs in order, EOT | 18 s |
| BlinkerP, FiberP | Completion only | 10 s each |
| OneShot1P, OneShot2P, OneShot3P | Completion only | 12 s each |
| Alarm1P, Alarm2P, TickerP | Completion only | 15 s each |
| HelloBlinkerP | Six complete timestamped reports / counters | 45 s |
| HelloBlinkerTickerP, HelloBlinkerTickerButtonP | 15 complete reports, automatic 1x to 2x transition, tick ranges and error counters | 110 s each |

Capture begins before loading. Continuous cases stop after reaching the
required report count plus a short settling interval (350 ms), or their
hard capture deadline. The full verification stream, including any trailing
bytes observed before stopping, is passed to the existing strict analyzer.
No automatic button stimulus or testing of manual button responses is
performed by this hardware runner. DebugP checks the expected output before
its intentional failure, not its failure handler. Completion-only checks
require valid startup framing, EOT, and no application records; they do not
prove GPIO operation, blink counts, or exact timing. Nominal duration is
not a performance limit.

Embedded timestamps and CoreMark execution time are recorded but do not
enforce a timing/performance threshold. They are not calibrated external
instrument measurements. Known nRF52 BusyWait timing deviation is tracked
in [issue #31](https://github.com/em-foundation/emporium/issues/31). Runtime
thresholds and baseline acceptance remain deliberate future decisions.

## Execution and evidence

The runner holds `test/qualification/results/.qualify.lock` for a full
invocation. An existing lock is never removed automatically at startup:
investigate whether another qualification is active before removing any
stale lock. Runs are sequential; do not parallelize in the same checkout.

For each case:
1. Remove only previous generated HEX/ELF images, then build with fully
   qualified board and setup. Check successful exit, build header,
   generated .BOARD and props.json (board, distro, program and setup),
   all size fields and image signature, and fresh image files before load.
2. Open and configure the specified serial device; save any old console
   bytes separately. Flash with standalone `emscript load`, which starts
   execution automatically on the validated configuration. Verify load
   header, exit status and unchanged image hashes.
3. Keep the complete raw capture. Locate the first fresh SOT (startup
   marker) received during loading; any preceding printable ASCII/CR/LF
   traffic from an old continuous program is retained separately. Reject
   non-text prefix bytes. Analyze the framed verification stream, never
   silently discard output after the SOT. The serial path is not used to
   select a programming probe.
4. Checkpoint the case and aggregate results. Ordinary compiler/console
   verification failures may continue; infrastructure errors or load
   failures stop further flashing and mark remaining cases NOT_RUN.

Each invocation creates `test/qualification/results/hardware-*/` with
`hardware-results.json`, `hardware-summary.md` and a subdirectory for
each executed case. Evidence includes build/load logs, board and property
snapshots, firmware HEX, size fields/signature, ELF/HEX hashes, raw
`console.bin`, `console-verified.bin`, optional `prior-stream.bin`,
`preload.bin`, and `case-result.json` when those stages completed.
The run records exact revision, working-tree status, CLI/version and
fingerprints, serial device path, timing policy and per-case outcomes.
Firmware and raw console captures are generated evidence, **not source
files to commit**. The results folder is Git-ignored.

Exit codes: 0 all selected cases passed; 1 ordinary compiler or verification
failure; 2 input/tool/infrastructure error, aborted load sequence or cases
not run. The summary includes PASS, FAIL, ERROR, SKIP and NOT_RUN; no
unexecuted case constitutes a pass.

## Validation and limitations

The pilot progressed from a single unattended HelloP to five program-specific
checks, then 13 cases and finally all 16. GC reported a successful full
16-case physical nRF52 DK run using the v4 pilot (2026-12-19 local date).
The three continuous program checks passed with timing informational:
HelloBlinkerP mean 4336.2 ms, and both ticker programs mean 5001.214 ms.
The five initial images matched the accepted build baseline in all four
size fields and image signature. Those measurements are evidence, not a new
accepted hardware baseline. Wider physical-board coverage is not implied.

Consolidation preserves the v4 implementation apart from its stable filename
and usage text. Offline development checks used Linux pseudo-terminals,
recorded simulator fixtures, synthetic completion captures, malformed
captures and mocked load/build commands. This does not replace physical
testing. Before changing the runner, recheck its syntax and case list, run
the existing verifier tests, then run a real hardware spot check or
the full matrix as appropriate.

Future work: explicit programming-probe selection and multi-board inventory
on Linux, additional boards/setups, button stimulus and GPIO observation,
and board-specific timing/performance regression policy. Physical execution
remains local; neither GitHub Actions workflow invokes this utility.
