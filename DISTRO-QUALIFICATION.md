# Distro Bring-up and Qualification

This guide defines the ordered checkpoints for AI-assisted development and qualification of an EM•porium distro. Each checkpoint establishes a meaningful engineering result and identifies the minimum work needed to reach it. [EM•Tours](tours/) and [EMS-LAG](EMS-LAG.md) provide the supporting procedural and architectural knowledge.

This is a living, version-controlled guide. Its initial scope covers Stages 0–1 and the first two Basic Services checkpoints; later checkpoints will be added as the methodology is exercised.

## Working through the checkpoints

- Start a `QUALIFICATION.md` record at the root of the new distro package. Track checkpoints as pending until their required evidence is established.
- Proceed one checkpoint at a time, using the actual hardware and current source. Explain the goal and relevant Tour material, collaborate on implementation, and investigate failures before proceeding. Do not implement future services merely in anticipation of later checkpoints.
- Use the workspace-pinned EM•Script CLI and normal generated loading tools. Guide developers through representative EM•Builder and instrument GUI activities so they understand and can reproduce the work. Either the developer or AI can execute a check; distinguish optional learning exercises from required evidence.
- Keep the first qualification path to one board and its default setup. Qualify meaningful alternative configurations later.
- Record the actual timestamp, configuration, observed results, relevant evidence, and disposition in the distro record. Preserve all emitted size metrics for successful builds and significant diagnostic findings or corrective actions. Distinguish functional correctness from quantitative accuracy; do not assume identical timing or sizes across distros.
- When qualifying an existing distro, perform each check afresh. Existing source and installed tools can be reused; historical results are a cross-check, not a substitute for current evidence. Do not remove mature code simply to recreate an earlier bring-up milestone.
- Commit at natural development milestones, rather than mandating a commit for every checkpoint. Preserve relevant source provenance, selectively requalify affected checks after changes, and identify the qualified implementation revision at completion. The cumulative record need not represent a single full-suite run.
- Use Logic 2 where appropriate; the standard wiring legend and capture resources are provided in the Tours. Distinguish operator observations, automated measurements, and unverified or deferred work. Record exceptions explicitly.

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

</details>

</details>
