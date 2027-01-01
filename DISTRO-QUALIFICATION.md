# Distro Bring-up and Qualification

This guide defines the ordered checkpoints for AI-assisted development and qualification of an EM•porium distro. Each checkpoint establishes a meaningful engineering result and identifies the minimum work needed to reach it. [EM•Tours](tours/) and [EMS-LAG](EMS-LAG.md) provide the supporting procedural and architectural knowledge.

This is a living, version-controlled guide. Stages 0–9 establish qualification of the default board and setup, culminating in the formal energy benchmark in 9.1. Further Stage 9 checkpoints are optional extended characterization. Improve checkpoint guidance as new distro experience reveals useful implementation steps, diagnostic techniques, or pitfalls, even when no additional checkpoint is needed.

## Working through the checkpoints

- Start a `CHECKPOINTS.md` record at the root of the new distro package. Track checkpoints as pending until their required evidence is established. The common qualification process is defined here; the per-distro record is the evolving engineering logbook.
- Proceed one checkpoint at a time, using the actual hardware and current source. Explain the goal and relevant Tour material, collaborate on implementation, and investigate failures before proceeding. Do not implement future services merely in anticipation of later checkpoints.
- Use the workspace-pinned EM•Script CLI and normal generated loading tools. Guide developers through representative EM•Builder and instrument GUI activities so they understand and can reproduce the work. Development is collaborative: the developer may write code, build, load, observe, and share diagnostics, or the AI may perform those tasks with the developer's agreement. Encourage meaningful hands-on exercises at each checkpoint, including independent use of the CLI and GUI, rather than treating the developer as a spectator. Once ready, establish fresh qualification evidence; suggested learning exercises are not additional mandatory tests.
- Keep the first qualification path to one board and its default setup. Explore meaningful alternative configurations in optional checkpoints 9.2 onward. Keep GUI board/setup selections consistent with explicit CLI selections when comparing or reproducing builds; ask the developer for a screenshot when helpful.
- Record the actual timestamp, configuration, observed results, relevant evidence, and disposition in the distro record. Preserve all emitted size metrics for successful builds and significant diagnostic findings or corrective actions. Distinguish functional correctness from quantitative accuracy; do not assume identical timing or sizes across distros.
- When qualifying an existing distro, perform each check afresh. Existing source and installed tools can be reused; historical results are a cross-check, not a substitute for current evidence. Do not remove mature code simply to recreate an earlier bring-up milestone. Sizes from retrospective qualification reflect the implementation as it exists at measurement time, including later common startup and MCU services; do not interpret them as original milestone sizes or minimum incremental implementation costs. Preserve developmental measurements separately from the final qualified build-size baseline.
- Commit at natural development milestones, rather than mandating a commit for every checkpoint. Preserve relevant source provenance, selectively requalify affected checks after changes, and identify the qualified implementation revision at completion. The cumulative record need not represent a single full-suite run.
- Use Logic 2 where appropriate; the standard wiring legend and capture resources are provided in the Tours. Distinguish operator observations, automated measurements, and unverified or deferred work. Record exceptions explicitly.
- For operator-assisted hardware experiments, agree on the physical setup and stimulus before initiating the run. Separate board preparation/programming, instrument connection and capture arming, human stimulus, and AI analysis. Use observed instrument readiness and explicit handshakes, rather than assuming an unattended test. For PPK2, breathing green, blue, and red were observed as available, ammeter, and source-mode indications respectively; a transition to solid blue was observed during capture but has not been established as a guaranteed capture-start cue. Confirm actual readiness with the tool or capture evidence. Board-specific wiring and operator timing belong in the individual checkpoint record.

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 0 — Establish the platform</strong></summary>


<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>0.1 — Physical target</strong></summary>


- Identify the exact MCU, variant/package, board or development kit, hardware revisions, and debug/programming interface.
- Document the initial supply arrangement and confirm relevant physical identifiers with the operator.

**Expected result:** an unambiguous hardware identity for the qualification.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>0.2 — Authoritative references</strong></summary>


- Locate the applicable device data sheet, register/reference manual, board guide, schematics, and errata.
- Record document identity, revision, links, and any applicability or revision uncertainty.

**Expected result:** a traceable technical reference set for subsequent implementation decisions.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>0.3 — Independent development environment</strong></summary>


- Establish a working external development environment, such as the vendor SDK or Zephyr, with its version and toolchain.
- Identify a minimal reference program (e.g., Blinky), its source, and the practical build/load path for the board.

**Expected result:** a reproducible independent development path. The reference environment is not a dependency of the finished distro.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>0.4 — Known-good reference software</strong></summary>


- Build, load, and run the minimal external reference program.
- Observe the expected hardware behavior, using the simplest reliable loading method. Record image/program sizes, configuration, and any relevant adaptations.
- Preserve the working reference source for later diagnostic comparison.

**Expected result:** independent, current evidence that the hardware and external development path work.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>0.5 — MCU architecture</strong></summary>


- Establish the essential CPU/ISA, clock sources, memory map, startup and boot mechanism, vector/interrupt architecture, and applicable sleep/retention capabilities.
- Distinguish documented facts from observed behavior and unverified assumptions. Identify constraints that affect subsequent bring-up.

**Expected result:** sufficient architectural understanding to plan the first native experiments, without implementing future functionality.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>0.6 — Board and bench mapping</strong></summary>


- Establish the canonical board name and provisional assignments for AppOut, DbgA–D, AppBut, AppLed, and SysLed, where supported.
- Account for programming, boot-time pin sharing, power arrangements, and pin conflicts.
- Create `Board-<board-name>.png` at the package root using the established eight-signal colored legend and ground connection. Refer to Tour 101/01, 102/06, and 102/08.
- Refine the pin plan and diagram as development reveals constraints or introduces power measurement connections.

**Expected result:** a clear provisional physical wiring map for the developer and AI. Pin assignments are not yet claims of implemented or qualified services.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 1 — Bare-metal bring-up</strong></summary>


Follow Tour 103/01–04. Use bare-metal board selection and one default distro setup. Do not introduce the portable board services prematurely.

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>1.1 — Distro skeleton</strong></summary>


- Establish the distro package and its qualification record, conventional distro and Gists buckets, and initial BuildC composite.
- Follow Tour 100's content hierarchy and the standard distro naming conventions.

**Expected result:** the package has the required structure for the first build. BuildC may still be a template stub.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>1.2 — First empty build</strong></summary>


- Establish the default target setup and the minimum BuildC, compiler, startup, and linker support necessary to build stock `Ex00_EmptyP` (or the equivalent Gist00).
- Select bare-metal and the distro's default setup using the pinned CLI. Review generated C++, memory placement, entry/stack information where applicable, and build sizes.
- Guide the developer through the corresponding EM•Builder Build operation. No load is required.

