# Qualification

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 0 — Establish the platform</strong></summary>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>0.1 — Physical target</strong></summary>

**Passed** · `2026-12-30T17:06:55-08:00`

DA14531-00 (FCGQFN24), daughterboard `376-04-F`, DA1453x Pro motherboard `610-01-B`, onboard J-Link via SWD, USB1 power, 3.0 V Buck.

Operator confirmation.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>0.2 — Authoritative references</strong></summary>

**Passed** · `2026-12-30T17:09:51-08:00`

Reference set established. Bench silicon revision unconfirmed for errata applicability.

**References**

- [DA14531 datasheet and register reference, Rev. 3.8](https://www.renesas.com/en/document/dst/da14531-datasheet)
- [Pro Kit guide UM-B-169, Rev. 1.2](https://www.renesas.com/en/document/mat/da1453x-pro-development-kit-hardware-user-manual)
- [610-01-B schematic](https://www.renesas.com/en/document/sch/da1453x-pro-development-kit-610-01-b-schematic)
- [daughterboard schematic and layout, UM-B-114 Rev. 1.7, pp. 58–59](https://www.renesas.com/en/document/mat/um-b-114-da14531-development-kit-pro-hardware-user-manual#page=58)
- [CE0001 errata, Rev. 1.1](https://www.renesas.com/en/document/dve/da14531-errata-datasheet)

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>0.3 — Independent development environment</strong></summary>

**Passed** · `2026-12-30T17:18:43-08:00`

SmartBond SDK6 6.0.24.1464, Arm GCC 10.3.1, and onboard J-Link/SWD. Reference program is stock SDK6 Blinky, loaded directly into SRAM.

SDK source and toolchain checked. Build, load, and LED observation recorded in 0.4.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>0.4 — Known-good reference software</strong></summary>

**Passed** · `2026-12-30T17:33:26-08:00`

Renesas SDK6 Blinky ran on the 0.1 setup. Built with Arm GCC 10.3.1 and the SDK delay routine adapted for GNU assembler.

J-Link verified the 3,992-byte image in SRAM. Operator observed P0_9 blinking. GCC sizes in bytes: text 3,588, data 324, BSS 2,020.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>0.5 — MCU architecture</strong></summary>

**Passed** · `2026-12-30T18:02:23-08:00`

Cortex-M0+ (Armv6-M/Thumb), 16 MHz CPU clock, 32 MHz crystal/RC sources, and low-power crystal/RC sources. Boot/BLE ROM at `0x07F00000`, OTP at `0x07F80000`, and 48 KiB SRAM at `0x07FC0000` in 16/12/20 KiB banks. Boot ROM can load an SPI flash image into SRAM. The image supplies the stack pointer, reset entry, and NVIC vectors. Shallow idle uses WFI. Extended Sleep supports bank retention and interrupt wake.

Renesas datasheet §§5–11 (see 0.2), local distro source, and 0.4 SWD/SRAM execution. SPI boot and sleep remain bench checks for later stages.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>0.6 — Board and bench mapping</strong></summary>

**Passed** · `2026-12-30T18:05:43-08:00`

J2 maps AppBut P0_11, AppLed P0_7, SysLed/D5 P0_9, AppOut/UART2 TX P0_5, and DbgA–D P0_6/4/3/8. SWD uses P0_2/P0_10. SPI flash uses P0_1 for CS, shares P0_4 with DbgB, and shares P0_0 with reset. Bench baseline is USB1 power, 3.0 V Buck.

[Board config](ren.distro.da1453x/em-boards), [board PNG](Board-DA14531_PRO_DK.png), and 0.4 SWD and D5 confirmation. Remaining signals and instrument hookups are documented only.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 1 — Bare-metal bring-up</strong></summary>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>1.1 — Distro skeleton</strong></summary>

**Passed** · `2026-12-30T19:25:01-08:00`

Package marker, qualification record, distro and Gists buckets, and BuildC composite verified.

Local package inspection.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>1.2 — First empty build</strong></summary>

**Passed** · `2026-12-31T03:34:23.298Z`

Ex00 built. Text 148 B, const/data/BSS 0 B.

CLI and EM•Builder matched.

**1.2 build details**

Bare-metal, LLVM -Oz, image signature `ad9c0072`. Generated C++, map, and vectors checked.

**1.2 source files used**

[BuildC.em.ts](ren.distro.da1453x/BuildC.em.ts), [StartupC.em.ts](ren.distro.da1453x/StartupC.em.ts), [setup-default.ini](setup-default.ini), [setup-sram-llvm.ini](setup-sram-llvm.ini), [Ex00_EmptyP.em.ts](../em.prog/em.examples.basic/Ex00_EmptyP.em.ts).

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>1.3 — Native GPIO Gist build</strong></summary>

**Passed** · `2026-12-30T19:52:05-08:00`

`GpioNatG` built with `<bare-metal>` and `ren.da1453x://default`. The generated C++ uses native 16-bit register operations to freeze the watchdog, configure P0_9, and drive D5 high. Hardware execution belongs to 1.4.

Text 184 B (+36 B over Ex00), const/data/BSS 0 B, binary 360 B, image signature `153baab2`.

**Files** · No source files were added or changed in this run. The build used the existing [GpioNatG.em.ts](ren.gists.da1453x/GpioNatG.em.ts) and [Renesas da14531.h](ren.distro.da1453x/inc/da14531.h). It generated `.emscript/ren.gists.da1453x/GpioNatG.cpp` and refreshed the build outputs in `.emscript/.out/`.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>1.4 — First native execution and loading</strong></summary>

**Passed** · `2026-12-31T03:58:44.975Z`

The normal generated loader used J-Link/SWD to program and verify the `GpioNatG` image in motherboard SPI flash, then reset into Boot ROM. The operator confirmed D5 stayed on after loading and returned to steady on after SW1 reset.

The operator also completed EM•Builder Build + Load for `GpioNatG` using `<bare-metal>` and `ren.da1453x://default`. Its image signature matched 1.3 (`153baab2`).

**Files** · No source files added or changed. The generated `.emscript/load.sh` used the existing [DA14531 loader](ren.distro.da1453x/load-da14531.sh) and produced `.emscript/.out/main.out.spi.bin` for programming.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>1.5 — Register facade and equivalent GPIO execution</strong></summary>

**Passed** · `2026-12-30T20:00:28-08:00`

Fresh `GpioNatG` and `GpioRegG` builds used `<bare-metal>` and `ren.da1453x://default` (LLVM -Oz). Generated C++ showed equivalent 16-bit register operations. The 360 B binaries matched byte for byte. Both reported text 184 B, const/data/BSS 0 B, and image signature `153baab2`.

The operator loaded `GpioRegG` through EM•Builder and confirmed D5 stayed on. Build + Load completed at `2026-12-31T03:57:15.244Z` with the same reported signature.

**Files** · No source changes. Inputs included [GpioNatG.em.ts](ren.gists.da1453x/GpioNatG.em.ts), [GpioRegG.em.ts](ren.gists.da1453x/GpioRegG.em.ts), the existing [REGS facade](ren.distro.da1453x/REGS.em.ts), and [setup-sram-llvm.ini](setup-sram-llvm.ini). The facade generator [genregs.ts](ren.distro.da1453x/genregs.ts) was present. The builds regenerated the Gist C++ and binary outputs.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>1.6 — Bare-metal UART execution</strong></summary>

**Passed** · `2026-12-30T20:08:41-08:00`

`UartRegG` built with `<bare-metal>` and `ren.da1453x://default`. J-Link programmed and verified the image in SPI flash. USB serial monitor displayed `OK` followed by a newline after reset at nominal 115200 baud, 8N1. Exact CR/LF bytes and bit timing were not measured.

After initial silence, the operator restored the motherboard RxTx shunt at J1 pins 19–20 to its default position. The successful run used the default jumpers.

Text 300 B, const/data/BSS 0 B, binary 476 B, image signature `708cae37`.

**Files** · No source changes. The build used [UartRegG.em.ts](ren.gists.da1453x/UartRegG.em.ts) and the existing [REGS facade](ren.distro.da1453x/REGS.em.ts). It regenerated the Gist C++ and SPI image.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>1.7 — Logic 2 instrumentation</strong></summary>

**Passed** · `2026-12-30T20:25:26-08:00`

The capture run started at `2026-12-30T20:16:23-08:00`. Logic 2 automation detected one physical analyzer. Untriggered captures at 24 MS/s started before the normal SPI load and stopped after it completed.

- `GpioRegG`: D7 (SysLed/P0_9) rose and stayed high through capture end.
- `UartRegG`: D0 (AppOut/P0_5) decoded `4F 4B 0D 0A` with valid 8N1 framing. Median bit time 8.6875 µs, approximately 115,108 baud.

No source files added or changed. Both captures were exported to CSV and inspected. The manual capture exercise was optional for this run.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 2 — Basic services</strong></summary>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>2.1 — First portable program: EmptyP</strong></summary>

**Passed** · `2026-12-31T10:36:24-08:00`

Stock `Ex00_EmptyP` built for `ren.da1453x://DA14531_PRO_DK`. The CLI selected `ren.da1453x://default` automatically. The normal generated loader programmed and verified SPI flash.

Text 1,796 B, const/data 0 B, BSS 20 B, binary 1,972 B, image signature `09be2a2a`.

An untriggered 24 MS/s Saleae capture showed two D7/SysLed startup winks, then D0/AppOut sent `00 00`, thirteen `03` bytes, and final `04`. SysLed went high at halt and stayed high through capture end. Raw capture was inspected at the reusable `.debug/digital.csv` path.

**Files** · No source changes. Used the existing [board definition](ren.distro.da1453x/em-boards), [BoardC](ren.distro.da1453x/BoardC.em.ts), Renesas MCU providers, shared [BoardController](../em.core/em.utils/BoardController.em.ts), and stock [EmptyP](../em.prog/em.examples.basic/Ex00_EmptyP.em.ts).

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>2.2 — Portable console: HelloP</strong></summary>

**Passed** · `2026-12-31T10:47:44-08:00`

Stock `Ex01_HelloP` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default`. The normal SPI loader verified programming. Text 1,816 B, const 16 B, data 0 B, BSS 20 B, binary 2,008 B, image signature `e77c76a8`.

An untriggered 24 MS/s Logic 2 capture decoded `00 00`, thirteen `03` bytes, `hello world\r\n`, and final `04` on D0/AppOut. D7/SysLed winked twice at startup, then went high at halt and stayed high through capture end. The reusable `.debug/digital.csv` export was inspected.

**Files** · No source changes. Stock [HelloP](../em.prog/em.examples.basic/Ex01_HelloP.em.ts) used the [shared Console](../em.core/em.lang/Console.em.ts) and existing [BoardC](ren.distro.da1453x/BoardC.em.ts) UART2 binding.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>2.3 — BlinkerP: GPIO and BusyWait</strong></summary>

**Passed with accepted timing deviation** · `2026-12-31T11:02:56-08:00`

Stock `Ex02_BlinkerP` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default`. The normal SPI loader verified programming. Text 1,852 B, const/data 0 B, BSS 20 B, binary 2,028 B, image signature `2110cf50`.

Untriggered Logic 2 capture at 24 MS/s showed D6/AppLed assert, toggle ten times, and turn off 0.50 µs after the final toggle. The ten wait intervals averaged 562.621 ms against 500 ms nominal (+12.5%). Bob accepted the deviation at BusyWait scalar 2. D0 showed standard startup and final `04`, and D7 stayed high at halt. Used the reusable `.debug/digital.csv` export.

**Files** · No source changes. Used stock [BlinkerP](../em.prog/em.examples.basic/Ex02_BlinkerP.em.ts), [BoardC](ren.distro.da1453x/BoardC.em.ts), and [BusyWait](../em.core/em.utils/BusyWait.em.ts).

**BusyWait scalar calibration** · `2026-12-31T14:57:56-08:00`

Fresh BlinkerP runs used the same Renesas board and default setup, verified SPI loads, and untriggered Logic 2 captures at 24 MS/s. Generated C++ confirmed each effective scalar. Each run produced ten timed toggles, cleanup, and a steady high SysLed at halt. Errors are relative to the nominal 500 ms wait.

| CLI scalarDelta | Effective scalar | Mean interval | Error | Text / const / data / BSS (B) | Image |
|---|---:|---:|---:|---|---|
| -1 | 1 | 281.311392 ms | -43.737722% | 1848 / 0 / 0 / 20 | 2024 B, `f7ed0d5a` |
| 0 | 2 | 562.621292 ms | +12.524258% | 1852 / 0 / 0 / 20 | 2028 B, `2110cf50` |
| +1 | 3 | 750.161188 ms | +50.032238% | 1852 / 0 / 0 / 20 | 2028 B, `ae8a12a9` |
| Omitted | 2 | 562.621221 ms | +12.524244% | 1852 / 0 / 0 / 20 | 2028 B, `2110cf50` |

The measured steps were 281.310 ms from scalar 1 to 2 and 187.540 ms from 2 to 3. Integer adjustment was coarse and the steps were unequal with this build. Scalar 2 was closest to 500 ms among the tested settings. Explicit zero and omitted override produced identical binaries, also matching the fresh pre-edit baseline.

**Files** · Shared [BusyWait](../em.core/em.utils/BusyWait.em.ts) applies the numeric property in meta construction after BoardC sets the nominal scalar, with a default delta of zero. The caller supplies a valid integer delta that keeps the effective scalar in 1–255. BoardC was unchanged. The final no-override run reused `.debug/digital.csv`.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>2.4 — DebugP: Real-time instrumentation</strong></summary>

**Passed** · `2026-12-31T11:07:13-08:00`

Stock `Ex03_DebugP` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default`. The normal SPI loader verified programming. Text 2,292 B, const 60 B, data 0 B, BSS 20 B, binary 2,528 B, image signature `7530015b`.

Logic 2 at 24 MS/s captured three 3.625 µs DbgA startup pulses, twelve DbgD brackets of 562.620 ms, and eleven DbgC bursts with pulse counts 1, 2, 3, 4, 1, 2, 3, 4, 1, 2, 3. D0 matched all 433 startup and output bytes, including binary and formatted records for counts 1000–1010. Count 1011 intentionally failed. SysLed repeated the two-wink failure pattern, and D0 had no final EOT.

The initial falling-edge trigger caught the reset transition. A D1 low pulse of 1–15 µs isolated the startup marker. Start the capture, invoke the loader as soon as the API returns, and allow 10 s after the trigger before exporting. No extra arming delay was used. In the successful trace, reset preceded the marker by about 179 ms, and the SysLed failure pattern began 8.14 s after the marker. On retry the loader confirmed that flash contents already matched. Used the reusable `.debug/digital.csv` export.

**Files** · No source changes. Used stock [DebugP](../em.prog/em.examples.basic/Ex03_DebugP.em.ts) and existing BoardC, MCU, Debug, and Console support.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>2.5 — FiberP: Cooperative scheduling</strong></summary>

**Passed** · `2026-12-31T11:11:21-08:00`

Stock `Ex04_FiberP` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default`. The normal SPI loader verified programming. Text 2,628 B, const 32 B, data 16 B, BSS 28 B, binary 2,852 B, image signature `fa6b2674`.

At 24 MS/s, the same DbgA short-pulse trigger captured three 3.625 µs startup pulses. D2/DbgB went low during startup and stayed low. D6/AppLed toggled ten times, averaging 562.628 ms between toggles, consistent with the accepted BusyWait deviation in 2.3. Each toggle was followed by a 6.0 µs D4/DbgD low pulse marking callback repost and redispatch. D0 showed standard startup and final `04`. SysLed stayed high at halt. Used the reusable `.debug/digital.csv` export.

**Files** · No source changes. Used stock [FiberP](../em.prog/em.examples.basic/Ex04_FiberP.em.ts), shared [FiberMgr](../em.core/em.utils/FiberMgr.em.ts), and the existing Renesas [Idle provider](ren.mcu.da1453x/Idle.em.ts).

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 3 — Timers and interrupts</strong></summary>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>3.1 — OneShot1P: First hardware interrupt</strong></summary>

**Passed** · `2026-12-31T11:20:06-08:00`

Stock Ex08_OneShot1P built for ren.da1453x://DA14531_PRO_DK with ren.da1453x://default. Normal SPI programming verified. Text 2,696 B, const 32 B, data 0 B, BSS 24 B, binary 2,904 B, image signature `666b229b`.

Triggered Logic 2 capture at 24 MS/s showed five D4/DbgD iteration markers and five D6/AppLed pulses of 5.627 ms, consistent with the accepted BusyWait deviation. Each D2/DbgB shallow-idle interval lasted approximately 1.0001 s, ending roughly 6 µs before its single D3/DbgC callback pulse. D0 decoded the startup record and final `04`, and D7/SysLed held high at halt.

**Files** · No source changes. Used [BuildC](ren.distro.da1453x/BuildC.em.ts), [Timer0](ren.mcu.da1453x/OneShotTimer0.em.ts), [Idle](ren.mcu.da1453x/Idle.em.ts), and [OneShot1P](../em.prog/em.examples.basic/Ex08_OneShot1P.em.ts). Capture exported to reusable `.debug/digital.csv`.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>3.2 — OneShot2P: Interrupt-driven fibers</strong></summary>

**Passed** · `2026-12-31T11:21:17-08:00`

Stock Ex09_OneShot2P built for ren.da1453x://DA14531_PRO_DK with ren.da1453x://default. Normal SPI programming verified. Text 2,804 B, const 32 B, data 16 B, BSS 28 B, binary 3,028 B, image signature `9116cdcb`.

DbgA-triggered Logic 2 capture at 24 MS/s showed five D6/AppLed pulses of 5.627 ms and five D2/DbgB shallow-idle intervals of about 1.00025 s. Each idle exit preceded one D3/DbgC callback marker by about 6 µs. Each callback was followed about 14.8 µs later by a D4/DbgD fiber dispatch marker. There were six dispatches in all, including the initial dispatch and the final dispatch that halted. D0 decoded standard startup and final `04`, and D7/SysLed held high at halt.

**Files** · No source changes. Used [OneShot2P](../em.prog/em.examples.basic/Ex09_OneShot2P.em.ts), [FiberMgr](../em.core/em.utils/FiberMgr.em.ts), and the existing Timer0 and Idle providers. Capture exported to reusable `.debug/digital.csv`.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>3.3 — OneShot3P: Hardware-assisted polling</strong></summary>

**Passed** · `2026-12-31T11:22:25-08:00`

Stock Ex10_OneShot3P built for ren.da1453x://DA14531_PRO_DK with ren.da1453x://default. Normal SPI programming verified. Text 2,904 B, const 32 B, data 16 B, BSS 32 B, binary 3,128 B, image signature `4242f009`.

Generated main.cpp bound both Poller and the application OneShot to the same Renesas Timer0 provider, with Poller use_busy false. DbgA-triggered Logic 2 capture at 24 MS/s showed five D6/AppLed pulses of 5.129–5.155 ms. Each included a roughly 5 ms D2/DbgB shallow-idle interval, and was followed by a roughly 1.00024–1.00026 s idle interval. The five long waits each ended with a D3/DbgC callback followed by D4/DbgD fiber dispatch. D0 decoded standard startup and final `04`, and D7/SysLed held high at halt.

**Files** · No source changes. Used [OneShot3P](../em.prog/em.examples.basic/Ex10_OneShot3P.em.ts), [Poller](../em.core/em.mcu/Poller.em.ts), and the existing Timer0 and Idle providers. Capture exported to reusable `.debug/digital.csv`.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 4 — RTC, alarms, and tickers</strong></summary>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>4.1 — UptimeP: Portable timekeeping</strong></summary>

**Passed** · `2026-12-31T15:29:21-08:00`

Stock `Ex14_UptimeP` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default`. No Idle override was applied. The program used BusyWait and did not exercise sleep or the RTC alarm. The normal SPI loader verified the image. Text 2,696 B, const 52 B, data 0 B, BSS 20 B, binary 2,924 B, image signature `fa131bbb`.

A 24 MS/s DbgA-triggered Logic 2 capture decoded five increasing D0 timestamps: `0T00:00:01.909`, `0T00:00:02.479`, `0T00:00:03.039`, `0T00:00:03.599`, and `0T00:00:04.159`. The RTC reads advanced by 570, 560, 560, and 560 ms at 10 ms RTC resolution. Corresponding DbgD bracket intervals were 563.894, 564.015, 563.901, and 563.903 ms. First-to-last elapsed time was 2,250 ms by RTC and 2,255.713 ms by Saleae (−5.713 ms, −0.253% over this capture, including RTC quantization). DbgD read brackets were 25.500–25.541 µs, including instrumentation. UART ended with `04`, and SysLed held high at halt.

**Files** · No source changes for this run. Used stock [UptimeP](../em.prog/em.examples.basic/Ex14_UptimeP.em.ts), the shared UptimerRtc binding, and the existing [RTC provider](ren.mcu.da1453x/Rtc.em.ts). Inspected the reusable `.debug/digital.csv` export.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>4.2 — Alarm1P: RTC alarm interrupts</strong></summary>

**Passed** · `2026-12-31T15:31:56-08:00`

Stock `Ex11_Alarm1P` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and `-D em.hal/IdleI.minLevel=1`. Generated code resolved the minimum to 1. The DbgB two-pulse shallow-idle markers and wake edges verified the effective mode. The loader verified the SPI image. Text 3,704 B, const 32 B, data 32 B, BSS 32 B, binary 3,944 B, image signature `fe8e67b5`.

At 24 MS/s, the DbgA-triggered capture showed five AppLed winks of 100.210–100.213 ms. The five RTC shallow-idle intervals measured 541.008, 1,904.291, 651.403, 1,904.277, and 651.402 ms against alternating requests of 750 and 2,000 ms. Relative deadlines use the RTC time rounded down to a quarter-second before adding the requested delay. Each RTC wake preceded a DbgC fiber marker by about 20.4 µs. The initial fiber ran immediately, and the last wake dispatched the halt. UART sent final `04` and SysLed held high.

**Files** · Used stock [Alarm1P](../em.prog/em.examples.basic/Ex11_Alarm1P.em.ts), [AlarmMgr](../em.core/em.utils/AlarmMgr.em.ts), and the DA14531 [RTC](ren.mcu.da1453x/Rtc.em.ts) and [Idle](ren.mcu.da1453x/Idle.em.ts) providers. The Idle minimum was the previously verified source change. No additional source edits were needed. Used the reusable `.debug/digital.csv` export.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>4.3 — Alarm2P: Aligned alarms</strong></summary>

**Passed** · `2026-12-31T15:33:35-08:00`

Stock `Ex12_Alarm2P` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and `-D em.hal/IdleI.minLevel=1`. Generated code resolved the minimum to 1, and DbgB showed the shallow-idle pattern. Normal SPI load completed. Text 3,708 B, const 32 B, data 32 B, BSS 32 B, binary 3,948 B, image signature `b8a19291`.

A 24 MS/s DbgA-triggered capture showed five AppLed winks of 5.139, 100.215, 5.131, 100.215, and 5.131 ms. Short winks matched the hardware-assisted 5.129–5.155 ms range in 3.3. The first fiber dispatch preceded the first aligned wake by 142.771 ms. Subsequent DbgC intervals were 1,503.512, 1,503.502, 1,503.526, and 1,493.554 ms, including the final dispatch to halt. The differing wink widths did not accumulate in the wake cadence. D0 sent final `04`, and SysLed held high at halt.

**Files** · No source changes. Used stock [Alarm2P](../em.prog/em.examples.basic/Ex12_Alarm2P.em.ts) with the existing RTC, OneShot, and Idle providers. Inspected the reusable `.debug/digital.csv` export.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>4.4 — TickerP: Concurrent periodic timers</strong></summary>

**Passed** · `2026-12-31T15:35:17-08:00`

Stock `Ex13_TickerP` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and `-D em.hal/IdleI.minLevel=1`. Generated code resolved the minimum to 1, and DbgB showed shallow-idle entry and wake. The normal SPI load completed. Text 3,816 B, const 32 B, data 88 B, BSS 32 B, binary 4,112 B, image signature `9d7df350`.

A 24 MS/s DbgA-triggered capture showed five DbgC/AppLed winks and seven DbgD/SysLed ticker winks, excluding startup and final halt activity. The nominal 1.5 s AppLed intervals were 1,495.821, 1,493.026, 1,500.686, and 1,503.484 ms. The nominal 1 s SysLed dispatch intervals were 1,095.662, 895.047, 996.042, 1,102.625, 902.022, and 1,002.321 ms. At the two shared deadlines before halt, AppLed ran first and delayed SysLed dispatch by 100.302 and 100.305 ms, consistent with the AppLed wink. The following SysLed interval shortened as the schedule returned to its grid. The sixth AppLed callback halted before its marker or wink and before the coincident SysLed callback. D0 sent final `04` and SysLed held high.

**Files** · No source changes. Used stock [TickerP](../em.prog/em.examples.basic/Ex13_TickerP.em.ts), shared [TickerMgr](../em.core/em.utils/TickerMgr.em.ts), and the existing RTC, OneShot, and Idle providers. Inspected the reusable `.debug/digital.csv` export.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 5 — Deep-sleep operation</strong></summary>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>5.1 — Alarm1P: First deep-sleep wakeup</strong></summary>

**Passed** · `2026-12-31T15:47:30-08:00`

Stock `Ex11_Alarm1P` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and no Idle override. Generated code resolved `min_level=0` and selected the DA14531 Extended Sleep path for level-zero RTC waits: set SLEEPDEEP, execute WFI, then restore the crystal clock on wake. The normal SPI loader programmed and verified the image. Text 3,688 B, const 32 B, data 28 B, BSS 36 B, binary 3,924 B, image signature `6b9a9c40`.

A 24 MS/s DbgA-triggered capture showed five three-pulse DbgB sleep-entry markers and five RTC wakes. From the final entry-marker rise to the wake transition, the intervals were 544.814, 1,902.366, 646.035, 1,890.314, and 651.330 ms, comparable to the shallow-idle intervals in 4.2. The five driven AppLed winks measured 100.195–100.234 ms and were correlated with the DbgC fiber markers. Additional AppLed and debug edges at sleep/wake boundaries were excluded from the wink count. The retained application state progressed through all five waits. The full startup framing and final `04` decoded, and SysLed held high for 4.60 s after halt with no observed restart. SRAM bank retention and sleep current were not independently measured in this run.

**Files** · No source changes. Used stock [Alarm1P](../em.prog/em.examples.basic/Ex11_Alarm1P.em.ts) with the existing [Idle](ren.mcu.da1453x/Idle.em.ts) and [RTC](ren.mcu.da1453x/Rtc.em.ts) providers. Inspected the reusable `.debug/digital.csv` export.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>5.2 — Alarm2P: Combined sleep and pause</strong></summary>

**Passed** · `2026-12-31T15:52:55-08:00`

Stock `Ex12_Alarm2P` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and no Idle override. Generated `min_level=0`. The normal SPI loader verified the image. Text 3,692 B, const 32 B, data 28 B, BSS 36 B, binary 3,928 B, image signature `22e6c695`.

A 24 MS/s DbgA-triggered capture showed two-pulse DbgB shallow-pause markers during OneShot winks and three-pulse Extended Sleep entry markers before each RTC wait. The five driven D6 winks were 5.148, 100.217, 5.134, 100.203, and 5.139 ms, comparable to 4.3. After the first short alignment interval, the four DbgC fiber intervals were 1,493.022, 1,493.713, 1,503.401, and 1,503.432 ms, including the dispatch to halt. Brief wake-related pin edges were excluded by correlating with the fiber marker. D0 sent final `04`, and SysLed held high at halt.

**Files** · No source changes. Used stock [Alarm2P](../em.prog/em.examples.basic/Ex12_Alarm2P.em.ts) and the existing RTC, OneShot, and Idle providers. Inspected the reusable `.debug/digital.csv` export.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>5.3 — TickerP: Concurrent tickers during deep sleep</strong></summary>

**Passed** · `2026-12-31T15:54:17-08:00`

Stock `Ex13_TickerP` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and no Idle override. Generated `min_level=0`. The normal SPI loader verified the image. Text 3,804 B, const 32 B, data 84 B, BSS 36 B, binary 4,096 B, image signature `63492723`.

At 24 MS/s, DbgB showed repeated three-pulse Extended Sleep entries and two-pulse shallow pauses during OneShot LED timing. Correlating DbgC and DbgD with the driven pulses separated five AppLed and seven SysLed ticker winks from startup, sleep-boundary transients, and final halt. AppLed dispatch intervals were 1,502.671, 1,492.960, 1,492.950, and 1,502.713 ms. SysLed dispatch intervals were 1,101.845, 894.982, 995.350, 1,095.578, 901.272, and 1,002.267 ms. At both shared deadlines before halt, AppLed ran first, with SysLed dispatched 100.304 ms later and returning to its grid on the following tick, as in 4.4. The terminal callback halted before the coincident SysLed callback. D0 sent `04`, and SysLed held high at halt.

**Files** · No source changes. Used stock [TickerP](../em.prog/em.examples.basic/Ex13_TickerP.em.ts) with the existing TickerMgr, RTC, OneShot, and Idle providers. Inspected the reusable `.debug/digital.csv` export.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>5.4 — DeepSleepP: Sustained sleep and recovery</strong></summary>

**Passed** · `2026-12-31T16:00:35-08:00`

Stock `Ex15_DeepSleepP` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and no Idle override. Generated `min_level=0`. Text 2,664 B, const 72 B, data 0 B, BSS 20 B, binary 2,912 B, image signature `6bc1f637`.

The verified SPI load booted normally, announced `Entering deep sleep`, and emitted the three-pulse DbgB sleep-entry marker. The 24 MS/s capture showed no unexpected wake, fault, or restart for 10.671 s after the marker. While the target slept, the normal loader rewrote and verified SPI flash with stock HelloP. The resulting capture showed the full startup sequence, `hello world`, and EOT. HelloP sizes were text 1,816 B, const 16 B, data 0 B, BSS 20 B, signature `e77c76a8`. DeepSleepP was then restored and verified in flash.

The operator's power-cycle capture, exported to `.debug/digital.csv`, showed a 2.238 s all-low interval, then the DbgA startup marker, two SysLed winks, the full UART preamble and sleep announcement, and the DbgB sleep-entry marker. No subsequent UART edges or restart were observed in the remaining 5.570 s. Sleep current is a separate measurement in 5.5.

**Files** · No source changes. Used stock [DeepSleepP](../em.prog/em.examples.basic/Ex15_DeepSleepP.em.ts), [HelloP](../em.prog/em.examples.basic/Ex01_HelloP.em.ts), and the normal generated loader.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>5.5 — Initial sleep-power characterization</strong></summary>

**Passed** · `2026-12-31T17:53:31-08:00`

Stock Ex15_DeepSleepP on `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default`. EM•Scope 27.0.1 ran `grab --raw -PA -d 10 -v 3.0` at 100 kS/s. The PPK2 measured the MCU high rail in series at daughterboard J2 at nominal 3.0 V Buck. Both runs used the same measurement arrangement and SW1 reset cue. Startup activity was followed by a steady plateau. Analyzed 7–10 s in each trace. Default-image cold boot was verified separately in 5.4.

| Mode | Mean current | Nominal power | Text / const / data / BSS (B) | Binary / signature |
|---|---:|---:|---|---|
| Extended Sleep, override omitted | 1.182 µA | 3.547 µW | 2664 / 72 / 0 / 20 | 2912 B / `6bc1f637` |
| Shallow WFI, `-D em.hal/IdleI.minLevel=1` | 388.250 µA | 1.165 mW | 2668 / 72 / 4 / 16 | 2920 B / `3d3c25c0` |

Extended Sleep drew about 1/328 of the shallow current. The source configures RCX and retains SysRAM1/2 (28 KiB), with SysRAM3 powered down in sleep. The [Renesas datasheet](https://www.renesas.com/en/document/dst/da14531-datasheet#page=35) lists 1.2 µA typical with 20 KiB and 1.6 µA with 48 KiB retained under its RCX high-rail conditions. The measured floor is comparable in scale, with a different retention and trim configuration.

**Stage 8 baseline** · Use the measured values, setup, and analysis window above for comparison. The raw scratch traces were analyzed and then recycled. The first deep capture hit a Windows serial invalid-handle error. The retry with direct serial access succeeded. The final build restored the no-override signature `6bc1f637`. The board remained in ammeter mode with the shallow image in flash.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 6 — GPIO edge interrupts and buttons</strong></summary>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>6.1 — Button1P: GPIO edge interrupts</strong></summary>

**Passed with a release retrigger observed** · `2026-12-31T18:11:30-08:00`

Stock `Ex05_Button1P` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and `-D em.hal/IdleI.minLevel=1`. Generated code confirmed the floor and DbgB showed wake from shallow idle. Normal SPI programming verified. Text 2,892 B, const 44 B, data 4 B, BSS 24 B, binary 3,116 B, signature `94b33bd8`.

In a 30.016 s untriggered Logic 2 capture at 24 MS/s, three active-low D5/SW2 holds measured 150.865, 54.587, and 404.977 ms. Each falling edge produced a DbgC handler marker about 5.6 µs later and an AppLed wink of 5.138–5.152 ms. All three releases were visible. At the third release, two additional handler markers and one extra 5.129 ms wink were observed. Bob reports visible intermittent bounce on the external AppLed. Saleae showed no separate falling edge on D5 at that release, so the exact cause of the retrigger is unresolved. Raw edge handling was demonstrated on all three deliberate presses. Debounce is evaluated in 6.3.

**Files** · No source changes. Used stock [Button1P](../em.prog/em.examples.basic/Ex05_Button1P.em.ts) with existing [EdgeT](ren.mcu.da1453x/EdgeT.em.ts), EdgeAux, and BoardC.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>6.2 — Button2P: Edge-driven fibers</strong></summary>

**Passed with release retriggers observed** · `2026-12-31T18:15:35-08:00`

Stock `Ex06_Button2P` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and `-D em.hal/IdleI.minLevel=1`. Generated code and DbgB confirmed shallow idle. Normal SPI programming verified with Saleae connected. Text 3,040 B, const 44 B, data 16 B, BSS 36 B, binary 3,276 B, signature `23c9034e`.

A 36.032 s capture at 24 MS/s showed three D5/SW2 holds of 175.958, 62.626, and 455.510 ms. Each press woke idle and produced a DbgC ISR marker about 5.4 µs after the edge, followed by DbgD fiber dispatch about 16.1 µs later and a 5.108–5.141 ms AppLed wink. After the first and third holds, an additional ISR, dispatch, and wink occurred around release. No extra D5 falling transition was resolved in the digital capture. The raw edge retriggers remain unexplained, as in 6.1. All three deliberate presses were handled and the fiber rearmed successfully.

A second 36.032 s capture held SW2 for 76.111, 89.651, and 3,314.727 ms. Each press produced one ISR, one fiber dispatch, and one 5.10–5.14 ms AppLed wink. None of the three releases retriggered. The earlier extra release responses were intermittent.

**Files** · No source changes. Used stock [Button2P](../em.prog/em.examples.basic/Ex06_Button2P.em.ts) and existing edge and FiberMgr support. The capture was armed after loading, with no reset needed for the continuous test.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>6.3 — Button3P: Portable button services</strong></summary>

**Passed** · `2026-12-31T18:20:19-08:00`

Stock `Ex07_Button3P` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and `-D em.hal/IdleI.minLevel=1`. Generated code and DbgB confirmed shallow idle. Normal SPI programming verified. Text 3,180 B, const 44 B, data 16 B, BSS 48 B, binary 3,416 B, signature `cd7793e5`.

The 44.032 s Logic 2 capture at 24 MS/s measured D5/SW2 holds of 61.919, 85.854, and 375.620 ms, and 5.495950 s. Both sub-100 ms taps were ignored. The qualifying short press produced one DbgC callback 25.326 ms after release and one 5.141 ms AppLed wink. The long hold produced one DbgC callback at 4.009165 s while D5 was still low, with a 40.221 ms SysLed wink. Its release produced no additional response. No unexpected callbacks in the observed window.

**Files** · No source changes. Used stock [Button3P](../em.prog/em.examples.basic/Ex07_Button3P.em.ts) and the shared [ButtonT](../em.core/em.utils/ButtonT.em.ts) provider.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>6.4 — GPIO wakeup from deep sleep</strong></summary>

**Passed with raw release bounce observed** · `2026-12-31T18:23:55-08:00`

Stock button examples built for `ren.da1453x://DA14531_PRO_DK` and `ren.da1453x://default` without an Idle override. Each generated `min_level=0` and programmed successfully via the normal SPI loader. Untriggered 24 MS/s captures showed repeated DbgB three-pulse Extended Sleep entries, wake restoration, and return to sleep. No UART restart or diagnostic appeared in the observation windows.

| Example | Text / const / data / BSS (B) | Binary / signature | Capture |
|---|---|---|---:|
| Ex05 Button1P | 2884 / 44 / 0 / 28 | 3104 B / `b19ccc43` | 35.029 s |
| Ex06 Button2P | 3028 / 44 / 12 / 40 | 3260 B / `d010310b` | 35.029 s |
| Ex07 Button3P | 3168 / 44 / 12 / 52 | 3400 B / `cb647986` | 47.019 s |

- **Button1P:** D5 holds to first release edge were 78.362, 76.632, and 63.576 ms. Each press woke the target and produced one driven AppLed wink, beginning 1.248–1.290 ms after the press. The second release bounced, including a late 9.833 µs low excursion coincident with an extra wake and wink. Sleep-related D6 transitions were excluded.
- **Button2P:** D5 holds to first release edge were 67.443, 48.076, and 60.964 ms. Each woke the target, produced one ISR marker after restoration, one fiber dispatch about 16 µs later, and one 5.116–5.137 ms wink. AppLed rose 1.225–1.295 ms after the press. Brief first-release bounce produced no extra wink.
- **Button3P:** D5 holds to first release edge were 70.069, 68.099, 332.187, and 5,440.550 ms. The first two taps were ignored. The qualifying short press gave one 5.141 ms AppLed wink 69.967 ms after release. The long hold gave one 40.221 ms SysLed wink, with its DbgC callback approximately 4.010 s after press onset. Its release bounced and woke the edge path again, with no further application callback or driven wink.

**Files** · No source changes. Reused the existing Edge sleep integration and three stock examples. Reused and recycled the scratch CSV after analysis.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 7 — Integrated applications</strong></summary>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>7.1 — ActiveRunnerP: Computation and microsecond timing</strong></summary>

**Passed** · `2026-12-31T18:38:58-08:00`

Stock `ActiveRunnerP` ran ten CoreMark iterations on `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and no overrides. Normal SPI programming verified. Text 5,180 B, const 468 B, data 240 B, BSS 1,476 B, binary 6,064 B, signature `bf1c2cf4`.

BoardC binds the shared 24-bit ARM SysTick counter at 16 MHz (62.5 ns per tick, integer microsecond output, approximately 1.049 s before wrap). It reported 384,776 µs. The 24 MS/s DbgA-triggered Logic 2 capture measured 384,861.666 µs from the end of the opening AppLed wink to the start of the closing wink, excluding the LEDs and console work. The external interval was 85.666 µs longer (+0.02226%) and both measurements fit the counter range.

D0 decoded list `e714`, matrix `1fd7`, state `8e3a`, and final `fcaf`, matching the ten-iteration Tour 102 reference. D0 sent final `04` and SysLed held high at halt. No source changes or energy measurements. The logic trace was analyzed and recycled.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>7.2 — HelloBlinkerP: Sustained console and timekeeping</strong></summary>

**Passed** · `2026-12-31T18:40:32-08:00`

Stock `Ex01_HelloBlinkerP` ran on `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and no overrides. Normal SPI programming verified. Text 2,664 B, const 60 B, data 0 B, BSS 20 B, binary 2,900 B, signature `9fc9d86a`.

A 23.046 s DbgA-triggered Logic 2 capture at 24 MS/s showed four complete hello records, counts 0, 5, 10, and 15, with RTC timestamps 1.369, 6.989, 12.629, and 18.239 s. Saleae measured 5.628730, 5.628996, and 5.628850 s between records, with ten AppLed toggles in each interval and mean within-interval edge spacing of 562.623–562.626 ms. This agreed with the accepted BusyWait timing in 2.3 plus console overhead. There was one startup frame and no observed error or restart. No source changes or energy measurements. The logic trace was analyzed and recycled.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>7.3 — HelloBlinkerTickerP: Dynamic concurrent tickers</strong></summary>

**Passed** · `2026-12-31T18:42:42-08:00`

Stock `Ex02_HelloBlinkerTickerP` ran on `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and no overrides. Normal SPI programming verified. Text 4,932 B, const 412 B, data 164 B, BSS 72 B, binary 5,684 B, signature `3e2df57e`.

An 87.009 s DbgA-triggered Logic 2 capture at 4 MS/s decoded 17 complete periodic reports from RTC 5.000 s through 85.009 s. UART announced 2x at 60.038 s Saleae time, just after the 60.019 s RTC report. All reports carried zero accumulated errors. Report intervals were 4.974–5.029 s. Driven LED wink onset medians changed from 3.004 s AppLed and 2.001 s SysLed before the transition to 1.503 s and 1.002 s afterward. Counts moved from AppLed 1–2 and SysLed 2–3 per report to AppLed 3–4 and SysLed 5. DbgB showed repeated sleep entries and returns. One startup frame was observed, with no unexpected restart or halt. No source changes or energy measurements. The logic trace was analyzed and recycled.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>7.4 — HelloBlinkerTickerButtonP: Interactive integrated application</strong></summary>

**Accepted with a manual-restart timing limitation** · `2026-12-31T18:54:53-08:00`

Stock `Ex03_HelloBlinkerTickerButtonP` ran on `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and no overrides. The normal SPI load verified. Text 5,532 B, const 612 B, data 176 B, BSS 92 B, binary 6,496 B, signature `b90ccf13`.

- **Rate cycling and automatic restart:** A 113.106 s DbgA-triggered capture at 4 MS/s measured D5 holds of 381.580, 715.069, 567.408, and 510.645 ms. Each produced one rate change, through 2×, 4×, 8×, and back to 1×. Driven AppLed and SysLed winks changed cadence. At 8× the effective quarter-second periods were about 251 ms. A 5.449 s hold stopped the tickers at 58.574 s, 2.034 s after press onset. The automatic rate-change ticker restarted them at 60.017 s, before a full stopped reporting window. Reporting continued at 1× with zero accumulated errors through the end.
- **Sustained stop and manual restart:** A separate 55.065 s capture used a 3.600 s hold. The stop message arrived 2.034 s after press onset. Four settled reports at RTC 25, 30, 35, and 40 s showed rate 0× and zero AppLed/SysLed ticks while reporting continued. A 330.306 ms short press restarted at 1×. The next report followed the restart message by 345 ms, with one AppLed tick and zero SysLed ticks. The stock app printed `No sys ticks detected since last print` and emitted EOT. This demonstrates that the restart command took effect and that the application's no-tick guard can halt on a partial post-restart report window. Sustained operation after a manual restart was not demonstrated in this run.

Bob accepted the combined evidence for this trial and requested L2 review of the timing-sensitive choreography and whether to use a controlled button actuator. Distinguish the initial transition report, coincident automatic restart, and the stock application's halt guard from a missed GPIO wake or duplicate button callback. A further capture was stopped at Bob's direction. No source changes or energy measurements. Analyzed the completed captures and recycled the scratch CSV.

**Issue #51 follow-up** · `2027-01-01T14:19:10-08:00`

Verified [the fix](https://github.com/em-foundation/emporium/issues/51) in both Combo Ex02 and Ex03 on GitHub dev and in the local dev checkout (dabed99bd5b895c8ed436f6fd1da61c48a0423ee). The no-tick halt has a two-report grace period after a rate change. Rebuilt only stock Ex03 for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default`, without overrides. Normal SPI programming verified. Text 5,580 B, const 656 B, data 176 B, BSS 92 B, binary 6,588 B, signature `cca55fa8`.

- First 58.024 s Logic 2 trace: a 3,089.888 ms hold stopped the tickers and the 20 s and 25 s reports showed zero ticks. A 953.444 ms short press restarted at 1×. The first report came 1.183 s after the restart message and showed app 1, sys 1. Both LEDs continued winking, and six reports through the 55 s report showed zero accumulated errors and no EOT.
- Second 58.001 s trace: a 3,096.760 ms hold stopped the tickers and the 25–40 s reports showed zero ticks. A 653.088 ms short press restarted at 1×. The first report came 3.604 s after the restart message and showed app 2, sys 2. Both LEDs continued winking and reporting through the end, with zero errors and no EOT.

Sustained operation after manual restart was verified twice. Both first reports had at least one SysLed tick, so the earlier zero-SysLed report condition (345 ms after restart) was not reproduced with manual timing. The guard was verified by source inspection. Bob declined further precision-timed button attempts. The original observations above remain part of the record.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>7.5 — SleepyRunnerP: Retained computation across sleep cycles</strong></summary>

**Passed** · `2026-12-31T18:57:43-08:00`

Stock `SleepyRunnerP` ran ten CoreMark iterations on `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and no overrides. Normal SPI programming verified. Text 5,928 B, const 396 B, data 284 B, BSS 1,484 B, binary 6,784 B, signature `c367ec81`.

A 15.128 s DbgA-triggered Logic 2 capture at 24 MS/s showed ten DbgD computation brackets and repeated Extended Sleep between bursts. DbgD widths were 38.472–38.502 ms, mean 38.486 ms. Burst start-to-start intervals were 995.255–1,002.285 ms, mean 999.942 ms. The burst mean was close to 38.486 ms per iteration for the continuous 7.1 Saleae interval.

D0 decoded one CRC after each bracket: `e714, 72be, 2e87, 9f95, f24c, 9db0, 3413, ccd1, 7de8, fcaf`. All ten matched the earlier independent Renesas bring-up capture, and the last two matched Tour 102. Final `fcaf` matched ActiveRunnerP. D0 sent final `04`, and SysLed held high through the end of the trace. No source changes or energy measurements. Analyzed and recycled the scratch capture.

Stage 7 functional qualification is complete for the default Renesas board and setup, with the accepted 7.4 manual-restart timing limitation.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 8 — Power characterization</strong></summary>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>8.1 — ActiveRunnerP: Nominal work power (WRK)</strong></summary>

**Passed** · `2026-12-31T19:27:59-08:00`

Stock `ActiveRunnerP` (ten iterations), `ren.da1453x://DA14531_PRO_DK`, `ren.da1453x://default`, no overrides. Normal SPI programming verified. Text 5,180 B, const 468 B, data 240 B, BSS 1,476 B, binary 6,064 B, signature `bf1c2cf4`.

EM•Scope 27.0.1 ran `grab --raw -PA -d 10 -v 3.0`. PPK2 in ammeter mode on daughterboard J2 measured MCU high-rail current at nominal 3.0 V Buck. PPK2 D0 monitored active-high AppLed/P0_7 with logic reference and ground. D1 was ignored. SW1 was pressed after the breathing-blue cue. The first capture had current activity but no D0 transitions. A repeat after the operator checked the signal captured both winks.

At 100 kS/s, the compute window was samples [449857, 488336), **4.498570–4.883360 s**, within the common 998,400-sample interval. From the opening wink's falling edge to the closing wink's rising edge, the ten iterations took **384.790 ms** and averaged **0.809587 mA**. Integrated charge was **311.521 µC**, nominal work power **2.429 mW**, and nominal energy **934.563 µJ**. Duration was 14 µs above the SysTick result and 71.7 µs below the Saleae interval in 7.1. This is the raw compute-only window. No source changes.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>8.2 — DeepSleepP: Nominal sleep power (SLP)</strong></summary>

**Passed** · `2026-12-31T19:30:46-08:00`

Stock `Ex15_DeepSleepP` ran on `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and no overrides. Generated Idle floor was zero and normal SPI programming verified. Text 2,664 B, const 72 B, data 0 B, BSS 20 B, binary 2,912 B, signature `6bc1f637`, matching 5.5.

EM•Scope 27.0.1 ran `grab --raw -PA -d 10 -v 3.0` at 100 kS/s with PPK2 ammeter on daughterboard J2 MCU high rail at nominal 3.0 V Buck. Saleae and the digital harness were disconnected. The operator used the same SW1 reset cue as 5.5. Startup activity settled before 4 s. The same 7–10 s window averaged **1.093 µA** (median 1.094 µA), or **3.278 µW** nominal. This was 0.090 µA below the 5.5 mean of 1.182 µA, with no observed increase. The source retains 28 KiB in Extended Sleep; the measurement is close to the Renesas typical 1.2 µA at 20 KiB under its RCX high-rail conditions (different retention and trim). No source changes. The scratch current trace was analyzed and recycled.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 9 — Energy benchmarking</strong></summary>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>9.1 — CoreMarkC: Default configuration (required)</strong></summary>

**Passed** · `2026-12-31T19:45:40-08:00`

Stock `em.mark.coremark/CoreMarkC` built for `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` and no overrides. SPI programming verified. Text 5,912 B, const 396 B, data 284 B, BSS 1,488 B, binary 6,768 B, signature `0d4375be`. The four size metrics match the existing capture metadata.

EM•Scope 27.0.1 used normal `grab -PA -d 10 -v 3.0` at 100 kS/s, PPK2 ammeter on the MCU high rail at daughterboard J2, with digital instrumentation disconnected and operator SW1 reset. Two initial attempts showed near-zero current and no events. The successful retry used `scan --trim 4 --event-window 50` and selected four 50 ms work windows starting at 5.249, 6.251, 7.253, and 8.255 s, spaced 1.002 s apart. Individual event energies were 98.1, 100.2, 98.1, and 98.1 µJ.

| Metric | Existing ren-da1453x-sram-llvm | New checkpoint-9.1 |
|---|---:|---:|
| Mean event energy | 99.665 µJ | 98.624 µJ |
| Modeled sleep current | 1.073 µA | 1.026 µA |
| Modeled sleep power at nominal 3.0 V | 3.220 µW | 3.078 µW |
| EM•eralds at 1 s | 9.01 | 9.12 |
| EM•eralds at 10 s | 70.31 | 71.64 |

New event energy was 1.0% lower. The new modeled sleep current was close to the 8.2 raw plateau of 1.093 µA. Event scoring used a 50 ms periodic-work window; 8.1 measured a separate ten-iteration compute-only interval.

The new result is stored alongside the existing capture at [checkpoint-9.1](ren.distro.da1453x/emscope-captures/checkpoint-9.1/), with the packaged recording, capture and analysis YAML, and program, board, setup, image sizes, and acquisition metadata. CLI scoring from the saved package reproduced both scores. Bob's EM•Builder screenshot showed both captures, four events each, and matching scores. The GUI header displayed a collection event window of 20 ms, while this capture's saved analysis and reproduced scores used 50 ms. The existing capture was preserved. Scratch captures were recycled. No source changes. Default configuration qualification complete.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>9.2 — CoreMarkC: GCC</strong></summary>

**Passed** · `2027-01-01T22:50:05.541Z` (capture timestamp)

Stock `em.mark.coremark/CoreMarkC` on `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://sram-gcc`. The setup changes only the inherited compiler. No source changes or command-line property overrides. BlinkerP passed the GCC smoke test before CoreMarkC built and loaded. Image signature `7042b76f`.

EM•Scope 27.0.1, PPK2 ammeter mode, 3.0 V nominal, 10 s at 100 kS/s, with operator SW1 reset. Two sandboxed attempts failed with an invalid COM handle. Direct serial access succeeded. The same `--trim 4 --event-window 50` as 9.1 scored four events starting at 5.03450, 6.03675, 7.03875, and 8.04100 s, about 1.002 s apart.

| Metric | 9.1 LLVM | 9.2 GCC |
|---|---:|---:|
| Text / const / data / BSS (B) | 5,912 / 396 / 284 / 1,488 | 6,996 / 308 / 12 / 1,804 |
| Mean event energy | 98.624 µJ | 119.872 µJ |
| Modeled sleep current | 1.026 µA | 1.133 µA |
| Modeled sleep power | 3.078 µW | 3.399 µW |
| EM•eralds at 1 s | 9.12 | 7.52 |
| EM•eralds at 10 s | 71.64 | 60.25 |

GCC used 21.5% more energy per event. Both scores reproduced from the extracted [checkpoint-9.2 capture](ren.distro.da1453x/emscope-captures/checkpoint-9.2/).

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>9.3 — CoreMarkC: SRAM retention</strong></summary>

**Passed** · `2027-01-01T23:35:55.305Z` (capture timestamp)

Stock `em.mark.coremark/CoreMarkC` on `ren.da1453x://DA14531_PRO_DK` with `ren.da1453x://default` (LLVM) and `-D em.hal/McuI.sramRetainMask=7`. The Renesas Mcu provider defaults to mask 3 and uses bit 2 to retain SysRAM3. The linker layout is unchanged. The default build without an override reproduced the 9.1 image SHA `0d4375be` and size of 6,768 B. Mask 7 enabled retention of all 48 KiB, built and loaded with SHA `bac4afbf`, and retained the same text, const, data, and BSS sizes (5,912 / 396 / 284 / 1,488 B).

EM•Scope 27.0.1, PPK2 ammeter mode, nominal 3.0 V, 10 s at 100 kS/s, with operator SW1 reset. The 9.1 analysis settings (`--trim 4 --event-window 50`) scored four events starting at 4.63125, 5.63325, 6.63550, and 7.63750 s, about 1.002 s apart.

| Metric | 9.1 / 28 KiB | 9.3 / 48 KiB |
|---|---:|---:|
| Mean event energy | 98.624 µJ | 98.281 µJ |
| Modeled sleep current | 1.026 µA | 1.220 µA |
| Modeled sleep power | 3.078 µW | 3.660 µW |
| EM•eralds at 1 s | 9.12 | 9.10 |
| EM•eralds at 10 s | 71.64 | 68.74 |

Retaining SysRAM3 increased modeled sleep current by 0.194 µA (19%). Mean event energy differed by 0.35%. Both scores reproduced from the extracted [checkpoint-9.3 capture](ren.distro.da1453x/emscope-captures/checkpoint-9.3/).

**Deferred:** Retaining only the 16 KiB SysRAM1 is plausible for CoreMarkC. It would require moving writable state and the stack into SysRAM1, then verifying memory headroom and wake from Extended Sleep. The datasheet gives typical RCX sleep currents for 20 and 48 KiB, so the savings from dropping SysRAM2 remain unmeasured. We kept the existing linker layout for qualification. [Renesas datasheet, DC characteristics](https://www.mouser.com/datasheet/2/698/REN_DA14531_3v6_DST_20220921-3075800.pdf#page=33)

</details>

**Stage 9 closeout.** We kept the 28 KiB linker and retention layout as the default for application headroom. GCC was included because developers use it, and the 48 KiB run measured the cost of retaining the extra bank. We deferred 16 KiB retention because it requires linker changes and its savings are unmeasured. We skipped 8 MHz because Renesas publishes no comparable active-current figure to suggest lower energy per workload, and we left the 32 kHz crystal option open because crystal population on this board is unverified. The distro source, checkpoint procedures, and saved captures give developers a baseline for running whichever variations matter to their application and contributing the results back to EM•porium.

</details>
