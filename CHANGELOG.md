# Changelog

## release-26.12

* Added Energy Efficiency tours (104)
* Completed the EM•Tours 100-level curriculum
* Integrated EM•Scope into EM•Builder
* Added supplied captures and PPK2 workflows
* Added energy projections and EM•eralds comparisons
* Generalized SleepyRunner with BusyWait, CoreMark, and Pause
* Adopted LLVM as the default compiler for ARM and RISC-V targets, replacing the SEGGER compiler dependency
* Added GCC as an alternative compiler, with automated cross-platform toolchain provisioning
* Consolidated Nordic nRF54 support into a single multi-board, multi-MCU, multi-CPU distro
* Added Nordic nRF54LM20B DK support
* Added Silicon Labs EFR32xG22E Explorer Kit support
* Added TI CC27xx distro support for CC2755P10
* Improved CC23xx SRAM startup and Flash power settings
* Improved EM•Builder Board and Setup selection
* Added EMS-LAG for AI-assisted EM•Script development
* Added Saleae Logic 2 guidance to CoreMark tour 102/08
* Added tooling links and What's New to EM•Home
* Removed generated tour screenshots from version control
* Updated cross-platform J-Link installer provisioning
* Requires Node.js 22.15.0 or later
* EM•Script CLI pinned to 26.4.3
* EM•Builder pinned to 26.4.4
* EM•Scope pinned to 26.2.4
* SEGGER J-Link pinned to 9.82.0-b
* TI UniFlash pinned to 9.2.0-a

## release-26.10

* Added Distro Packages tours (103)
* Added distro build and register-access workflows
* Added timers, interrupts, sleep, and GPIO examples
* Added distro gallery spanning Raspberry Pi, nRF52, and CC23xx
* Improved Tour Guide source folding and Content-view reveal
* Improved board/setup behavior for distro development workflows
* Added GNU linker-script and map-file VS Code support
* Added Raspberry Pi `load.sh` support for simulator workflows
* EM•Script pinned to 26.3.4
* EM•Builder pinned to 26.3.0
* Validated released tour metadata

## release-26.09

* Added CoreMark tours (102)
* Added portable CoreMark implementation in EM•Script
* Added ActiveRunner and SleepyRunner benchmark modes
* Added real-hardware support for nRF52, nRF54, and CC23xx
* Added real-hardware build, load, and serial workflows
* Added PulseView capture with low-cost logic analyzers
* Added current-board highlighting in EM•Builder
* EM•Script pinned to 26.3.4
* EM•Builder pinned to 26.2.2
* Improved Linux J-Link packaging
* Added Linux XDS110 setup for TI UniFlash
* Validated Windows, macOS, and Linux host workflows
* Validated released tour metadata

### Note

* Linux TI UniFlash users must run `tools/ti-uniflash/udev_rules.sh` once before loading TI hardware.

## release-26.08

* First public EM•porium release
* Added Welcome Aboard tours (100)
* Added Basic Examples tours (101)
* Added source-control workflow guidance
* Added clone-local VS Code environment
* Added `npm start` launch/provision workflow
* Added reset/refresh launch support
* Updated EM•Builder and EMS toolchain pins
* Fixed `$table` `for...of` iteration translation
* Validated Basic and Combo examples