**Expected result:** a valid executable is built for the target, without requiring portable MCU services or a working loader.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>1.3 — Native GPIO Gist build</strong></summary>


- Incorporate the required vendor headers in the distro, preserving notices and documenting necessary compatibility adjustments.
- Create or build `GpioNatG`, using native register operations to drive a known LED state. Use the correct access widths and minimal device preparation.
- Inspect generated code and record build sizes.

**Expected result:** a successfully built, minimal native GPIO program; no hardware execution required yet.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>1.4 — First native execution and loading</strong></summary>


- Establish the reliable loading path and necessary image/startup preparation.
- Load and run GpioNatG. Verify programming or placement when appropriate, observe the expected LED state, and confirm applicable reset/boot behavior.
- Establish the ordinary EM•porium generated loader using provisioned tools, distinguishing temporary direct-load experiments from the supported path. Guide the developer through EM•Builder Build + Load.

**Expected result:** native code visibly executes on the hardware through the ordinary distro loading workflow.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>1.5 — Register facade and equivalent GPIO execution</strong></summary>


- Generate the minimal `REGS` facade using `genregs.ts` and the appropriate setup lowering formats.
- Build, load, and execute `GpioRegG`, the equivalent of GpioNatG using the `$R` register abstraction.
- Compare generated operations, sizes, and binaries under identical build options. Investigate differences where the two forms should be equivalent.

**Expected result:** the register abstraction produces equivalent hardware behavior with equivalent code size and, where the lowering is identical, binary content.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>1.6 — Bare-metal UART execution</strong></summary>


- Build, load, and run `UartRegG`, extending the register facade and device configuration only as necessary.
- Configure the UART clock, pin routing, and serial format; transmit a small known byte sequence.
- Verify received output, and measure baud and framing when instrumentation is available.

**Expected result:** correct bare-metal serial communication without portable console services. Confirm physical timing in 1.7 if not already measured.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>1.7 — Logic 2 instrumentation</strong></summary>


- Establish an accessible compatible logic analyzer, Logic 2, the standard channel wiring, and automation API connectivity using the Tour guidance and board PNG.
- Help the developer perform an initial manual capture if useful, including CSV export with relative timestamps to `.debug/digital.csv`.
- Capture an existing GPIO Gist and UART Gist programmatically, using untriggered capture around loading or reset. Inspect the GPIO behavior, serial bytes, framing, and bit timing. Analyze each export before replacing it; retain a separate trace when it has lasting value.
- Troubleshoot wiring, jumpers, and instrument effects. Some inexpensive analyzers can perturb LED circuits; disconnect and compare standalone behavior, examine the schematic, and use a supported isolation jumper or another suitable analyzer where needed.

**Expected result:** verified instrumentation and automated capture/analysis suitable for subsequent checkpoints. Manual capture is a useful learning exercise, not an additional certification requirement when equivalent automated evidence exists. No standard startup trigger is required yet.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 2 — Basic services</strong></summary>


Transition from bare-metal Gists to portable applications. Follow Tour 103/05. Implement the required BoardC bindings and MCU services incrementally, using the same concrete board and default setup for the first qualification pass.

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>2.1 — First portable program: EmptyP</strong></summary>


- Create `em-boards` using the provisional board name and pin assignments established in 0.6.
- Introduce `BoardC` and the MCU bucket.
- Implement minimal MCU startup, GPIO delegates, shared SysLed support, and UART output.
- Bind the necessary portable services through `BoardC`.
- Build, load, and execute `Ex00_EmptyP`.
- Verify startup and termination behavior using SysLed and an untriggered Logic 2 capture of AppOut (D0) and SysLed (D7): startup LED winks, standard startup bytes, final EOT byte, and asserted halt LED. Inspect the current shared BoardController for the framing.
- Record program sizes and observations.

**Expected result:** the first fully portable EM•Script program executes correctly on the new board.

No AppLed, button, debug pin, timer, or peripheral interrupt services need to be implemented yet; their provisional assignments may already be present in `em-boards`. On an existing distro, ignore activity from services not yet in scope.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>2.2 — Portable console: HelloP</strong></summary>


Extend the board infrastructure established in 2.1 to support portable formatted output.

- Incorporate the shared `Console` module through `BoardC`, reusing the UART provider already established.
- Build, load, and execute stock `Ex01_HelloP` using the same board and default setup.
- Observe output using the serial monitor, an untriggered Logic 2 capture of AppOut, or both.
- Verify the expected `hello world` message between the standard startup and termination records, and confirm normal termination.
- Record program sizes and observations.

**Expected result:** portable `printf` output operates correctly through the board's console, without hardware-specific code in the application.

No additional GPIO assignments or debug services are required.

**Encouraged human exercise:** build and run HelloP and view the message in the serial monitor.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>2.3 — BlinkerP: GPIO and BusyWait</strong></summary>

- Extend `BoardC` with AppLed, using the shared `LedT` and MCU GPIO delegates.
- Bind and calibrate the portable BusyWait provider.
- Build, load, and execute stock `Ex02_BlinkerP`.
- Verify the ten loop toggles of AppLed, the nominal 500 ms interval, cleanup, and normal termination using Logic 2. Distinguish initial assertion and final cleanup from the loop toggles.
- Investigate significant timing discrepancies, adjust the calibration where necessary, and record measured intervals, program sizes, and any accepted deviation. Do not impose another distro's measured timing as a universal tolerance.
- When using the shared `em.utils/BusyWait` implementation, characterize integer calibration granularity using the pinned CLI's repeatable `-D em.utils/BusyWait.scalarDelta=<signed-integer>` property. Compare the nominal scalar with nearby valid settings (normally -1, 0, and +1); keep the effective scalar in 1–255. Verify the effective value in the generated code and measure actual intervals, timing error, and step sizes. Do not presume linear scaling: generated loop code may vary with the scalar. Compare zero and omitted overrides to confirm the normal configuration is unchanged. For a different BusyWait provider, use its applicable calibration mechanism and document its resolution or limitations.
- Select or confirm the best practical nominal calibration, record the rationale and any accepted residual error, and remove experimental overrides for subsequent checkpoints.

**Expected result:** portable GPIO control and reasonably accurate BusyWait timing.

**Encouraged human exercise:** build and run BlinkerP, then use Logic 2 cursors to measure the blink interval.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>2.4 — DebugP: Real-time instrumentation</strong></summary>

