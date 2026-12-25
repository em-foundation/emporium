# EMR 17 — Staged Execution from SRAM

**Report date:** 2026-12-25  
**Status:** Preliminary engineering results  
**Repository snapshot:** EM•porium `dev` (snapshot pending)  
**Targets:** TI CC2340R5  
**Measurement setup:** Nordic Power Profiler Kit II (PPK2), EM•Scope

## TLDR

- Energy advantages of SRAM execution on the TI CC2340R5.
- Predictive-maintenance ML workload requiring 53.4 KB.
- Only 32 KiB of executable SRAM available.
- Model partitioned into encoder and decoder stages.
- Programmatically defined EM•Script overlays.
- Automatic placement of code, constants, and data.
- Two overlay images: 24.5 KB and 24.8 KB.
- Both overlays sharing the same physical SRAM.
- Intermediate state maintained in resident memory.
- Total executable SRAM footprint: 30.5 KB.
- DMA-assisted overlay loading from flash.
- DMA transfer descriptors prepared at startup.
- CPU in light idle during overlay transfers.
- Monolithic flash execution: **154.8 µJ**.
- Staged SRAM execution: **101.6 µJ**, including loading.
- Approximately **35% energy savings** on identical hardware.
- Applicable to other MCUs favoring SRAM execution.

[← EM•Reports index](README.md)

## Related Reports

- [EMR 16 — BlueJoule-OTA: Zephyr versus EM•Script](016-bluejoule-ota-zephyr-versus-emscript.md)

## 1. Introduction

Executing embedded software from SRAM rather than flash can offer significant energy savings on certain MCU architectures. But what happens when the application exceeds available SRAM?

Many energy-constrained embedded applications follow a wake–work–sleep execution pattern. The work performed during each wake cycle often consists of sequential activities whose code and constants need not reside in SRAM simultaneously.

This observation motivates a staged execution architecture in which portions of an application are dynamically loaded from flash into a shared SRAM region.

Earlier investigations using EM•Scope demonstrated the energy advantages of SRAM execution on the Texas Instruments CC2340R5, making it a particularly suitable target for this investigation.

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


