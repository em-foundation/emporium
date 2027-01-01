# CC2340R5 / XDS110 loading on Linux ARM64 (OpenOCD pilot)

This is an additive route for a combination without a working native UniFlash
loader. Existing supported loader routes remain unchanged.

## Scope

Automatic OpenOCD selection in the CC23xx distro requires all of:

- Linux ARM64 (aarch64) host.
- Fully qualified board `ti.cc23xx://LP_EM_CC2340R5`.
- Flash-resident LLVM or GCC build (`ti.cc23xx://flash-llvm`,
  `ti.cc23xx://flash-gcc`), or a flash-booted SRAM LLVM build
  (`ti.cc23xx://sram-llvm`), including setups resolving to these properties.
- Qualified XDS110 CMSIS-DAPv2 USB device (0451:bef3), with a unique
  eight-alphanumeric-character serial, and qualified CC2340R5 silicon
  (DEVICEID 0x1bb8402f, PARTID 0x803b2dda, 512 KiB main flash).
- A previously provisioned target whose CCFG is compatible with the image.
  Any required reserved radio firmware must already match the image.

Linux x64, Windows, macOS, other boards and unqualified SRAM compilers
retain their existing loader commands. This does not imply that these other
combinations work on Linux ARM64. Initial device/CCFG provisioning,
locked devices and other silicon/probes are outside this pilot. Automated
hardware qualification covers flash setups; SRAM qualification is manual.

## Install

From the Emporium repository root, use the normal `npm install` workflow
with lifecycle scripts enabled. On Linux ARM64, the optional postinstall
provisions the pinned OpenOCD `0.12.0-dev.2761.cc2340.1` under
`tools/openocd`. The installer and ARM64 manifest are SHA-256 pinned;
the installed contents are checked before use. The hook is a no-op on
other hosts. A provisioning warning does not prevent other tools from
being used; the OpenOCD loader requires a verified installation.

To provision or verify it explicitly (from the repository root):

```sh
node scripts/provision-openocd.cjs
tools/openocd/bin/openocd --version
```

If an existing installation fails the integrity check, inspect it and move
it aside before retrying; the helper does not overwrite it. If npm reports
a lifecycle script restriction, review and enable the required installation
scripts according to your local npm policy.

Linux USB permissions must permit ordinary-user access to the XDS110.
If necessary, ask the system administrator to review/install the bundled
`tools/openocd/share/openocd/contrib/60-openocd.rules` (includes the TI USB
IDs and plugdev/uaccess permissions), reload udev rules and reconnect the
probe. Ensure the appropriate group/session access; routine loading must
not require sudo or Docker. Serial console access is a separate permission.

## Build and load

From the workspace directory:

```sh
../node_modules/.bin/emscript build \
    -u em.prog/em.examples.combo/Ex03_HelloBlinkerTickerButtonP.em.ts \
    -B ti.cc23xx://LP_EM_CC2340R5 \
    -S ti.cc23xx://flash-llvm

cat .emscript/load.sh
../node_modules/.bin/emscript load
```

The generated script should invoke `openocd-program.cjs` on the qualified
host, and `dslite-Cortex_M0P.sh` on Linux x64. The combined `build -l`
command also works. To build with GCC, use `-S ti.cc23xx://flash-gcc`.
For the SRAM LLVM setup, use `-S ti.cc23xx://sram-llvm`. This still
programs main flash at physical load addresses; startup relocates code and
initialized data into SRAM after reset. It is not a RAM-only download.
Use the fully qualified board ID; an unqualified ID
can resolve incorrect board pin defaults.

With exactly one qualified XDS110 attached, selection is automatic. If
multiple XDS110s are attached, explicitly select the intended serial:

```sh
lsusb -d 0451:bef3
# Find the intended probe's serial from sysfs or lsusb -v.
# Replace the example placeholder with its actual eight-character serial.
EM_OPENOCD_XDS110_SERIAL=XXXXXXXX ../node_modules/.bin/emscript load
```