- Introduce the standard DbgA startup marker (D1) and establish the triggered capture workflow using Logic 2.
- Bind DbgC and DbgD through `BoardC`.
- Build, load, and execute stock `Ex03_DebugP` with its default debug configuration.
- Verify debug pulse counts, timing brackets, binary records, and formatted console output against the current program source.
- Verify the intentional failure, including the corresponding SysLed failure pattern rather than normal EOT termination. Record program sizes and observations.

**Expected result:** portable real-time debugging facilities operate correctly, including the standard startup trigger and intentional failure handling.

**Encouraged human exercise:** inspect the captured signals and correlate them with the program source.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>2.5 — FiberP: Cooperative scheduling</strong></summary>

- Establish the minimal Idle infrastructure and DbgB binding. Follow the `IdleI` pattern in Tour 103/06–07: provide level get/set operations, the numeric `em.hal/IdleI.minLevel` property (default zero), and `exec()` dispatch to `doPause()` or `doSleep()` according to the effective level. Initially guard unimplemented paths with `fail()` rather than silently pretending sleep is supported. Implement shallow pause in Stage 3 and deep sleep in Stage 5; the skeleton does not require either operation to work in FiberP.
- Build, load, and execute stock `Ex04_FiberP`.
- Verify ten AppLed loop toggles, fiber execution markers, reposting behavior, and normal termination, using the established triggered capture.
- Record timing and program sizes.

**Expected result:** cooperative fiber scheduling operates correctly. No actual sleep or interrupt-driven wakeup is required yet.

**Encouraged human exercise:** follow the fiber callback in the source while examining the captured waveform.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 3 — Timers and interrupts</strong></summary>

Follow Tour 103/06. Establish hardware interrupt delivery, one-shot timing, and shallow idle before introducing deeper sleep modes. Continue using the same board and default setup, and the DbgA-triggered Logic 2 workflow established in Stage 2. Select a trigger that isolates the startup marker from reset transitions, and capture long enough to observe the complete example. Record program sizes, measured timings, and significant developmental issues; assess timing against the requested intervals and the capabilities of the target rather than another distro's measured values.

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>3.1 — OneShot1P: First hardware interrupt</strong></summary>

- Populate the MCU-specific interrupt declarations in `BuildC`, following the vendor's interrupt numbering and vector order. Reuse architecture-specific interrupt machinery, such as the ARM `IntrVec` and `GlobalInterrupts` modules, where applicable.
- Bind the shared global interrupt service and implement the hardware `OneShot` provider, including timer clock and reload calculations, interrupt registration, pending-event acknowledgement, and callback delivery.
- Extend `Idle` to support shallow idle and interrupt-driven wakeup, using DbgB to mark MCU activity. Do not introduce deep sleep yet.
- Build, load, and execute stock `Ex08_OneShot1P`.
- Inspect AppLed, DbgB, DbgC, and DbgD, correlating the five short LED pulses (nominal 5 ms), five approximately one-second timer waits, idle transitions, and interrupt callbacks with the source. Confirm normal termination using AppOut and SysLed.
- Investigate premature or missing interrupts, incorrect clock rates, and significant timing discrepancies. Record measured intervals, sizes, and any accepted deviations.

**Expected result:** the hardware timer reliably interrupts shallow idle, delivers its callback once per arm, and allows the application to complete all five iterations and terminate normally.

**Encouraged human exercise:** inspect the interrupt declarations and timer driver, then run the example and measure the timer intervals and idle transitions in Logic 2.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>3.2 — OneShot2P: Interrupt-driven fibers</strong></summary>

- Use the OneShot and Idle infrastructure established in 3.1, together with the cooperative scheduler qualified in 2.5.
- Build, load, and execute stock `Ex09_OneShot2P`.
- Verify that each timer interrupt posts the fiber and wakes the idle scheduler, and that the fiber is subsequently dispatched. Correlate DbgB, DbgC, DbgD, and AppLed in the triggered capture.
- Verify five short LED pulses, five approximately one-second timer waits, and normal termination. Record timings and sizes.

**Expected result:** hardware interrupt delivery and cooperative fiber scheduling work together reliably, without requiring further major distro infrastructure.

**Encouraged human exercise:** follow the ISR callback and fiber posting in the source, then identify the corresponding events in the captured waveform.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>3.3 — OneShot3P: Hardware-assisted polling</strong></summary>

- Bind the `OneShot` proxy in the shared `Poller` module to the appropriate hardware timer provider.
- Build, load, and execute stock `Ex10_OneShot3P`. Confirm that Poller uses the intended provider in the resolved configuration or generated code.
- Verify that the short polling delay and the subsequent interrupt-driven wait operate correctly, including repeated timer reuse where the same provider serves both.
- Measure five approximately 5 ms AppLed pulses and five approximately one-second waits. Confirm normal termination, and record the timings and sizes.

**Expected result:** hardware-assisted polling and interrupt-driven waits work coherently through the portable interfaces.

**Encouraged human exercise:** compare the measured short pulse widths in OneShot2P and OneShot3P, and relate the difference to BusyWait calibration and hardware timer resolution.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 4 — RTC, alarms, and tickers</strong></summary>

Follow Tour 103/07, separating functional RTC timekeeping and wakeup from deep-sleep optimization. Assess the candidate RTC peripheral's resolution, range, accuracy, clock source, power characteristics, counter or calendar representation, and alarm-match semantics. Unlike OneShot, RTC implementations can differ substantially in counter width, fractional time, rollover, calendar encoding, and wakeup capability. Work from the vendor documentation and relevant existing implementations, not assumptions about the timer used on another MCU.

Continue on the same board and default setup, using the established Logic 2 startup trigger and actual build-size and timing evidence. At this stage the RTC alarm must wake a shallow-idle CPU reliably; deep-sleep entry/leave callbacks, retention, peripheral restoration, and energy optimization belong to Stage 5.

For an existing distro with a deep-sleep implementation, establish support in its Idle provider for the portable interface-scoped property `em.hal/IdleI.minLevel`. Consume it through the existing numeric `$property` mechanism during meta execution. Use zero as the default, and enforce a floor on the effective sleep level when selecting the idle mode. Preserve the get/set and save/restore contract; a provider may clamp the stored level itself, in which case getLevel reports that effective level. On distros where level 0 selects deeper sleep and positive levels select shallow pause, use `-D em.hal/IdleI.minLevel=1` for 4.2–4.4. A provider may support a different range or additional levels; document its mapping and use an appropriate valid floor. Verify that no override (or zero) preserves normal behavior. Record the override and its effect on the actual execution and sizes; do not claim deep-sleep qualification from these runs. For a fresh distro, use the Idle skeleton established in 2.5, with `doPause()` implemented in Stage 3 and `doSleep()` still guarded by `fail()` until Stage 5. The floor ensures the Stage 4 tests do not enter the unimplemented path. A floor is a behavioral override; it need not remove mature deep-sleep code from the generated image, so retrospective sizes are not developmental milestone sizes. No need to retrofit unrelated distros ahead of their own qualification.

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>4.1 — UptimeP: Portable timekeeping</strong></summary>

