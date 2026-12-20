# Physical hardware runtime qualification

This utility complements [build qualification](README.md) and
[RP2040 simulator runtime qualification](README-runtime.md). It uses the
same program-specific console analyzer as the simulator runner, with
physical-board programming and raw UART capture. Physical execution is local;
neither GitHub Actions workflow invokes this utility.

## Supported targets

| Qualified board | Setup | Programmer | Runtime scope |
|---|---|---|---|
| nordic.nrf52://NRF52_DK | nordic.nrf52://flash-llvm | J-Link (explicit serial) | 16 cases |
| ti.cc23xx://LP_EM_CC2340R5 | ti.cc23xx://flash-llvm | UniFlash/XDS110 (exactly one probe) | 16 cases |
| nordic.nrf54://NRF54L15_DK | nordic.nrf54://flash-llvm | J-Link (explicit serial) | 16 cases; temporary missing-SOT warning ([issue #38](https://github.com/em-foundation/emporium/issues/38)) |

The remaining physical boards and other setups are not yet implemented.
The RP2040 remains a separate Wokwi suite.

## Prerequisites and safety

- Ubuntu/Linux, provisioned EM•porium checkout, Node.js, Git, GNU
  `timeout`, `stty`, `find` and `udevadm`. Validated with Node 24.20.0
  and emscript-cli 26.4.4.
- Provisioned J-Link Commander or TI UniFlash/DSLite and working USB and
  serial device permissions. Do not run the runner as root.
- The serial console uses 115200 baud, 8N1, no flow control. No Wokwi key
  is needed.
- Close serial monitors and avoid direct EmScript/IDE build or flash
  operations during qualification. The automated suites share a checkout
  lock, but direct commands are not covered.
- Keep the registered wiring intact throughout a run. Registration is an
  operator assertion of the target board and UART, not automatic MCU
  identification. Do not hot-plug or rewire targets during a run.
- Flashing replaces firmware on the selected target. The last program may
  continue running afterward. `--confirm-flash` is required.

## Register physical equipment

The local registration is outside Git, at
`~/.config/emporium/hardware-boards.json` (override with `--config FILE`).
Do not commit personal probe serial numbers or local hardware topology.

### Interactive registration

Plug in the new probe and run:

```sh
npm run discover-hardware
npm run register-hardware
```

The registration command shows unregistered discovered probes, then asks you
to select a probe, a supported target board compatible with its probe type,
and the console interface. An optional physical probe model can be supplied.
Review and confirm the registration before it writes the local JSON file.
Enter on a numbered selection or answer No at confirmation to cancel.
Repeat for any other new probe. The same commands also work directly as
`test/qualification/discover-hardware.cjs` and
`test/qualification/register-hardware.cjs`. Both support `--config FILE`
to use an alternate registry.

Registration preserves existing entries and refuses changed or ambiguous
probe/console identities. No programming, reset or UART access is performed.
It handles new probe registrations only; for changes to an existing probe's
target or wiring, edit the corresponding entry manually. Unsupported target
types must be added to the qualification tools before registration.

### Registration format (manual editing)

The target board, programming probe and serial interface are separate
identities. Nordic DKs normally have an onboard J-Link probe. TI targets
may use an external XDS110, such as an older LaunchPad acting as a probe
or a dedicated XDS110 board. Re-register the target/probe association when
wiring or probe changes; USB model descriptions alone do not identify the MCU.

Example registration (illustrative serials and USB IDs; replace with observed
values and include only boards actually registered):

```json
{
  "schemaVersion": 1,
  "boards": [
    {
      "board": "nordic.nrf52://NRF52_DK",
      "probeType": "jlink",
      "probeSerial": "1234567890",
      "usbId": "1366:1061",
      "consoleInterface": "00",
      "physicalProbeModel": "nRF52 DK onboard J-Link"
    },
    {
      "board": "ti.cc23xx://LP_EM_CC2340R5",
      "probeType": "xds110",
      "probeSerial": "L400ABCD",
      "usbId": "0451:bef3",
      "consoleInterface": "00",
      "physicalProbeModel": "CC1350 LaunchPad used as external XDS110"
    }
  ]
}
```

