# EMR 17 — Staged Execution from SRAM

**Report date:** 2026-12-25  
**Status:** Preliminary engineering results  
**Repository snapshot:** EM•porium `dev` at [`d79be89`](https://github.com/em-foundation/emporium/tree/d79be89e04c68ed2999ad6093fea6a7fa681ddd8) (report snapshot; not the measured firmware revision)  
**Target:** Texas Instruments CC2340R5, Arm Cortex-M0+  
**Measurement setup:** EM•Scope, Nordic Power Profiler Kit II (PPK2), 3.0 V supply

## TLDR

- Energy advantages of SRAM execution.
- Predictive-maintenance ML workload.
- Quantized autoencoder with 45,000 parameters.
- Monolithic code and constants: 53.4 KB.
- TI CC2340R5: 48 MHz Cortex-M0+, 36 KiB SRAM.
- Model partitioned into encoder and decoder stages.
- Programmatically defined EM•Script overlays.
- Two overlay images: 24.5 KB and 24.8 KB.
- Application-managed working set in SRAM.
- Total static SRAM footprint: 32.1 KB.
- DMA-assisted overlay loading from flash.
- DMA transfer descriptors prepared at startup.
- CPU in light idle during overlay transfers.
- Execution time reduced by 13.7%.
- Average active power reduced by 24.0%.
- Monolithic flash execution: **154.7 µJ**.
- Staged SRAM execution: **101.5 µJ**, including loading.
- Approximately **35% energy savings**.
- Sleep current of approximately 0.6 µA.
- Applicable to other MCUs favoring SRAM execution.

[← EM•Reports index](README.md)

## Related Reading

- [EM•Bite #3 — BlueJoule: Same HW, Different SW, Lower Energy](https://openem.org/em-bites/03-bluejoule/)
- [EM•Bite #4 — Introducing EM•Scope](https://openem.org/em-bites/04-emscope/)
- [EMR 6 — Cache Statistics and Instruction-Fetch Pressure](006-cache-statistics-and-instruction-fetch-pressure.md)
- [EMR 8 — TI CC2340R5 Connection-Event Drilldown](008-ti-cc2340r5-connection-event-drilldown.md)
- [EMR 14 — nRF91 Modem Host: Zephyr versus EM•Script](014-nrf91-modem-host-zephyr-vs-emscript.md)
- [EMR 16 — BlueJoule-OTA: Zephyr versus EM•Script](016-bluejoule-ota-zephyr-versus-emscript.md)

## 1. Introduction

Executing embedded software from SRAM rather than flash can offer significant energy savings on certain MCU architectures. But what happens when the application exceeds available SRAM?

Many energy-constrained embedded applications follow a wake–work–sleep execution pattern. The work performed during each wake cycle often consists of sequential activities whose code and constants need not reside in SRAM simultaneously.

This observation motivates a staged execution architecture in which portions of an application are dynamically loaded from flash into a shared SRAM region.

Earlier investigations documented in [EM•Bite #4](https://openem.org/em-bites/04-emscope/) demonstrated approximately 40% energy savings through SRAM execution of a synthetic CoreMark workload on the Texas Instruments CC2340R5, making it a particularly suitable target for this investigation.

Using a predictive-maintenance ML workload that exceeds available executable SRAM, this report explores how EM•Script supports staged execution and whether the resulting energy savings justify the cost of dynamically loading each stage.

Although demonstrated on the CC2340R5, the architecture is applicable to other MCU targets where SRAM execution offers similar advantages.

## 2. Defining the Workload

Consider a battery-powered predictive-maintenance device that periodically wakes to analyze vibration data from industrial equipment.

A typical wake cycle might consist of three distinct phases:

- **Acquisition:** Collect vibration samples from a sensor.
- **Analysis:** Process the samples using an ML model.
- **Communication:** Transmit results or report an anomaly when necessary.

Each phase has its own memory and energy requirements. The ML model represents the computational centerpiece of the application, with acquisition and communication providing supporting functionality.

For this investigation, we focus exclusively on the analysis phase, using a quantized autoencoder that processes 90 input values and produces an anomaly score. The model comprises eight dense layers with approximately 45,000 parameters, including INT8 weights and INT32 biases.

The monolithic EM•Script implementation requires 53.4 KB of code and constants, with model parameters accounting for most of this footprint.

Our target device, the [TI CC2340R5](https://www.ti.com/product/CC2340R5), is an ultra-low-power wireless MCU featuring:

- 48 MHz Arm Cortex-M0+ processor.
- 512 KiB of flash.
- 36 KiB of SRAM.

Of particular interest is the energy efficiency of its SRAM, both during active execution and during sleep with full memory retention.

Although the complete workload can execute directly from flash, it cannot reside entirely in SRAM.

This example illustrates two distinct opportunities for staged execution:

- **Across phases:** Individual phases fit in SRAM, but the complete application does not.
- **Within a phase:** The computational workload itself exceeds available SRAM.

The architecture presented in this report addresses both scenarios. Our investigation focuses on the second.

## 3. Partitioning the Workload

The autoencoder used in this investigation naturally decomposes into two sequential computational stages:

- **Encoder:** Transforms 90 input values into a compact, 16-byte intermediate representation.
- **Decoder:** Reconstructs the input from this intermediate representation and computes an anomaly score.

The original monolithic implementation contains both stages and their associated model parameters. Once the encoder completes its execution, however, its code and parameters are no longer required by the decoder.

By separating the algorithm into two EM•Script modules, each encapsulating its own code and model parameters, we can execute the stages sequentially within the same physical region of SRAM. Shared input values, intermediate results, and the resulting anomaly score remain in resident memory.

The symmetric structure of the autoencoder results in approximately equal memory requirements for the two stages, making this particular model well suited to a two-stage implementation.

Partitioning the workload is distinct from the mechanism used to execute it. The appropriate decomposition depends on the structure of the application, the dependencies between stages, and the available SRAM.

More complex models or smaller memory budgets may require finer-grained partitioning. For this investigation, two stages are sufficient.

The remaining challenge is to support their execution without introducing application-specific memory management or excessive runtime overhead.

## 4. Defining EM•Script Overlays

Overlays are a long-established software technique for executing programs that exceed available memory. Once commonplace in memory-constrained systems, overlays offer renewed relevance in energy-constrained embedded applications.

Rather than supporting complex hierarchies of overlays, EM•Script adopts a simpler model:

- **Resident image:** Code, constants, and data that remain accessible throughout application execution.
- **Transient images:** Code, constants, and data associated with individual stages of execution.

Each transient image is stored in flash and loaded into a shared SRAM region when required.

Earlier investigations in [EMR 6](006-cache-statistics-and-instruction-fetch-pressure.md) examined the relationship between software footprint and instruction-cache activity. Staged execution offers a different approach to managing instruction and constant accesses.

In effect, the application manages its own cache. Unlike a conventional hardware cache, which responds dynamically to memory accesses, the application knows which computational stage comes next and when the current stage can be evicted.

EM•Script defines overlays programmatically rather than through manually constructed linker scripts. Each overlay specifies an entry function and one or more EM•Script buckets. A bucket is simply a named collection of EM•Script modules.

Buckets provide a convenient granularity for assigning related modules to an overlay. Modules not assigned to an overlay become part of the resident image.

During program generation, the EM•Script toolchain automatically assigns code, constants, and data to their corresponding linker sections and generates the linker script. The resulting executable contains the resident image, individual overlay images, and descriptors identifying their memory locations and sizes.

The application invokes each overlay through its `exec()` function, which loads the corresponding image into SRAM before invoking its entry function.

For our autoencoder workload, two overlays encapsulate the encoder and decoder, while the application infrastructure and shared model state remain resident.

From the application's perspective, staged execution becomes a sequence of ordinary function calls. The application determines what to execute and when; the EM•Script infrastructure manages memory placement and image loading.

## 5. Optimizing Overlay Loading

EM•Script separates overlay execution from image loading through a common `ImageLoaderI` interface, allowing implementations tailored to the capabilities of individual MCUs.

Conceptually, loading an overlay is similar to initializing the resident image during system startup:

- Copy executable code (`text`).
- Copy read-only constants (`const`).
- Copy initialized writable data (`data`).
- Zero uninitialized writable data (`bss`).

Although a CPU-based implementation is straightforward, our initial experiments revealed substantial loading overhead, undermining the benefits of SRAM execution.

Replacing CPU-based copying with DMA transfers dramatically reduced this overhead. However, the capabilities of modern DMA controllers offer opportunities for further optimization.

The CC2340R5 DMA controller supports chaining multiple transfer operations, allowing the individual copy and zeroing operations to be combined into a single DMA job.

Preparing the descriptors that effectively program the DMA controller introduces additional software overhead. Much of this work, however, need not occur each time an overlay is loaded.

The EM•Script implementation exploits three levels of optimization:

- **Build-time preparation:** Determine the memory locations and sizes of individual image sections.
- **Startup-time specialization:** Prepare reusable DMA transfer descriptors for each overlay.
- **Runtime execution:** Initiate the prepared DMA job and enter CPU light idle until completion.

Moving computation from runtime to startup reduces recurring execution overhead. Moving computation further upstream to build time can also eliminate code that would otherwise occupy valuable resident SRAM.

The resulting image loader minimizes both loading energy and runtime software complexity, exploiting the DMA controller as an autonomous data-movement engine.

These optimizations remain transparent to the application. Alternative implementations of `ImageLoaderI` can exploit the capabilities of other MCUs without changing the application or its overlay definitions.

## 6. Memory Footprint

Staged execution trades additional flash storage for reduced SRAM requirements. This is an attractive tradeoff on MCUs where flash capacity typically exceeds SRAM capacity by a substantial margin.

The following table compares the aggregate section sizes of the monolithic and staged implementations.

| Section | Monolithic (bytes) | Staged (bytes) |
| --- | ---: | ---: |
| Text | 5,628 | 7,004 |
| Constants | 47,812 | 47,952 |
| Initialized data | 44 | 0 |
| Uninitialized data | 412 | 1,688 |
| **Total** | **53,896** | **56,644** |

The staged implementation requires additional flash storage for the overlay infrastructure. On the CC2340R5, with 512 KiB of flash and 36 KiB of SRAM, this additional storage is not a significant constraint.

Of greater interest is how the executable code and constants are distributed across the resident and transient images.

| Image | Text (bytes) | Constants (bytes) | Total (bytes) |
| --- | ---: | ---: | ---: |
| Resident | 5,484 | 172 | 5,656 |
| Encoder | 532 | 24,252 | 24,784 |
| Decoder | 988 | 23,528 | 24,516 |

While both overlay images occupy separate regions in flash, they share the same physical region in SRAM. Only the larger of the two overlays determines the size of this region.

The resulting SRAM allocation is as follows:

| Component | Bytes |
| --- | ---: |
| Resident executable image, including linker overhead | 5,672 |
| Shared overlay region | 24,784 |
| Resident writable data | 1,688 |
| **Total static SRAM** | **32,144** |

The staged implementation fits comfortably within the 36 KiB of available SRAM, leaving approximately 4.7 KB for heap, stack, and additional allocations.

The distinction between storage capacity and execution memory is fundamental to this architecture. Flash serves as bulk storage for the complete application, while SRAM accommodates only the resident image and the current computational stage.

A workload that would otherwise require more than 53 KB of executable memory can now execute entirely from SRAM on the same device.

## 7. Energy Measurements

Using EM•Scope, we compare two implementations of the same computational workload on the CC2340R5:

- **Monolithic flash:** Execute the encoder and decoder directly from flash.
- **Staged SRAM:** Load and execute each overlay sequentially from SRAM.

Both implementations follow a wake–work–sleep execution pattern, performing the analysis once per second.

![Monolithic flash versus staged SRAM](assets/017-fig1.png)

<p align="center"><em>Power profiles of monolithic flash and staged SRAM execution.</em></p>

The power profiles reveal two distinct advantages of staged SRAM execution: lower active power and shorter execution time.

| Metric | Monolithic flash | Staged SRAM | Reduction |
| --- | ---: | ---: | ---: |
| Duration (ms) | 22.38 | 19.32 | 13.7% |
| Average power (mW) | 6.91 | 5.25 | 24.0% |
| Energy (µJ) | 154.72 | 101.46 | 34.4% |

The staged SRAM measurements include the overhead of loading both overlays. DMA descriptor preparation occurs once during system startup and is excluded from these recurring workload measurements.

Despite transferring nearly 50 KB from flash to SRAM during each wake cycle, staged execution completes the entire workload approximately 3 ms sooner than monolithic flash execution.

The combination of shorter execution time and lower active power yields approximately 35% energy savings.

Both implementations also exhibit sleep currents of approximately 0.6 µA, preserving the low-power characteristics of the CC2340R5 with full SRAM retention.

These results demonstrate that staged execution not only enables SRAM execution of a workload exceeding available memory, but also delivers substantial energy savings after accounting for overlay loading.

## 8. Conclusions

Staged execution enables applications to exploit the energy advantages of SRAM execution even when their software footprint exceeds available SRAM.

Using a predictive-maintenance ML workload with approximately 45,000 model parameters, we demonstrated this approach on the TI CC2340R5. Despite the overhead of dynamically loading two overlays, staged execution reduces energy consumption by approximately 35% while also reducing execution time.

Several architectural principles emerge from this investigation:

- Partitioning applications into sequential computational stages.
- Managing the application working set explicitly rather than relying on hardware caching.
- Exploiting DMA to minimize image-loading overhead.
- Moving computation from runtime to startup and build time.

Although demonstrated within a single computational phase, the same architecture can accommodate complete applications comprising acquisition, analysis, and communication phases.

An interesting direction for further investigation is the CC2340R2, which provides just 28 KiB of SRAM. Supporting the same ML workload on this device would require further reductions in the resident footprint or finer-grained decomposition of the model. This introduces a broader challenge: partitioning ML models according to the memory constraints of their target devices.

The architecture is not specific to the CC23xx family. Earlier investigations documented in [EM•Bite #3](https://openem.org/em-bites/03-bluejoule/) demonstrated the energy efficiency of executing the entire BlueJoule-GATT workload from SRAM on the Nordic nRF54L15 RISC-V CPU. On devices supporting selective SRAM retention, staged execution may also offer opportunities to reduce sleep energy. Earlier work on the Nordic nRF9151, documented in [EMR 14](014-nrf91-modem-host-zephyr-vs-emscript.md), demonstrated SRAM execution with retention of a single 32 KB memory block.

By treating flash primarily as bulk storage and SRAM as an application-managed execution resource, staged execution opens new opportunities for deploying sophisticated computational workloads on energy-constrained embedded systems.