- Establish the RTC clock and peripheral initialization, including any required power domain, epoch, counter or calendar handling, and coherent reads across rollover.
- Implement `Rtc.getRawTime()` and the portable seconds/subseconds conversion. Bind `Common.Uptimer` through `UptimerRtc` or the applicable existing provider.
- Build, load, and execute stock `Ex14_UptimeP` using the ordinary default configuration.
- Compare the five formatted timestamps with the matching DbgD read brackets and elapsed time in Logic 2. Measure the bracket widths as the observable uptime-read cost (including instrumentation), and compare timestamp differences against measured elapsed time rather than nominal BusyWait delays. Record the resolution, clock error, and sizes.
- RTC alarm interrupts are not yet required; do not claim coverage of unexercised rollover boundaries.

**Expected result:** five correctly formatted, monotonically increasing timestamps with accuracy consistent with the RTC clock and resolution, followed by normal termination. Investigate meaningful timing discrepancies before proceeding.

**Encouraged human exercise:** compare the timestamp difference with the Logic 2 cursors and inspect how the provider converts the hardware time representation.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>4.2 — Alarm1P: RTC alarm interrupts</strong></summary>

- Complete the `RtcI` alarm operations, including hardware threshold conversion, compare range, interrupt registration, acknowledgement/disarming, and callback delivery. Respect the portable quarter-second deadline representation and the hardware's match horizon.
- Bind `AlarmMgr.Rtc`, and establish the level-zero Idle path in shallow mode. For a mature provider, use the appropriate `IdleI.minLevel` override described above; confirm the intended mode in the generated code and actual capture.
- Build, load, and execute stock `Ex11_Alarm1P`.
- Verify five nominal 100 ms AppLed winks, five RTC waits alternating nominal 750 ms and 2 s delays (following the sequence in the current source), callback/fiber activity, and normal termination. Inspect actual arm/wake timing; account for the quarter-second quantization of relative deadlines and the time spent in the callbacks rather than demanding exact nominal delays.
- Record measured timing, sizes, the effective idle mode, and any meaningful issues or accepted deviations.

**Expected result:** repeatedly scheduled RTC alarm interrupts wake the shallow-idle scheduler and dispatch the expected fiber reliably, with normal termination.

**Encouraged human exercise:** correlate the RTC alarm wake intervals and LED winks with the source and the quarter-second timing contract.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>4.3 — Alarm2P: Aligned alarms</strong></summary>

- Use the RTC and OneShot providers together, keeping the shallow-idle override in effect where needed.
- Build, load, and execute stock `Ex12_Alarm2P`.
- Verify the five alternating nominal 5 ms and 100 ms AppLed winks, with subsequent callbacks aligned to the 1.5 s RTC cadence (the initial dispatch and first alignment interval can differ).
- Compare short pulse widths with the earlier OneShot/Poller results and verify that alignment is maintained despite different callback durations. Investigate timing discrepancies and confirm normal termination. Record sizes and timing.

**Expected result:** RTC-aligned scheduling and OneShot-based LED pulse timing operate coherently, maintaining the intended cadence rather than accumulating callback execution time.

**Encouraged human exercise:** inspect the difference between relative and aligned wakeups, and measure successive aligned wake instants.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>4.4 — TickerP: Concurrent periodic timers</strong></summary>

- Exercise the shared `TickerMgr` with concurrent tickers, reusing the existing RTC, OneShot, and scheduler services.
- Build, load, and execute stock `Ex13_TickerP` in shallow idle.
- Verify AppLed and SysLed callbacks/winks against their independent nominal 1.5 s and 1 s periods. Correlate DbgC and DbgD with each ticker. Account for coincident deadlines, callback dispatch order, terminal callback, and the final SysLed halt indication; distinguish startup and halt activity from ticker winks.
- Check repeated scheduling and rearming, periodic alignment, absence of unexpected missing/duplicate callbacks, and normal termination. Record timing and sizes.

**Expected result:** concurrent periodic timers are correctly multiplexed onto the RTC alarm service, with both tickers maintaining their intended schedules and normal termination.

**Encouraged human exercise:** identify both ticker periods on the same capture, including a coincident deadline.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 5 — Deep-sleep operation</strong></summary>

Continue from Tour 103/07 and the shallow-idle RTC milestone in Stage 4. Restore the ordinary default configuration by omitting the `em.hal/IdleI.minLevel` override (or setting its default zero). Keep shallow pause available for short OneShot waits, but implement and verify the deeper mode selected by level zero where supported. Establish functional behavior on Logic 2 before interpreting power measurements. Deep-sleep implementations differ substantially across MCUs; document the selected mode, wake sources, retained state, and resume/reset contract. If the target lacks the required capability, document the limitation and qualification disposition rather than claiming a deeper state.

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>5.1 — Alarm1P: First deep-sleep wakeup</strong></summary>

- Complete `Idle.doSleep()` following Tour 103/07. Establish sleep-entry and sleep-leave callbacks at meta time, and the MCU-specific sleep entry and restoration sequence.
- Handle necessary peripheral shutdown and restart (including console flush/restoration and shared LedT callbacks), debug pin state, clock selection and restoration, pad state, and memory retention. Respect the hardware wake and interrupt-ordering requirements so the application-visible state is ready when callbacks run.
- Build, load, and execute stock `Ex11_Alarm1P` without the shallow-idle override. Inspect generated code and use Logic 2 to verify the intended sleep/wake path, five RTC wakeups, five driven nominal 100 ms LED winks, correct application progress, and normal UART EOT and halt. Observe long enough after halt to detect an immediate unexpected reset or diagnostic.
- Account for high-impedance/floating LED or debug pins during deep sleep; distinguish driven winks from incidental transitions. Confirm the full startup signature rather than treating every trigger during loading as the new image's boot.
- Record sizes, measured timing against the Stage 4 baseline, selected power mode, retention assumptions, and meaningful diagnostics or fixes. A functional trace alone does not establish a low sleep current.

**Expected result:** repeated RTC wakeups resume the intended application flow with correctly restored peripheral and retained state, and the program terminates normally. No unplanned restart or fault in the observed window.

**Encouraged human exercise:** follow the sleep-enter and sleep-leave sequence, and compare the resulting waveform with the earlier shallow-idle run.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>5.2 — Alarm2P: Combined sleep and pause</strong></summary>

