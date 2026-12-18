# EMR 16 — BlueJoule-OTA: Zephyr versus EM•Script

**Report date:** 2026-12-18  
**Status:** Preliminary engineering results — candidate benchmark  
**Repository snapshot:** EM•porium `dev` at [`1448ba4`](https://github.com/em-foundation/emporium/tree/1448ba46ffbcbe04e6fc443911d68ceb1609345b) (report snapshot; not the measured firmware revision)  
**Targets:** Nordic nRF52832, Nordic nRF54L15, TI CC2340R5  
**Measurement setup:** Nordic Power Profiler Kit II (PPK2), 3.0 V supply

## TLDR

- Bulk BLE data transfer.
- 10,000 bytes in 122 ms.
- Equivalent throughput: **655 kbps**.
- Just two receive buffers.
- No payload accumulation.
- Approximately 500 B of additional code.
- Approximately 500 B of additional SRAM.
- Application-processor images: approximately 10–13 KB.
- Over 10× smaller firmware images on Nordic.
- Approximately 1 KB of data SRAM, excluding stack.
- Comparable or lower transaction energy.
- Further savings through TI SRAM execution.
- Comparable Cortex-M33 and RISC-V energy consumption.
- Three chips, four CPU architectures, five configurations.
- Preliminary results, not official benchmark scores.

[← EM•Reports index](README.md)

## Related Reports

- [EMR 1 — BlueJoule-GATT v0 Definition](001-bluejoule-gatt-definition.md)
- [EMR 9 — nRF54 On-Chip Core Results: Cortex-M33 vs RISC-V](009-nrf54-on-chip-core-results-cortex-m33-vs-riscv.md)
- [EMR 14 — nRF91 Modem Host: Zephyr versus EM•Script](014-nrf91-modem-host-zephyr-vs-emscript.md)
- [EMR 15 — BlueJoule-OTA: Exploring Bulk BLE Data Transfer](015-bluejoule-ota-exploring-bulk-ble-data-transfer.md)

## 1. Introduction

BlueJoule-OTA explores the performance and energy efficiency of bulk data transfer over Bluetooth Low Energy (BLE). Inspired by over-the-air firmware updates, this candidate benchmark isolates communication from flash programming and firmware installation.

This report compares Zephyr and EM•Script implementations across three MCU platforms: Nordic nRF52832, Nordic nRF54L15, and Texas Instruments CC2340R5.

The investigation focuses on three principal questions:

- Can EM•Script match Zephyr's throughput?
- How much additional code and data storage does bulk transfer require?
- How does energy consumption compare?

The investigation also explores alternative processor architectures and memory execution configurations using a common BLE software architecture.

Earlier exploratory work documented in [EMR 15](015-bluejoule-ota-exploring-bulk-ble-data-transfer.md) established the basis for this workload. The present report incorporates subsequent refinements and supersedes the corresponding preliminary measurements.

These results represent an engineering comparison rather than official BlueJoule benchmark scores.

## 2. Defining the Workload

BlueJoule-OTA transfers 10,000 bytes from a BLE Central to a Peripheral. The Peripheral maintains a running byte count and CRC-32 checksum without retaining the incoming payload.

The workload defines three GATT characteristics.

| Characteristic | GATT operation | Purpose |
| --- | --- | --- |
| Start | Write Request | Reset byte count and CRC-32 |
| Data | Write Without Response | Stream payload data |
| Status | Read | Retrieve byte count and CRC-32 |

The Central initiates the transfer, streams the payload, and verifies the final result. The Peripheral requires no advance knowledge of the transfer length.

A common Zephyr-based Central running on an nRF52832 development kit communicates with all Peripheral implementations.

| Parameter | Value |
| --- | --- |
| Payload size | 10,000 bytes |
| BLE PHY | LE 1M |
| Connection interval | 15 ms |
| Effective ATT MTU | 247 bytes |
| Link Layer RX payload limit | 251 bytes |
| Maximum Data write size | 244 bytes |
| Data writes per transfer | 41 |
| Connection security | Unencrypted |

The Central transmits forty 244-byte blocks followed by one 240-byte block. Although individual Data writes require no ATT-level response, BLE Link Layer acknowledgment and retransmission mechanisms remain active.

The workload deliberately excludes encryption, flash programming, and firmware installation, allowing the investigation to focus on bulk communication.

## 3. Scaling the BLE Architecture

The EM•Script implementation extends the existing Basic GATT architecture ([EMR 1](001-bluejoule-gatt-definition.md)) with two capabilities:

- Reception of larger Link Layer packets.
- Asynchronous processing of Write Without Response requests.

The original architecture supports a single packet exchange per connection event. Bulk transfer requires multiple exchanges to fully exploit the available connection interval.

Two alternating 256-byte receive buffers allow the radio to receive one packet while the application processes another. Deferred execution separates application processing from time-critical radio operations without copying the payload into intermediate storage.

| Exchanges per event (nRF52832) | Payload transfer time |
| --- | ---: |
| 2 | 302.07 ms |
| 5 | 122.06 ms |

With five exchanges per connection event, EM•Script matches Zephyr's measured payload throughput of approximately **655 kbps**.

On the nRF52832, application processing typically completes within 335 µs of packet acceptance, comfortably within the observed 2.47 ms spacing between full-length packet receptions.

Increasing throughput from two to five exchanges requires no additional code or buffer storage.

Platform-specific radio drivers accommodate differences in radio hardware, including Nordic's direct-memory reception and TI's FIFO-based reception. The application, GATT services, and common BLE controller architecture remain unchanged across platforms.

The resulting architecture supports continuous streaming with bounded memory requirements, independent of the total payload size.

## 4. Comparing Memory Footprints

The EM•Script implementation achieves throughput parity with Zephyr while requiring substantially less program and data memory.

### Program Memory

| Platform | Zephyr (FLASH used) | EM•Script (application-processor image) | Stored-image reduction factor |
| --- | ---: | ---: | ---: |
| nRF52832 | 110,152 B | 10,232 B | 10.8× |
| nRF54L15 | 143,352 B | 9,600 B | 14.9× |
| CC2340R5 | 165,700 B | 12,768 B | 7.8× (including radio firmware) |

The EM•Script figures count code, constants, and initialized data. On the CC2340R5, an additional 8,444 bytes of vendor radio firmware reside in FLASH and load directly into dedicated radio memory, never occupying application-processor SRAM. Including that firmware gives 21,212 bytes of stored program content. The separate 2,048-byte TI configuration area is excluded from the comparison.

The approximately 12 KB application-processor footprint remains the key figure when considering SRAM execution: FLASH capacity poses less of a constraint than the SRAM required to hold executable code and constants.

EM•Script retains security-related BLE machinery, even though the workload uses an unencrypted connection.

### Data SRAM

| Platform | Zephyr | EM•Script |
| --- | ---: | ---: |
| nRF52832 | 26,356 B | 920 B |
| nRF54L15 | 34,124 B | 956 B |
| CC2340R5 | 33,456 B | 1,032 B |

Zephyr's reported RAM usage includes reserved stacks. EM•Script's figures represent committed data SRAM, excluding its shared execution stack. These figures therefore do not support a direct RAM reduction factor.

### Incremental Cost

Comparing BlueJoule-OTA with Basic GATT isolates the additional memory requirements of bulk transfer within EM•Script.

| Platform | Additional code and constants | Additional data SRAM |
| --- | ---: | ---: |
| nRF52832 | 536 B | 496 B |
| nRF54L15 | 500 B | 492 B |
| CC2340R5 | 636 B | 492 B |

Most of the additional SRAM accommodates the two enlarged receive buffers.

Bulk transfer consequently adds approximately half a kilobyte each of program and data memory, without introducing storage requirements proportional to the payload size.

## 5. Comparing Energy Consumption

All power measurements use a Nordic Power Profiler Kit II (PPK2) with a 3.0 V supply. Transaction energy derives from the measured charge multiplied by the supply voltage.

The measurement window encompasses the complete connection transaction, rather than just the payload transfer.

### Transaction Energy

| Platform | Zephyr | EM•Script | Energy savings |
| --- | ---: | ---: | ---: |
| nRF52832 | 2,321 µJ | 2,328 µJ | −0.3% |
| nRF54L15 | 1,313 µJ | 1,226 µJ | 6.6% |
| CC2340R5 | 2,344 µJ | 2,220 µJ | 5.3% |

### Transaction Duration

| Platform | Zephyr | EM•Script |
| --- | ---: | ---: |
| nRF52832 | 426.2 ms | 456.4 ms |
| nRF54L15 | 426.0 ms | 455.8 ms |
| CC2340R5 | 410.0 ms | 456.4 ms |

Although EM•Script exhibits slightly longer overall transactions, both implementations achieve equivalent payload throughput.

Radio activity dominates energy consumption during bulk transfer. Consequently, the substantial reduction in software footprint does not translate into a proportional reduction in transaction energy.

EM•Script nevertheless achieves comparable or lower energy consumption across all three platforms while maintaining a significantly smaller memory footprint.

These measurements represent individual engineering captures rather than statistically characterized benchmark results.

## 6. Exploring Architectural Portability

Beyond the three primary platform comparisons, EM•Script enables exploration of alternative processor architectures and memory execution configurations.

### Execution from SRAM

The CC2340R5 supports execution from either FLASH or SRAM.

| Execution memory | Transaction energy |
| --- | ---: |
| FLASH | 2,220 µJ |
| SRAM | 2,034 µJ |

The measured SRAM configuration consumes 8.4% less transaction energy without modifying the application or common BLE architecture. Its SRAM-resident code, vectors, and constants occupy 12,748 bytes; committed data SRAM adds 1,032 bytes, excluding the execution stack.

### Alternative Processor Architectures

The nRF54L15 supports both Cortex-M33 and RISC-V execution.

| Processor | Execution memory | Transaction energy |
| --- | --- | ---: |
| Cortex-M33 | NVM | 1,226 µJ |
| RISC-V | SRAM | 1,237 µJ |

Both configurations exhibit remarkably similar energy consumption, consistent with the earlier Basic GATT investigation in [EMR 9](009-nrf54-on-chip-core-results-cortex-m33-vs-riscv.md). Since the execution memory also differs, this comparison does not isolate the energy characteristics of the processor architectures themselves. The RISC-V energy capture remains preliminary pending packet-level validation.

Across the investigation, a common EM•Script application and BLE architecture span three chips, four CPU architectures, and five execution configurations.

This portability provides a foundation for exploring hardware-specific energy optimizations without restructuring application software.

## 7. Conclusions

BlueJoule-OTA demonstrates that a compact BLE implementation can achieve high-throughput bulk data transfer without sacrificing energy efficiency.

Across three MCU platforms, EM•Script delivers:

- Equivalent payload throughput to Zephyr.
- Application-processor images of approximately 10–13 KB.
- Approximately 1 KB of committed data SRAM, excluding stack.
- Comparable or lower transaction energy.

Extending Basic GATT to support bulk transfer requires only modest additional code and data memory. Two alternating receive buffers accommodate continuous streaming without storage requirements proportional to the payload size.

The same software architecture also accommodates different radio implementations, processor architectures, and execution memories.

These results reinforce an earlier observation from the nRF91 cellular investigation documented in [EMR 14](014-nrf91-modem-host-zephyr-vs-emscript.md). When radio activity dominates transaction energy, even dramatic reductions in software footprint may yield only modest energy savings.

Achieving comparable radio transaction energy with substantially less software represents an important result in its own right. The smaller implementation leaves more memory available for application functionality and makes SRAM execution practical.

In deployed systems, bulk transfers may occur infrequently. Application processing, sleep consumption, and memory retention between radio transactions offer additional opportunities for energy savings beyond those measured by this workload.

Future work will explore encrypted bulk transfer, higher-speed BLE PHYs, and hardware-specific energy optimizations.

These results establish a foundation for secure, energy-efficient bulk data transfer on resource-constrained embedded systems.