Do not rewire, disconnect, or run another debugger/programmer during a
load. Use the application UART for the console (115200 baud, 8N1,
no flow control). Open the monitor before loading to see startup output.

## Protected-region handling and failure behavior

The helper validates ARM ELF physical load addresses, including initialized
SRAM data, without programming BSS, CCFG or the reserved 16 KiB radio
region. Before erasing, it verifies the programmer/target identity and
compares the image configuration and CRC semantics to the live CCFG,
excluding only the device user record from image compatibility. All
actual CCFG bytes (including the user record) and reserved radio bytes
are verified unchanged before and after programming.

Only application sectors containing image data are erased. Holes within
these sectors are expected to be erased; whole untouched sectors remain
unchanged. Writes and full-sector verification precede reset/run.
A failed preflight must not erase or write anything. A failure during
programming may leave the application partially programmed/halted; no
automatic retry, full-chip erase, or fallback to UniFlash is attempted.
Inspect the error, target and protected-region compatibility before any
intentional recovery. Do not use this loader for initial provisioning.

For diagnostics without flash writes or resets, from the workspace:

```sh
node ti.cc23xx/ti.distro.cc23xx/openocd-preflight.cjs .emscript/.out/main.out
```

The serial environment variable also applies to this command. The
preflight reads CCFG and reserved radio flash into private temporary
files, checks compatibility, shows planned erase ranges, and cleans up
the temporary files. Keep any manually collected device backups private.

## Pilot validation

- Raspberry Pi Debian 13 ARM64: normal npm provisioning; Ex03 build and
  standard load, LED/console/button behavior; independent standalone
  programmer readback preserved the entire CCFG, radio region and all
  flash outside the intended application erase sectors. Ex01 HelloP
  combined build-and-load with automatic unique probe selection passed.
  Ex03 flash-GCC (5,924 application bytes) passed ELF validation, standalone
  programming, LED/console/button checks and all five independent full
  flash/CCFG preservation checks. After compiler-independent routing was
  enabled, standard Emporium flash-GCC build/load, OpenOCD loader selection
  and all three runtime behavior checks also passed (exit 0).
- Raspberry Pi Debian 13 ARM64: Ex03 SRAM-LLVM (5,052 application bytes)
  passed ELF validation, standalone guarded programming, all five independent
  flash/CCFG preservation checks and LED/console/button behavior. A temporary
  software breakpoint at SRAM address 0x20000be8 in `tickCbPrint()` confirmed
  execution in SRAM; the breakpoint was removed and execution resumed.
  With automatic SRAM routing enabled, the standard Emporium build/load
  (same ELF SHA-256) and all three runtime checks passed (exit 0).
  The first independent readback found one anomalous, aligned four-byte
  difference outside the planned sectors at 0x00072314–0x00072317.
  The two halted post-load reads and both earlier standalone SRAM backups
  agreed with the original post-load read outside the erase range. Only
  the new pre-load snapshot differed. This is consistent with a transient
  readback anomaly, not proof of its cause. A controlled retest took two
  identical full main-flash snapshots with halt/wait before and after
  reloading the same image through Emporium. All 512 KiB of main flash and
  2 KiB of CCFG matched byte-for-byte before/after; exit 0. Prefer repeated,
  consistent snapshots when investigating unexpected differences.
- Ubuntu 24.04 x64: Ex03 build, unchanged UniFlash selection, normal load
  and LED/console/button regression passed.
- Offline tests (from the repository root):
  `node --test test/qualification/test-openocd-*.cjs` (26/26 passed on
  the Pi, including the Tcl failure-sequence simulation with `tclsh`).
  Covers provisioning, ELF parsing, boundary/compatibility rejection,
  probe ambiguity, programming failure sequencing and legacy routing.
  Simulated Tcl failure cases do not constitute interrupted-programming
  hardware tests. The helper's exact protected-target checks are scoped
  to the qualified hardware.

See [issue #46](https://github.com/em-foundation/emporium/issues/46) and
[tools-releng PR #16](https://github.com/em-foundation/tools-releng/pull/16)
for qualification history and corresponding source/package provenance.