- Build, load, and execute stock `Ex12_Alarm2P` with default idle behavior.
- Verify the short OneShot-based pause and deeper RTC wait paths in the same application. Check the five alternating nominal 5 ms and 100 ms driven AppLed winks, aligned 1.5 s RTC cadence after the initial alignment, and normal termination.
- Inspect DbgB and callback activity for correct sleep-level transitions and restoration, and verify that the timing providers still use the intended clocks after wakeup. Compare actual pulse widths and intervals with 4.3.
- Record sizes, measured timing, mode evidence, and deviations or fixes.

**Expected result:** shallow pause and deeper sleep coexist correctly; both timing providers and the application remain functional across repeated mode transitions.

**Encouraged human exercise:** identify the two idle modes in the capture and compare short versus long timing intervals.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>5.3 — TickerP: Concurrent tickers during deep sleep</strong></summary>

- Build, load, and execute stock `Ex13_TickerP` with default idle behavior.
- Verify the independent nominal 1.5 s AppLed and 1 s SysLed tickers across repeated sleep/wake cycles. Inspect callback order at coincident deadlines, return to the aligned grid following serialized callbacks, and termination as in 4.4.
- Distinguish driven winks from sleep-related pin transitions, and check that timer state and application progress are retained.
- Record timing, sizes, and the evidence for successful deep-sleep operation.

**Expected result:** both tickers maintain their schedules across repeated deep-sleep cycles and the application terminates normally, without unexpected callbacks, state loss, or restarts.

**Encouraged human exercise:** compare coincident-deadline behavior with the shallow-idle capture from 4.4.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>5.4 — DeepSleepP: Sustained sleep and recovery</strong></summary>

- Build, load, and execute stock `Ex15_DeepSleepP` with default idle behavior. It announces entry into level-zero idle, schedules no application wakeup, and reports an unexpected wake and fails if idle returns.
- Observe startup and sustained sleep over a stated observation window using the applicable instrumentation. Check for unexplained wakeups, faults, or resets; a silent trace alone is not proof of low current.
- Exercise the ordinary supported loader while the target is sleeping, and verify the newly loaded program's boot and expected behavior. Distinguish loader-induced wake or reset from a spontaneous wake; document any necessary operator recovery or board-specific loading constraints.
- Verify normal boot after a genuine target power cycle, independently of the debugger's restart. Use the cold-boot sleep probe so later power evidence does not depend on residual state from previous firmware.
- Record sizes, startup history, observation duration, loader result, and any limitations (including what was not observed over longer times).

**Expected result:** the target enters and sustains the intended idle state without an unexplained wake in the observation window; the ordinary programming and cold-boot paths remain usable.

**Encouraged human exercise:** perform the cold boot and observe startup, then verify that the normal Build + Load operation works from sleep.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>5.5 — Initial sleep-power characterization</strong></summary>

- Use `Ex15_DeepSleepP` and EM•Scope raw capture to characterize steady-state current without requiring benchmark event detection. Confirm that the actual selected EM•Scope build supports raw capture; if the pinned build does not, agree on an available development tool or an equivalent instrument recording and document its version. Do not change dependency pins merely to run a checkpoint.
- With the developer, establish the correct measurement rail, instrument mode, supply voltage, supported jumper/wiring arrangement, ground, and any required programming-to-measurement transition. Record whether the measurement includes the MCU alone or other board circuitry. Collaborate on the necessary physical setup; this check may require operator participation.
- Measure the same program with the applicable shallow-pause floor (e.g. `-D em.hal/IdleI.minLevel=1`) and with the override omitted for default deep sleep. Keep other relevant configuration, supply, measurement point, and startup conditions comparable. Use cold boot where appropriate to exclude residual firmware state. Record stable analysis windows after transients, actual current, nominal power, retention configuration, sizes, tool/version, and supporting capture references.
- Compare with applicable vendor specifications under comparable conditions. Investigate unexpectedly high current, instrument loading, external peripherals, clock and power-domain configuration, and retained memory; use an independent vendor example where useful. Record accepted differences and limitations rather than forcing a universal numerical threshold.
- Restore the normal build configuration after the experiment. Preserve these development measurements in the checkpoint logbook; repeat the default sleep-current measurement during Stage 8 on the completed distro to detect regressions after subsequent services are added. Keep the earlier evidence rather than overwriting it.

**Expected result:** measured evidence of the intended low-power state, and a reproducible preliminary shallow-versus-deep sleep characterization. This is a bring-up baseline, not the final CoreMark composite benchmark.

**Encouraged human exercise:** inspect the raw current trace and identify startup transients and the stable sleep plateau.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 6 — GPIO edge interrupts and buttons</strong></summary>

Follow Tour 103/08 and the Basic Examples in Tour 101. Introduce GPIO edge interrupts and portable button services using the planned AppBut assignment (D5, green) and the board diagram. Use the same concrete board and default setup. Initially isolate GPIO interrupt delivery from deep-sleep restoration by using the shallow-idle floor established in Stage 4 (e.g. `-D em.hal/IdleI.minLevel=1` where that level selects shallow pause). Remove the override in 6.4.

These examples run continuously; establish a bounded capture window containing deliberate stimuli rather than requiring an EOT or halt. Coordinate with the developer: agree on the press sequence, build and load the program, arm Logic 2 and confirm the capture is underway, then prompt the developer to press and release the physical button. The developer may also perform the capture manually and export it for analysis. Use the actual AppBut transitions and durations in the capture, rather than assuming that the requested timings were achieved. Repeat ambiguous or incomplete stimuli as needed. Record the capture duration, observed stimuli, responses, effective idle mode, program sizes, and any limitations. A button press is operator-assisted evidence, not a fully unattended hardware test.

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>6.1 — Button1P: GPIO edge interrupts</strong></summary>

- Implement the MCU-specific `EdgeI` provider, bind `AppButEdge` through BoardC, and verify the physical input assignment, pull configuration, and polarity. Consult the vendor reference software for interrupt clock/power prerequisites, shared IRQ dispatch, pending-event acknowledgement, counter reset, and rearming.
- Build, load, and execute stock `Ex05_Button1P` in shallow idle.
- Ask the developer to press and release the button several times, with clearly separated presses. Correlate D5/AppBut with DbgB idle transitions, DbgC interrupt-handler markers, and the nominal 5 ms AppLed winks. Verify input release and repeated successful detection; one working interrupt is insufficient.
- Distinguish physical switch bounce from missing or duplicate interrupt delivery. Investigate failures to acknowledge or rearm rather than masking them with debounce.

**Expected result:** repeated physical presses reliably deliver GPIO edge interrupts and cause the expected application response in shallow idle. Raw switch bounce may be visible; higher-level debounce is not yet required.