`physicalProbeModel` is optional, operator-supplied metadata; actual probe
firmware is obtained from the tools, not the registration. For J-Link use
the decimal serial number (leading USB zeros are normalized). For XDS110
use the exact case-sensitive eight-character serial. USB IDs are lowercase
hex VID:PID and the interface is a two-digit lowercase hex string. Interface
00 was validated for the three pilot boards, but may be different on other
probe/wiring arrangements.

Read-only discovery:

```sh
ls -l /dev/serial/by-id/
lsusb
test/qualification/discover-hardware.cjs
test/qualification/discover-hardware.cjs --json
```

Discovery groups UART interfaces by probe serial, checks USB IDs and maps the
configured UART. FOUND means a registration matched the USB inventory only;
native programmer preflight is still required before flashing. MISSING,
CONFLICT and UNREGISTERED are not qualified boards. Discovery does not open
UARTs, reset targets, or flash firmware.

## Run

From the repository root:

```sh
# List the known cases without accessing hardware.
npm run qualify-hardware -- --list

# One example on one board.
npm run qualify-hardware -- --board NRF52_DK --case HelloP --confirm-flash

# One example on every currently connected registered board.
npm run qualify-hardware -- --case HelloP --confirm-flash

# Default: all 16 cases on every currently connected registered board.
npm run qualify-hardware -- --confirm-flash

# Equivalent explicit selection.
npm run qualify-hardware -- --board all --case all --confirm-flash

# Full 32-case matrix (16 per board, sequential).
npm run qualify-hardware -- \
    --board NRF52_DK \
    --board LP_EM_CC2340R5 \
    --confirm-flash

# nRF54 pilot (temporary warning on missing SOT):
npm run qualify-hardware -- --board NRF54L15_DK --case HelloP --confirm-flash
```

Repeat `--board` and/or `--case` to select in the supplied order. Board names
may be fully qualified or an unambiguous short name. `--case all` (or no
`--case`) selects the full 16-case unattended suite. `--board all` (or omitting
both `--board` and `--all`) selects all registered boards currently FOUND,
reporting excluded registered boards
by discovery status; an empty selection is an error. Unregistered probes
are never selected. The existing `--all` switch selects all registered boards
(not just currently connected boards); every selected board must be FOUND and
supported. It accepts optional case filters as before. Do not combine
`--board all` with named boards or `--all`, or `--case all` with named cases.
All flashing still requires `--confirm-flash` and passes existing safety checks.
The results JSON records the selection mode and selectors alongside inventory.
A full nRF54 run is allowed with the temporary issue #38 exception. Add
`--strict-sot` to require startup framing on every board, including nRF54. Unregistered boards
are not flashed. `--root REPO` permits an explicit checkout. The legacy
`--port` option has been replaced by board registration and selection.

No manual reset or button press is needed for the supported full suites.
Do not press application buttons during unattended combo tests.

## Coverage and capture policy

The active runtime subset is 16 of the 19 runnable em.prog programs per selected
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
performed by this hardware runner. Passing HelloBlinkerTickerButtonP
without presses does not establish physical button/interrupt detection. DebugP checks the expected output before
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

The runner holds `test/qualification/results/.qualify.lock` for the full
invocation. An existing lock is never removed automatically at startup:
investigate active qualification before removing a stale lock. Runs are
sequential; do not parallelize in the same checkout.

For each case:
1. Remove previous generated HEX/ELF images and load.sh; build with fully
   qualified board and setup. Check successful exit, build header, generated
   .BOARD and props.json (board, distro, program and setup), size fields,
   image signature and fresh image files.
2. Validate the generated load.sh against the vetted board-specific template.
   Invoke the provisioned programming tool directly from the generated
   .emscript directory, not through the generic `emscript load` command.
   Reuse the checked-in J-Link command file (verified exact command sequence)
   or TI target configuration. Record both the generated loader and its
   configuration. No tracked firmware or loader source is modified.
3. Arm the serial capture, rediscover the registered probe/port, and run native
   programmer preflight. J-Link must confirm the requested serial; flash
   using explicit `-SelectEmuBySN`. TI uses the ordinary CC2340R5.ccxml and
   requires exactly one XDS110 in runtime mode with the registered serial,
   including probes without UARTs. Multiple XDS110 selection remains
   unsupported; the runner refuses to flash in that situation. Do not
   connect or disconnect probes between preflight and load.
