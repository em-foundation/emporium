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
| ti.cc23xx://LP_EM_CC2340R5 | ti.cc23xx://flash-llvm | XDS110 via UniFlash (Linux x64) or OpenOCD (Linux ARM64), explicit serial | 16 cases |
| nordic.nrf54://NRF54L15_DK | nordic.nrf54://flash-llvm | J-Link (explicit serial) | 16 cases; pin-reset loader, strict SOT ([issue #38](https://github.com/em-foundation/emporium/issues/38)) |

The remaining physical boards and other setups are not yet implemented.
The RP2040 remains a separate Wokwi suite.

## Prerequisites and safety

- Ubuntu/Linux, provisioned EM•porium checkout, Node.js, Git, GNU
  `timeout`, `stty`, `find` and `udevadm`. Validated with Node 24.20.0
  and emscript-cli 26.4.4.
- Provisioned J-Link Commander, TI UniFlash/DSLite (Linux x64), or the pinned
  OpenOCD package (Linux ARM64 CC2340R5), and working USB and serial device
  permissions. Do not run the runner as root.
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

## Provision a headless qualification station

A graphical desktop and VS Code are not required for hardware qualification.
On a headless Ubuntu or Raspberry Pi OS Lite station, install Node.js, Git
and the Linux utilities listed above, then clone EM•porium and check out the
revision to be qualified.

From the repository root, provision the dependencies and tools without
installing VS Code extensions or launching VS Code:

```sh
npm start -- --headless
```

For a clean installation, use the existing launcher reset option together
with headless mode:

```sh
npm start -- --headless --reset
```

The reset removes `.data/`, `.extensions/`, `node_modules/`, `tools/`,
`workspace/.emscript/`, `workspace/emscript.ini` and `tsconfig.json`
before provisioning again. Stop any running qualification or build first.
Back up manually installed tools and local configuration if needed.
The default hardware registry, qualification results and baselines are
not removed.

Headless mode uses the launcher's normal `npm install --foreground-scripts`
provisioning and supports `--verbose`. The VS Code-specific `--refresh`
and `--embuilder` options cannot be combined with `--headless`. Without
`--headless`, the launcher retains its normal desktop behavior.

For a reproducible lockfile-based installation (for example, in CI), an
alternative is:

```sh
npm ci --foreground-scripts
```

This replaces `node_modules` but does not reset the separate `tools/`
directory. The launcher's npm install can update `package-lock.json`;
check for unintended changes before qualifying a release. Do not use
`--ignore-scripts`, since npm lifecycle scripts provision the tools.

Check that EmScript is available:

```sh
./node_modules/.bin/emscript --version
```

Connect the equipment, ensure the station's normal user has access to the
USB probes and serial ports, and discover and register the boards as
described below. Complete the XDS110 commissioning procedure before using
TI probes.

```sh
npm run discover-hardware
npm run register-hardware
```

Run a small smoke test before attempting the full qualification suite.
Both commands below program the connected, selected targets:

```sh
npm run qualify-hardware -- --case HelloP --confirm-flash
npm run qualify-hardware -- --confirm-flash
```

**Raspberry Pi / Linux ARM64:** Native ARM64 compiler tools and Nordic
J-Link operation have been exercised on Raspberry Pi. Provisioning does
not guarantee that every programmer supports the host architecture.
The CC2340R5 flash-LLVM qualification path selects the pinned OpenOCD
loader on Linux ARM64, and retains UniFlash/DSLite on Linux x64.
The normal npm provisioning installs OpenOCD on supported hosts. If optional
provisioning reports a warning, retry with `node scripts/provision-openocd.cjs`
and resolve any errors before running TI qualification. The OpenOCD path
requires an already compatible target, USB 0451:bef3 CMSIS-DAPv2, and a
unique eight-character registered serial. See the
[OpenOCD loader README](../../workspace/ti.cc23xx/ti.distro.cc23xx/README-openocd.md)
for safety and supported hardware constraints. No fallback to UniFlash,
factory provisioning, CCFG/radio writes, or SRAM testing is performed.
The XDS110 firmware commissioning procedure below may still require a
separate host with working TI tools.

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
discovery accepts case-sensitive alphanumeric serials of one to eight
characters. Registration and programming require eight characters until
short-serial programmer selection is validated. A shorter unregistered spare
does not prevent running the registered target. USB IDs are lowercase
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


### XDS110 probe commissioning

Some XDS110 probes have been observed with duplicate factory serial numbers,
blank serial numbers (including after a firmware update), or serial numbers
shorter than eight characters. Discovery and qualification depend on a
unique, nonblank probe identity. Registration and programming currently
require eight alphanumeric characters, even though discovery can report
shorter serials. Resolve identity problems before registration or flashing.