**Encouraged human exercise:** examine the pin and interrupt configuration, and observe the press edge, handler marker, and corresponding LED response in Logic 2.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>6.2 — Button2P: Edge-driven fibers</strong></summary>

- Reuse the Edge provider from 6.1 and the cooperative scheduler established earlier.
- Build, load, and execute stock `Ex06_Button2P` in shallow idle.
- Repeat several separated press/release cycles. Correlate AppBut, DbgB, the DbgC interrupt marker, the DbgD fiber-dispatch marker, and the 5 ms AppLed wink. Verify that the fiber rearms detection and that subsequent presses are handled.
- Record measured timing and any unexplained missed or duplicate responses.

**Expected result:** the GPIO interrupt posts a fiber, the scheduler dispatches it, and repeated physical presses are handled coherently.

**Encouraged human exercise:** follow the interrupt-to-fiber path in the source while inspecting its corresponding markers in the capture.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>6.3 — Button3P: Portable button services</strong></summary>

- Bind the shared `ButtonT` implementation as `BoardC.AppBut`, using the existing Edge provider. Review its portable debounce and duration contract, and ensure the timer/polling services remain accurate.
- Build, load, and execute stock `Ex07_Button3P` in shallow idle. The current program registers nominal 100 ms and 4,000 ms duration thresholds.
- Prompt the developer to make deliberately different presses: a tap clearly shorter than 100 ms, one or more qualifying short presses above 100 ms and below 4 s, and a sustained hold clearly longer than 4 s. Leave enough time between stimuli for any callback and rearming.
- Measure actual press and release durations from AppBut. Verify no response to a sufficiently short tap, one nominal 5 ms AppLed wink after each qualifying short press is released, and one nominal 40 ms SysLed wink while a sufficiently long hold is still active. Account for actual polling granularity and timing accuracy; avoid classifying ambiguous near-threshold stimuli as failures.
- Correlate the DbgC callback marker with the physical stimulus and LED response. Check repeatability and unexpected extra callbacks, and document observed thresholds or limitations.

**Expected result:** the shared portable button service rejects brief taps, distinguishes qualifying short presses from sustained holds, and responds correctly to repeated user input.

**Encouraged human exercise:** try the different press durations yourself, and compare what you observed with the measured input waveform and application response.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>6.4 — GPIO wakeup from deep sleep</strong></summary>

- Remove the shallow-idle override to restore the default deep-sleep configuration.
- Extend the Edge provider's sleep-entry and sleep-leave integration as needed to preserve or restore the input state, pin mux, pull configuration, wake source, interrupt state, and rearming behavior. Respect the normal callback and interrupt-restoration ordering.
- Repeat the representative press/release sequences from Ex05, Ex06, and Ex07 using the default idle behavior. Observe multiple complete sleep–press–wake–release–return-to-sleep cycles, not simply the first wake.
- Correlate actual AppBut stimuli, DbgB mode markers, handler/fiber callbacks, and driven LED winks. Account for pins that become high impedance in sleep and for wake latency. Confirm continued detection after release, correct portable debounce and hold behavior, and return to the intended idle mode, without unexpected restarts or missed wakes.
- Record separate results for each example, timing and sizes, mode evidence, and any board-specific limitations. A functional capture verifies the intended wake path, not its power consumption; repeat the default sleep-current measurement on the completed distro during Stage 8.

**Expected result:** the raw edge, edge-driven fiber, and higher-level button examples operate reliably across repeated deep-sleep cycles in the default configuration. Document applicable exceptions for targets without a usable button or GPIO wake source.

**Encouraged human exercise:** compare the shallow- and deep-idle captures, including wake latency and the restoration of the physical input after release.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 7 — Integrated applications</strong></summary>

Complete functional qualification of the portable M-core services using stock applications, the same concrete board, and its ordinary default setup. Remove experimental property overrides. Follow Tour 102 for the CoreMark runners, and inspect the current Combo example source for its timing and behavioral contract. Most services should already be in place: investigate failures in the underlying providers rather than changing portable applications simply to make a qualification pass. Use the established Logic 2 capture workflow and record all build sizes, actual timing, console results, and any accepted exceptions. The continuous Combo programs require bounded observation windows rather than normal EOT termination. No power-measurement setup is required in this stage.

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>7.1 — ActiveRunnerP: Computation and microsecond timing</strong></summary>

- Establish or verify the `Common.UsCounter` binding through BoardC, using the applicable architecture-specific provider when available. Configure its clock conversion and understand its counter width, resolution, and measurement/wrap range.
- Build, load, and execute stock `ActiveRunnerP` in the CoreMark bucket, with its default ten iterations.
- Verify the list, matrix, state, and final reference CRCs against Tour 102 and the current workload. Compare reported microseconds with the externally measured compute interval between the opening and closing AppLed winks; exclude the winks and subsequent console output. Ensure the measurement fits the counter's supported range. Investigate wrap, clock-conversion, or timing discrepancies rather than interpreting an invalid internal measurement as actual compute time.
- Record all emitted size metrics, CRCs, elapsed times, timing difference, and normal termination.

**Expected result:** the complete portable computational workload executes correctly, and the microsecond counter reports a valid elapsed time consistent with external instrumentation.

**Encouraged human exercise:** build and execute ActiveRunnerP, inspect the CRCs and reported time in the serial monitor, and measure the compute interval using Logic 2 cursors.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>7.2 — HelloBlinkerP: Sustained console and timekeeping</strong></summary>

- Build, load, and execute stock Combo `Ex01_HelloBlinkerP`.
- Capture a bounded interval containing several complete timestamped hello-world records and their corresponding LED transitions. Verify the monotonically increasing application counter (advancing by five per report in the current source), elapsed timestamps, and ten nominal 500 ms BusyWait/toggle cycles per reporting interval.
- Compare measured intervals with the actual BusyWait calibration from 2.3, accounting for console and work overhead rather than requiring exact nominal intervals. Confirm sustained operation without unexpected restarts or error output.

**Expected result:** the portable GPIO, BusyWait, formatted console, and uptime services operate coherently over repeated iterations.

**Encouraged human exercise:** observe the repeated console output and compare its timestamp intervals with the LED transitions.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>7.3 — HelloBlinkerTickerP: Dynamic concurrent tickers</strong></summary>