4. Discard and retain old UART traffic before load; verify image hashes,
   invoke the bounded programmer, and check exit status and unchanged images.
   J-Link also confirms its selected serial in the load log. The raw console
   is retained. Locate the first fresh 15-byte SOT; prior printable ASCII/CR/LF
   from a continuous program is retained separately, non-text prefix bytes
   are rejected, and output after SOT goes to the strict verifier. Only on
   NRF54L15_DK, if SOT is entirely absent, the entire unmodified captured
   payload is verified; no arbitrary bytes are discarded. A virtual SOT
   is used only inside the verifier, never written into capture files.
   Missing or incorrect payload/EOT still fails. The warning explicitly
   means fresh startup framing was not demonstrated; stale traffic may
   cause conservative failures. Completion-only cases without SOT prove
   observed EOT only, not independently verified fresh startup.
5. Checkpoint results. Ordinary compiler/console failures may continue;
   infrastructure errors or load failures stop further flashes and mark
   remaining cases NOT_RUN.

Each invocation creates `test/qualification/results/hardware-*/` with
`hardware-results.json`, `hardware-summary.md`, and case subdirectories
`BOARD-PROBE_SERIAL/CASE_ID/`. Evidence includes build, load and native
probe-preflight logs, generated loader, board/props snapshots, firmware
HEX, size fields, ELF/HEX hashes, raw `console.bin`, `console-verified.bin`,
optional `prior-stream.bin`, `preload.bin`, and case-result.json when those
stages completed. Do not commit these generated results.

Run provenance records source revision and working-tree status, Node/CLI
version and fingerprints, lockfile, verifier and discovery hashes, USB
inventory, board, setup, probe serial, UART, baud and per-case capture policy.
For the temporary exception, `console-verified.bin` contains the actual
payload without a fabricated SOT, and verification bytes/hash describe that
real evidence. `sotObserved`, per-case `warnings` and run-level
`passesWithWarnings` / `casesWithWarnings` distinguish qualified passes
with missing framing from strict passes. A warning is non-fatal by itself.
Per-case `probeProvenance` records the registered physical probe model (if
supplied), reported model, probe firmware version or build description,
hardware version, and programmer/DLL version where reported by native tools.
Absent version fields are null, not guessed; the original logs are always
retained for completed preflights. A probe firmware change is a provenance
change for later comparison, not automatically a runtime failure. The utility
does not request any firmware updates to the probes; provisioning and
probe firmware maintenance are separate operations. Use compatible
pre-provisioned tool/probe versions and investigate any update prompts.
There is not yet an automatic hardware baseline/provenance comparator.

Exit codes: 0 all selected cases passed; 1 ordinary compiler or console
verification failure; 2 input/tool/infrastructure error, aborted load
sequence or cases not run. Summary includes PASS, FAIL, ERROR, SKIP and
NOT_RUN. Unexecuted cases are not passes.

## Validation and limitations

GC reported 16/16 nRF52 DK passes on the earlier single-board runner, then
32/32 passes (16 each on nRF52 DK and CC2340 LaunchPad) on the multi-board
runner with three probes connected, 2026-12-19 local date. The CC2340 used a
CC1350 LaunchPad as an external XDS110, reporting firmware 3.0.0.38. J-Link
Commander 9.82 was used for Nordic. nRF54L15 DK build/load and application
output were correct but SOT was missing on J-Link reset; two physical
resets returned one short and one complete HelloP frame. Issue #38 is still open. The temporary exception allows payload-only
qualification with explicit warnings on NRF54L15_DK; other boards remain
strict. Remove the exception after the fix is verified using `--strict-sot`.

Previous nRF52 continuous measurements were informational: HelloBlinkerP
mean 4336.2 ms; both ticker programs mean 5001.214 ms. See issue #31.
There is no accepted hardware timing baseline.

Offline validation uses mocked programmers, Linux pseudo-terminals,
recorded simulator captures and synthetic completion frames. These are not
physical passes. After code changes check syntax, run the existing console
verifier tests and the hardware metadata tests, then repeat a physical
spot check or the full matrix as appropriate:

```sh
node test/qualification/test-hardware.cjs
node test/qualification/test-runtime.cjs test/qualification/runtime-fixtures
```

Future work: finish nRF54 validation, support additional targets and
explicit multiple-XDS110 selection, separate interactive/automated physical
button and GPIO qualification, and board-specific timing/performance and
runtime provenance comparisons.