Commission each probe individually before combining them in a test station.
This applies to dedicated XDS110 probes and to onboard probes in LaunchPads
and similar evaluation kits. Probe firmware and serial-number maintenance
are explicit operator actions, not part of normal qualification.

#### Prepare each probe individually

From the provisioned EM•porium repository root on Linux:

```sh
cd tools/ti-uniflash/ccs_base/common/uscif/xds110
```

1. Disconnect **all other XDS110 probes** from the computer, including
   unregistered spares and boards with an onboard XDS110. Connect exactly
   one XDS110. Without an explicit device selector, xdsdfu can operate on
   the first probe it finds; do not rely on USB enumeration order.
2. Run `./xdsdfu -e` and record the existing serial, firmware version
   and mode. Inspect the compatible firmware supplied with the provisioned
   tools and their support notes/help. Do not blindly downgrade newer
   firmware or use an image for a different probe.
3. If a firmware update is needed, enter DFU mode, wait for USB
   re-enumeration and apply the appropriate firmware image:

   ```sh
   ./xdsdfu -m
   # Wait for the intended probe to reappear in DFU mode.
   ./xdsdfu -f firmware_VERSION.bin -r
   ./xdsdfu -e
   ```

   Replace `firmware_VERSION.bin` with the actual compatible firmware
   filename. Allow USB re-enumeration after reset, and verify the expected
   firmware and runtime mode before continuing. Recheck the serial even
   if the probe had a valid serial before the update.
4. Check the serial against the inventory of probes already commissioned
   and the station's existing registrations. If it is blank, duplicated,
   not eight alphanumeric characters, or unsuitable for the station's
   unique label convention, assign a unique eight-character serial.
   Global uniqueness is not necessary; lab-local uniqueness is sufficient.
   Preserve an existing valid four-character board prefix where practical,
   since some TI tools use it for board identification.
5. With only this probe attached, use the serial-setting option supported
   by the installed xdsdfu. TI documents `-n` for preserving the board
   prefix; supply exactly four new alphanumeric suffix characters:

   ```sh
   ./xdsdfu -m
   # Wait for DFU re-enumeration.
   ./xdsdfu -n 1234 -r
   ./xdsdfu -e
   ```

   For a blank serial or when full replacement is necessary, the currently
   provisioned workflow has used the following full-serial command:

   ```sh
   ./xdsdfu -m
   # Wait for DFU re-enumeration.
   ./xdsdfu -s xxxxxxxx -r
   ./xdsdfu -e
   ```

   Replace the examples with your chosen suffix or complete serial.
   Check `./xdsdfu -h` and the installed support notes before writing:
   some releases document uppercase `-S` for full serial replacement
   instead. Use the option supported by that executable. Do not overwrite
   a meaningful board prefix unnecessarily. Run this step only if a serial
   change is required.
6. Verify with `./xdsdfu -e` that the probe returned to runtime mode,
   with the intended firmware and a valid, unique eight-character serial.
   Do not proceed if the result is ambiguous or incorrect.
7. Record the full serial number and firmware version in the local station
   inventory. **Affix a physical label showing the last four characters
   of the probe serial number**, keeping these suffixes unique within the
   station so the labels identify individual probes. On a LaunchPad with
   integrated XDS110, label the probe MCU or nearby PCB on the USB side
   of the isolation jumper row, not the target MCU on the other side.
   For a separate programmer, label the programmer itself. The label
   identifies the probe, not the unit under test (UUT); target pairings
   can change. Bluetooth-address labeling of UUTs is deferred to future
   wireless qualification.
8. Disconnect the commissioned probe and set it aside. Repeat steps 1–7
   for every XDS110 intended for the station.

#### Verify the complete station inventory

After commissioning each probe, connect all intended XDS110s simultaneously
and run:

```sh
./xdsdfu -e
```

Confirm that all expected probes appear, their firmware versions match the
intended compatible versions, all are in runtime mode, and every serial is
nonblank, eight characters long and distinct. Compare the serial suffixes
against the physical labels and the local inventory. If any probe is missing,
check USB topology and power before attempting registration.

#### Discover and register

Return to the EM•porium repository root:

```sh
npm run discover-hardware
npm run register-hardware
npm run discover-hardware
```

Register new probe/target pairs interactively. If a previously registered
probe's serial or wiring changed, update its corresponding local registry
entry instead of leaving stale associations. Confirm the intended probe,
target and console interface before flashing. Once all intended registrations
are FOUND, a HelloP smoke test on the connected supported targets can verify
the station:

```sh
npm run qualify-hardware -- --case HelloP --confirm-flash
```