- Build, load, and execute stock Combo `Ex02_HelloBlinkerTickerP` with default deep-sleep behavior.
- Capture sufficiently long to establish the initial rates, observe at least the first automatic rate change (nominally after 60 s), and collect several complete reports afterward (typically about 80 s or longer, as needed for the actual target). Verify the nominal initial AppLed, SysLed, and reporting periods of 3 s, 2 s, and 5 s respectively.
- Examine the timestamped print reports, reported counts and accumulated errors, actual LED pulses, rate-transition messages, and return to idle. Account for the quarter-second period representation, serialized callbacks, alignment, and transient count allowances in the current source. Do not confuse expected transitional markers with accumulated errors or unexpected stoppage.
- Verify the adjusted LED rates after the automatic transition and continued periodic reporting. Record sizes, observation window, timing, and any meaningful discrepancies.

**Expected result:** multiple tickers run coherently in the ordinary low-power configuration, and automatic rate changes preserve correct scheduling and reporting without accumulated application errors.

**Encouraged human exercise:** observe the console status and LED cadence before and after the automatic rate change.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>7.4 — HelloBlinkerTickerButtonP: Interactive integrated application</strong></summary>

- Build, load, and execute stock Combo `Ex03_HelloBlinkerTickerButtonP` with default idle behavior. Review its current button duration thresholds (nominally 10 ms and 2 s), periodic reports, and automatic rate-change schedule (nominally 60 s).
- Coordinate the capture and human stimuli as in Stage 6. Observe the initial rate, then use clearly qualifying short presses to exercise rate cycling (1x, 2x, 4x, 8x, and back to 1x). Measure actual AppBut durations. Allow enough observation time to verify the changed cadence and distinguish expected rate-transition counts from stable counts. Account for the automatic rate-change ticker if it fires during the sequence.
- Use a clearly over-two-second hold to stop the app/sys LED tickers. Verify the stop message, zero LED tick counts in settled reporting windows, and continued print-ticker operation. Then supply another qualifying short press to restart the LED tickers and observe the resumed rates and reports. Schedule or interpret stimuli relative to any automatic rate change; do not assume the stopped state lasts indefinitely.
- Correlate button transitions, console messages, LED behavior, and idle activity. Verify no unexpected resets, persistent count errors, or unexplained duplicate button callbacks. Record the actual stimulus sequence, timing, sizes, and observed results.

**Expected result:** the integrated application supports dynamic rate changes, stop/restart, and continued reporting while GPIO wakeup, buttons, timers, fibers, console, and deep sleep operate together.

**Encouraged human exercise:** perform the short- and long-press sequence, and inspect how reported rates and LED cadence change.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>7.5 — SleepyRunnerP: Retained computation across sleep cycles</strong></summary>

- Build, load, and execute stock `SleepyRunnerP` in the CoreMark bucket, using its default ten iterations and aligned one-second ticker.
- Verify each of the ten DbgD computation brackets and successive reported CRCs against the current CoreMark reference sequence, including the final CRC. Verify periodic wakeups, retained computation/application state, return to sleep, and normal termination after the tenth iteration.
- Measure computation duration and wake cadence. Compare individual work intervals with the ActiveRunnerP baseline rather than demanding that average per-iteration timing be identical. Record sizes, CRC sequence, measured timings, and any discrepancies.
- Establish this functional workload before attempting an energy benchmark; no power measurements are required here.

**Expected result:** the same portable computational workload runs correctly in periodic bursts across repeated deep-sleep cycles, retaining the necessary state and reaching normal termination. This qualifies the workload behavior used in subsequent energy characterization.

**Encouraged human exercise:** compare the continuous ActiveRunnerP compute interval with the separated SleepyRunnerP work brackets and idle intervals.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 8 — Power characterization</strong></summary>

Follow Tours 102 and 104. Functional qualification is complete for the default board and setup. Characterize that same configuration without experimental overrides. Establish reproducible measurement conditions using the board diagram, vendor documentation, and the operator-assisted programming/measurement choreography in Stage 5. Record the supply voltage, measurement rail, instrument, mode, tool version, build configuration, sizes, and any relevant wiring or retention details. Use an instrument appropriate to the target and its current range.

Both checkpoints are raw characterization experiments: EM•Scope `grab --raw` records the data, and the developer/AI subsequently selects measurement boundaries and computes the requested metrics. Raw mode does not perform the formal benchmark event analysis. For PPK2, the raw capture always includes two digital channels alongside the current stream; unconnected inputs have undefined values and must be ignored. Stage 9 separately uses the formal EM•Scope energy benchmark workflow. Preserve the raw characterization results in the logbook; scratch captures may be recycled after analysis if the procedure, windows, and numerical evidence are recorded. The objective is to establish nominal active and sleep power values that can be compared with the manufacturer's published specifications. Match or explain differences in supply voltage, clock frequency, execution memory, retained SRAM, peripherals, measurement rail, and workload; do not require numerical agreement with a datasheet measured under different conditions.

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>8.1 — ActiveRunnerP: Nominal work power (WRK)</strong></summary>

- Build and load stock `ActiveRunnerP` with its default ten CoreMark iterations. Use the supported programming arrangement and the normal loader; then coordinate changing to the power-measurement arrangement with the developer where necessary.
- Connect the PPK2's digital input D0 to the physical AppLed signal, with the correct logic voltage reference and common ground for the measurement arrangement. Verify the pin and its active polarity from the board configuration. D1 need not be connected; disregard its values. For another suitable instrument, establish an equivalent synchronized current/marker measurement.
- Use EM•Scope raw capture (`grab --raw`, with appropriate instrument mode, voltage, and duration). Arrange the load/reset and capture start so the opening and closing LED winks and the complete intervening workload are recorded. Coordinate the human reset or power-on stimulus with confirmed capture readiness. No separate Logic 2 capture is required when the synchronized power/marker capture supplies the evidence.
- After acquisition, inspect the raw digital and current streams. Select the compute interval from the end of the opening AppLed wink to the beginning of the closing wink, accounting for actual pin polarity. Exclude startup, both winks, and console output. Confirm that both boundaries and the intervening current data are within the valid common sampled interval.
- Calculate duration, mean work current, charge (integrated current), nominal work power, and work energy for the ten iterations (using documented voltage for nominal power/energy, or measured voltage if available). Record the analysis window and compare compute time with the functional baseline in 7.1. Do not report raw-mode results as EM•Scope benchmark scores.

- Compare nominal active current/power with relevant manufacturer specifications, noting the test workload and conditions as well as any differences. Use the reference to assess plausibility rather than assuming CoreMark is the manufacturer's test workload.

**Expected result:** reproducible nominal active-work current and power, duration, charge, and workload energy, measured over the actual ten-iteration compute interval.

**Encouraged human exercise:** inspect both AppLed winks in the raw trace, identify the computation window, and compare the measured time with the earlier Logic 2 result.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>8.2 — DeepSleepP: Nominal sleep power (SLP)</strong></summary>

