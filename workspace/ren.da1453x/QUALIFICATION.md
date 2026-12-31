# Qualification

## Stage 0

| Checkpoint | Qualified at | Result | Evidence |
|---|---|---|---|
| **0.1 ✓** | `2026-12-30T17:06:55-08:00` | DA14531-00 (FCGQFN24), daughterboard `376-04-F`, DA1453x Pro motherboard `610-01-B`, onboard J-Link via SWD, USB1 power, 3.0 V Buck. | Operator confirmation. |
| **0.2 ✓** | `2026-12-30T17:09:51-08:00` | Reference set established. Bench silicon revision unconfirmed for errata applicability. | See 0.2 references below. |
| **0.3 ✓** | `2026-12-30T17:18:43-08:00` | SmartBond SDK6 6.0.24.1464, Arm GCC 10.3.1, and onboard J-Link/SWD. Reference program is stock SDK6 Blinky, loaded directly into SRAM. | SDK source and toolchain checked. Build, load, and LED observation recorded in 0.4. |
| **0.4 ✓** | `2026-12-30T17:33:26-08:00` | Renesas SDK6 Blinky ran on the 0.1 setup. Built with Arm GCC 10.3.1 and the SDK delay routine adapted for GNU assembler. | J-Link verified the 3,992-byte image in SRAM. Operator observed P0_9 blinking. GCC sizes in bytes: text 3,588, data 324, BSS 2,020. |
| **0.5 ✓** | `2026-12-30T18:02:23-08:00` | Cortex-M0+ (Armv6-M/Thumb), 16 MHz CPU clock, 32 MHz crystal/RC sources, and low-power crystal/RC sources. Boot/BLE ROM at `0x07F00000`, OTP at `0x07F80000`, and 48 KiB SRAM at `0x07FC0000` in 16/12/20 KiB banks. Boot ROM can load an SPI flash image into SRAM. The image supplies the stack pointer, reset entry, and NVIC vectors. Shallow idle uses WFI. Extended Sleep supports bank retention and interrupt wake. | Renesas datasheet §§5–11 (see 0.2), local distro source, and 0.4 SWD/SRAM execution. SPI boot and sleep remain bench checks for later stages. |
| **0.6 ✓** | `2026-12-30T18:05:43-08:00` | J2 maps AppBut P0_11, AppLed P0_7, SysLed/D5 P0_9, AppOut/UART2 TX P0_5, and DbgA–D P0_6/4/3/8. SWD uses P0_2/P0_10. SPI flash uses P0_1 for CS, shares P0_4 with DbgB, and shares P0_0 with reset. Bench baseline is USB1 power, 3.0 V Buck. | [Board config](ren.distro.da1453x/em-boards), [board PNG](Board-DA14531_PRO_DK.png), and 0.4 SWD and D5 confirmation. Remaining signals and instrument hookups are documented only. |

**0.2 references**

- [DA14531 datasheet and register reference, Rev. 3.8](https://www.renesas.com/en/document/dst/da14531-datasheet)
- [Pro Kit guide UM-B-169, Rev. 1.2](https://www.renesas.com/en/document/mat/da1453x-pro-development-kit-hardware-user-manual)
- [610-01-B schematic](https://www.renesas.com/en/document/sch/da1453x-pro-development-kit-610-01-b-schematic)
- [daughterboard schematic and layout, UM-B-114 Rev. 1.7, pp. 58–59](https://www.renesas.com/en/document/mat/um-b-114-da14531-development-kit-pro-hardware-user-manual#page=58)
- [CE0001 errata, Rev. 1.1](https://www.renesas.com/en/document/dve/da14531-errata-datasheet)

## Stage 1

| Checkpoint | Qualified at | Result | Evidence |
|---|---|---|---|
| **1.1 ✓** | `2026-12-30T19:25:01-08:00` | Package marker, qualification record, distro and Gists buckets, and BuildC composite verified. | Local package inspection. |