For background, see [issue #40](https://github.com/em-foundation/emporium/issues/40)
and [TI's XDS110 support notes](https://e2e.ti.com/cfs-file/__key/communityserver-discussions-components-files/538/XDS110SupportReadMe.pdf).
Newer xdsdfu tooling may support `-I` for explicit serial selection, but
that option is not available in the provisioned version reported by GC.
The isolated single-probe procedure above avoids ambiguity even when
duplicates or blank serials exist. See
[issue #47](https://github.com/em-foundation/emporium/issues/47) for the
UniFlash upgrade and validation follow-up.

## Run

From the repository root:

```sh
# List the known cases without accessing hardware.
npm run qualify-hardware -- --list

# One example on every connected registered instance of a board type.
npm run qualify-hardware -- --board NRF52_DK --case HelloP --confirm-flash

# One specific physical instance (use its actual discovery serial).
npm run qualify-hardware -- --board LP_EM_CC2340R5 --probe L400ABCD --case HelloP --confirm-flash

# Probe serial alone also selects one physical instance.
npm run qualify-hardware -- --probe 1234567890 --case HelloP --confirm-flash

# One example on every currently connected registered board.
npm run qualify-hardware -- --case HelloP --confirm-flash

# Default: all 16 cases on every currently connected registered board.
npm run qualify-hardware -- --confirm-flash

# Equivalent explicit selection.
npm run qualify-hardware -- --board all --case all --confirm-flash

# Full matrix of connected instances of two board types (16 per board, sequential).
npm run qualify-hardware -- \
    --board NRF52_DK \
    --board LP_EM_CC2340R5 \
    --confirm-flash

# nRF54 pilot (strict startup framing):
npm run qualify-hardware -- --board NRF54L15_DK --case HelloP --confirm-flash
```

Repeat `--board`, `--probe` and/or `--case` to select multiple entries. A board
name (fully qualified or unambiguous short name) selects every currently FOUND
registered instance of that type, in registry order within each named group.
Disconnected or conflicted registrations are reported as excluded; each
explicitly named type must have at least one FOUND instance or the run fails
before any flash. Use `--probe SERIAL` alone or with board names to
select individual registered instances in supplied probe order, using exact
case-sensitive serials from discovery. With named board filters every named
type must have a selected probe; a serial that matches multiple permitted
registrations is rejected. Unregistered probes are never selected, and a
missing explicitly selected probe is an error. The strict `--all` switch
cannot be combined with probe filters. `--case all` (or no
`--case`) selects the full 16-case unattended suite. `--board all` (or omitting
`--board`, `--probe` and `--all`) without a probe filter selects all registered boards currently FOUND,
reporting excluded registered boards
by discovery status; an empty selection is an error. Unregistered probes
are never selected. The existing `--all` switch selects all registered boards
(not just currently connected boards); every selected board must be FOUND and
supported. It accepts optional case filters as before. Do not combine
`--board all` with named boards or `--all`, or `--case all` with named cases.
All flashing still requires `--confirm-flash` and passes existing safety checks.
The results JSON records the selection mode and board/probe/case selectors alongside inventory.
Fresh SOT is required on every board, including nRF54, by default and
without exception. The legacy `--strict-sot` flag is still accepted for
compatibility but is redundant. Unregistered boards are not flashed. `--root REPO` permits an explicit checkout. The legacy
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
   or original TI target configuration on the UniFlash path. Generate a
   separate case-local TI configuration with the selected serial for DSLite.
   On Linux ARM64 validate the exact OpenOCD shell template and call the
   checked-in guarded Node helper directly with `--serial` and `--tools-home`.
   Record the generated loader and original/effective configurations or
   OpenOCD helper and installed manifest hashes. No tracked firmware or
   loader source is modified.
3. Arm the serial capture, rediscover the registered probe/port, and run native
   programmer preflight. J-Link must confirm the requested serial; flash
   using explicit `-SelectEmuBySN`. UniFlash uses native `xdsdfu -e`
   enumeration to require one unique match for the registered serial in
   runtime mode with the expected USB ID. DSLite receives the case-local
   CCXML specifying that serial. OpenOCD uses the guarded helper's Linux
   sysfs enumeration and unique serial selector; its two sessions verify
   the selected probe and qualified silicon/flash geometry. It verifies
   the pinned tool payload and checks CCFG and reserved radio flash before
   programming, then verifies application data and preserved regions before
   reset/run. Other XDS110 probes may be connected, including spares with no
   UART or attached target. Missing, duplicate, malformed or mismatched
   selected identity prevents loading. Do not connect or disconnect probes
   between preflight and load.
4. Discard and retain old UART traffic before load; verify image hashes,
   invoke the bounded programmer, and check exit status and unchanged images.
   J-Link also confirms its selected serial in the load log; DSLite's detailed
   log must confirm successful driver assignment of the requested serial.
   OpenOCD must confirm the requested serial in both sessions, both target
   identity checks, both protected-region checks and successful programming.
   Its outer load timeout is 270 seconds to accommodate the helper's bounded
   read-only and program sessions; J-Link and DSLite retain 60 seconds.
   J-Link/DSLite serial assignment alone is not automatic MCU identity
   verification. The raw console
   is retained. Locate the first fresh 15-byte SOT; prior printable ASCII/CR/LF
   from a continuous program is retained separately, non-text prefix bytes
   are rejected, and the observed SOT and following payload go to the
   strict verifier. Missing SOT is a failure even if the payload or EOT
   looks correct. No virtual startup prefix is ever inserted.
5. Checkpoint results. Ordinary compiler/console failures may continue;
   infrastructure errors or load failures stop further flashes and mark
   remaining cases NOT_RUN.

Each invocation creates `test/qualification/results/hardware-*/` with
`hardware-results.json`, `hardware-summary.md`, and case subdirectories
`BOARD-PROBE_SERIAL/CASE_ID/`. Evidence includes build, load and native
probe-preflight logs, generated loader, board/props snapshots, firmware
HEX, size fields, ELF/HEX hashes, raw `console.bin`, `console-verified.bin`,
optional `prior-stream.bin`, `preload.bin`, and case-result.json when those
stages completed. TI UniFlash cases retain the serial-selected CCXML and
detailed DSLite log; original and effective config hashes are recorded.
TI OpenOCD cases retain the sysfs inventory and selected product descriptor
in probe-preflight.log, helper and installed manifest hashes, and the
complete two-session load.log with identity and preservation confirmations.
`loader.backend` distinguishes `jlink`, `dslite` and `openocd`. OpenOCD
probe firmware is taken from the USB product descriptor when present,
not inferred from the programmer software version.
Do not commit these generated results.

Run provenance records source revision and working-tree status, Node/CLI
version and fingerprints, lockfile, verifier and discovery hashes, USB
inventory, board, setup, probe serial, UART, baud and per-case capture policy.
Every successful verification includes actual observed SOT and its payload.
The historical schema fields `strictSot` (true), `missingSotAllowed` (false)
and warning counters (zero for current cases) remain for compatibility.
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

The Linux ARM64 hardware qualification integration has offline regression
coverage; the physical HelloP pilot and full 16-case TI run remain to be
validated via this runner. Normal EmScript CLI OpenOCD loading was previously
validated separately. The runtime verifier and capture deadlines are unchanged.

GC reported 16/16 nRF52 DK passes on the earlier single-board runner, then
32/32 passes (16 each on nRF52 DK and CC2340 LaunchPad) on the multi-board
runner with three probes connected, 2026-12-19 local date. The CC2340 used a
CC1350 LaunchPad as an external XDS110, reporting firmware 3.0.0.38. J-Link
Commander 9.82 was used for Nordic. nRF54L15 DK build/load and application
output were correct but SOT was missing on J-Link reset; two physical
resets returned one short and one complete HelloP frame. The qualification
branch incorporates PR #42's final `RSetType 2` pin-reset command; strict
HelloP and TickerP pilots passed after UART communication recovered. Earlier
zero-byte captures recovered after baud-rate reconfiguration plus physical
reset, but the cause is unproven. J-Link reset/debug reattachment warnings
remain; retain the raw programmer logs. Missing fresh SOT is now a failure
on all boards; the previous nRF54-only exception is removed. Issue #38
remains tracked independently of qualification results; no merge to main
is implied.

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

GC demonstrated explicit XDS110 selection using two CC1350-based probes
connected simultaneously (one connected to CC2340R5, one spare). A nonexistent
serial was rejected and the selected original probe successfully flashed HelloP
with strict SOT, expected console text and EOT. Selecting two distinct
physical TI targets remains untested. All 16 CC2340R5 cases passed with
both probes connected; every case recorded two native probes, correct
selected firmware, explicit serial assignment, and strict SOT. Replacing
the spare with an older five-character-serial XDS110 revealed the discovery
length assumption; after correction, another HelloP run passed. When multiple probes share a hub,
Linux USB bandwidth allocation may prevent some UARTs from enumerating;
try a separate root-hub port and inspect both discovery and native inventory.

Future work: finish nRF54 validation, support additional targets, validate
multiple connected TI targets, separate interactive/automated physical
button and GPIO qualification, and board-specific timing/performance and
runtime provenance comparisons.