- Repeat the default deep-sleep characterization from 5.5 using stock `Ex15_DeepSleepP`, with the experimental idle floor omitted. Use the same rail, instrument mode, nominal voltage, measurement arrangement, startup conditions, and analysis window where practical; document any changed conditions.
- Disconnect unnecessary digital instrumentation that could perturb low-current measurements. Neither PPK2 digital input is needed for this check; disregard the two undefined digital channels in the raw capture.
- Use EM•Scope `grab --raw` to record current through the startup/sleep transition and a stable idle window, coordinating physical reset or power-on if needed. The developer/AI inspects the samples after acquisition and calculates the mean SLP current and nominal power in the stable plateau.
- Compare with the developmental deep-sleep baseline in 5.5 and applicable device specifications under comparable conditions. Where a shallow-sleep measurement is available from Stage 5, retain it as a complementary reference; the default deep-sleep measurement remains the required baseline. Investigate a meaningful regression, including changes in retained state, additional services, or bench configuration. Record current, nominal power, analysis window, sizes, and relevant deviations. Do not overwrite the Stage 5 measurements.

**Expected result:** confirmation that the completed default distro maintains the intended low sleep current, with a reproducible final SLP baseline.

**Encouraged human exercise:** compare the stable sleep plateaus and recorded measurement conditions from Stages 5 and 8.

</details>

</details>

<details style="margin: 1em 0;">
<summary style="font-size: 1.45em; padding: 0.25em 0;"><strong>Stage 9 — Energy benchmarking</strong></summary>

Follow Tour 104. Unlike Stage 8's independent work and sleep power characterization, this stage uses the complete EM•Scope benchmark acquisition, event analysis, energy projection, and scoring workflow. Each checkpoint produces a persistent benchmark capture. The default configuration in 9.1 is required; additional configurations in 9.2 onward are optional.

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>9.1 — CoreMarkC: Default configuration (required)</strong></summary>

- Build and execute `em.mark.coremark/CoreMarkC`, using the default board and setup. The qualified SleepyRunnerP workload in 7.5 establishes the expected underlying computation and periodic wakeup behavior.
- Follow the standard EM•Scope benchmark acquisition and analysis workflow described in Tour 104, using the appropriate instrument mode, voltage, acquisition duration, and operator-assisted measurement arrangement. Do not use `--raw` for this checkpoint.
- Inspect the event recognition and sleep intervals, choose and record appropriate analysis settings (including any startup trimming and event window), and confirm that the selected work events represent the intended workload. Compare the measured work/sleep characteristics with the functional and raw characterization results without assuming identical measurement boundaries.
- Retain the normal benchmark capture and accompanying acquisition, analysis, program, board, setup, and image-size metadata in the distro bucket's `emscope-captures` collection under `checkpoint-9.1`, following existing packaging conventions. If refreshing an existing capture, compare the new result with the previous one and coordinate any replacement; do not silently overwrite evidence.
- Verify the saved capture opens and scores correctly in EM•Builder and, where applicable, reproduce the analysis with the EM•Scope CLI. The collection's GUI event-window setting is a default for future captures, not the analysis setting of previously saved captures. Encourage the developer to align it with the intended benchmark setting; inspect the saved analysis metadata for the actual event window. Record the measured energy per event, sleep current/power, EM•eralds projections, relevant analysis settings, and capture location. Distinguish official benchmark metrics from the raw compute-only characterization in 8.1.

**Expected result:** a persistent, reproducible, formally analyzed CoreMark composite capture representing the default qualified configuration and visible through the ordinary EM•porium benchmark interface. Successful completion of 9.1 concludes the canonical qualification sequence, subject to review of explicitly documented exceptions.

**Encouraged human exercise:** open the retained capture in EM•Builder and inspect its work events, sleep intervals, image sizes, setup metadata, and energy projections.

</details>

<details style="margin: 0.65em 0;">
<summary style="font-size: 1.17em; padding: 0.25em 0;"><strong>9.2 onward — CoreMarkC: Alternative configurations (optional)</strong></summary>

Checkpoint 9.1 completes the canonical qualification of the default configuration. These optional checkpoints extend its formal `CoreMarkC` benchmark with meaningful configuration variations selected jointly by the developer and AI. A distro may have zero, one, or many additional captures. There is no prescribed matrix, required number of variations, or requirement to test every permutation.

- Start each comparison from the qualified 9.1 default board and setup. Normally vary one meaningful configuration dimension at a time, restoring the default before exploring the next dimension. Combine variations only when there is a specific engineering question that warrants it.
- Consider an alternate compiler, different supported SRAM retention amounts, clock frequencies, or flash versus SRAM execution, where meaningful and supported by the target. Select the minimum set of measurements that reveals the effect; for example, minimum safe retention and full retention may be sufficient. Retain results even when an alternative performs worse than the default.
- Prefer named setups or explicit property overrides to temporary source edits. Where a useful configuration is not yet exposed, collaborate on the necessary implementation or property. Verify that the resulting configuration is valid, preserves required runtime state, and behaves correctly before measuring. Keep portability and target-specific semantics distinct, and preserve default behavior.
- Repeat the formal 9.1 workflow (not raw capture) for each selected variation. Keep the workload, board, voltage, measurement arrangement, and other conditions consistent where practical. Adjust analysis settings when necessary to include the actual work event, and document the reason for any changed conditions.
- Add a numbered entry (9.2, 9.3, 9.4, and so on) under Stage 9 in the distro's `CHECKPOINTS.md`. Give each entry a descriptive title, and record the timestamp, purpose, exact configuration and changes relative to 9.1 (including any property overrides or relevant source changes), build/image sizes, acquisition and analysis settings, observed event timing and energy, sleep current/power, EM•eralds projections, and comparison with the baseline. Link the corresponding capture.
- Store each complete benchmark package in the distro bucket's `emscope-captures` collection, using the directory names `checkpoint-9.2`, `checkpoint-9.3`, `checkpoint-9.4`, and so on. Preserve `checkpoint-9.1` as the default baseline. Keep the detailed configuration description and interpretation in the associated checkpoint entry; retain the capture's normal provenance and metadata.
- The distro-owned collection is its characterization record. Complete capture packages may also be copied into a separate cross-distro collection organized around a common portable benchmark, retaining their provenance. Such shared comparisons are independent of the qualification requirement.

**Expected result:** as many additional reproducible, formally analyzed captures as are useful for characterizing the distro's supported configuration choices. No additional captures are required for qualification after 9.1.

**Encouraged human exercise:** open the default and alternative captures together in EM•Builder, compare the size, work, sleep, and energy metrics, and discuss the practical costs and benefits of each configuration.

</details>

</details>
