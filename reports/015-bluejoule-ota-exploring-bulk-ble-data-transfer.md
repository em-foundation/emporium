# EMR 15 — BlueJoule-OTA: Exploring Bulk BLE Data Transfer

**Report date:** 2026-12-17  
**Status:** Preliminary engineering results — candidate benchmark  
**Repository snapshot:** EM•porium `dev` at [`0e94c2b`](https://github.com/em-foundation/emporium/tree/0e94c2b0c63b9baf02886fbf29d1ea64fb6a9c26) (report/index snapshot; not the measured firmware revision)  
**Targets:** Nordic nRF52832, Nordic nRF54L15, TI CC2340R5  
**Measurement setup:** Nordic Power Profiler Kit II (PPK2)

## TLDR

- Introduces BlueJoule-OTA, a candidate benchmark.
- Transfers **10,000 bytes** over unencrypted BLE 1M.
- Uses Write Without Response.
- Verifies byte count and CRC-32.
- Requires neither payload storage nor flash writes.
- Uses one nRF52832 reference Central.
- Tests Zephyr on three MCU targets.
- Explores connection intervals of 7.5, 15, and 30 ms.
- Observes unexpected retransmissions on nRF52832 at 7.5 ms.
- Explores dynamic connection interval changes.
- Shorter transactions do not necessarily consume less energy.
- Selects a fixed **15 ms connection interval**.
- All three targets acknowledge five writes per full event.
- Payload transfer takes approximately **122 ms**.
- Useful throughput reaches **655 kbps**.
- nRF52832 transaction charge: **772 µC**.
- nRF54L15 transaction charge: **439 µC**.
- CC2340R5 transaction charge: **777 µC**.
- Extends the payload to 100,000 bytes.
- Uses the same peripheral binary at both payload sizes.
- Retains the one-second benchmark cycle objective.
- These are exploratory measurements, not official benchmark scores.
- Establishes a reference for subsequent EM•Script implementations.

[← EM•Reports index](README.md)

## 1. Introduction

The BlueJoule-GATT and BlueJoule-GATT-Secure benchmarks exercise relatively small exchanges of data over Bluetooth Low Energy (BLE). Many practical embedded applications, however, require the transfer of substantially larger amounts of data. Over-the-air (OTA) firmware updates represent one such application.

BlueJoule-OTA explores a new workload centered on bulk data transfer from a BLE Central to a Peripheral. Rather than implementing an actual firmware update, the workload isolates the communication activity from flash programming and firmware installation.

This report explores the development of a candidate BlueJoule-OTA workload using Zephyr on three MCU platforms: Nordic nRF52832, Nordic nRF54L15, and Texas Instruments CC2340R5. All three Peripheral implementations communicate with the same nRF52832 reference Central.

Much of the investigation focuses on the relationship between connection interval, packet throughput, transaction duration, and energy consumption. Several experimental results challenge the assumption that completing a transaction sooner necessarily consumes less energy.

The objective is to establish a practical, reproducible workload for subsequent comparisons between Zephyr and EM•Script. The measurements presented here represent preliminary engineering results rather than official BlueJoule benchmark scores.

## 2. Defining the Workload

BlueJoule-OTA emulates the transfer phase of an over-the-air firmware update. A BLE Central sends 10,000 bytes of payload to a Peripheral as quickly as possible over an unencrypted connection using the 1 Mbps PHY.

The Peripheral neither stores the incoming payload nor writes it to flash. Instead, it maintains a running byte count and CRC-32 checksum. This approach isolates the communication workload while providing a mechanism for verifying successful data transfer.

The BlueJoule-OTA GATT service exposes three characteristics:

| Characteristic | Operation              | Purpose                                      |
| -------------- | ---------------------- | -------------------------------------------- |
| Start          | Write Request          | Resets the byte count and checksum.          |
| Data           | Write Without Response | Transfers successive blocks of payload.      |
| Status         | Read                   | Returns the current byte count and checksum. |

Following connection establishment and service discovery, the Central performs the following sequence:

1. Writes the Start characteristic.
2. Streams 10,000 bytes through the Data characteristic.
3. Waits for outstanding writes to complete.
4. Reads the Status characteristic.
5. Verifies the byte count and checksum.
6. Disconnects.



Write Without Response eliminates ATT-level responses to individual data writes. Link Layer acknowledgments and retransmissions continue to provide reliable packet delivery.An ATT MTU of 247 bytes, combined with a Link Layer data length of 251 bytes, accommodates up to 244 bytes of application payload per packet. Transferring 10,000 bytes therefore requires 40 full-sized writes and one partial write.

The Central determines the payload length. The Peripheral operates as a streaming receiver, independent of the total transfer size. Larger workloads require no corresponding increase in Peripheral payload storage.

The initial payload size of 10,000 bytes allows us to retain the one-second measurement cycle used by earlier BlueJoule benchmarks, provided the complete transaction finishes within that interval.

## 3. Exploring Connection Intervals

Initial experiments used an nRF52832 DK as both Central and Peripheral, with a fixed 7.5 ms connection interval. This configuration follows the approach used in earlier BlueJoule-GATT experiments.

Although the Peripheral successfully received all 10,000 bytes, examination of the packet captures revealed an unexpected pattern. The Peripheral consistently acknowledged only one new data packet per connection event. The Central attempted to send a second packet, which typically required retransmission during the following event.

Increasing the Nordic SoftDevice Controller event-length setting on the Central, the Peripheral, and both devices failed to eliminate this behavior.

Replacing the nRF52832 Peripheral with an nRF54L15 produced a different result. Using the same Central and the same 7.5 ms connection interval, the nRF54L15 consistently acknowledged two data packets per connection event. This demonstrated that the Central could sustain a higher packet rate. The underlying cause of the nRF52832 limitation remains unresolved.

Increasing the connection interval to 15 ms substantially improved packet packing on both Nordic platforms. Further experiments with a 30 ms interval demonstrated even greater packing on the nRF52832.

| Connection Interval | Peripheral | Writes per Full Event | Payload Transfer Time | Useful Throughput |
|---|---|---:|---:|---:|
| 7.5 ms | nRF52832 | 1 | 302.07 ms | 265 kbps |
| 7.5 ms | nRF54L15 | 2 | 152.06 ms | 526 kbps |
| 15 ms | Both Nordic targets | 5 | 122.06 ms | 655 kbps |
| 30 ms | nRF52832 | 11 | 109.33 ms | 732 kbps |

The 30 ms result uses a dynamic connection interval change before payload transmission.

These results illustrate the importance of packet packing within a connection event. A shorter connection interval does not necessarily produce higher throughput. In this case, increasing the connection interval from 7.5 ms to 15 ms more than doubled the useful throughput on the nRF52832.

Increasing the interval further to 30 ms produced a considerably smaller improvement. At this point, the payload throughput approaches the practical limits of the 1 Mbps PHY.

While these experiments characterize the relationship between connection interval and throughput, they leave open a more interesting question: which configuration consumes the least energy over the complete transaction?

## 4. Exploring Time and Energy

The complete BlueJoule-OTA transaction includes connection establishment, service discovery, payload transfer, status verification, and disconnection. While a longer connection interval improves packet packing during payload transfer, a shorter interval can accelerate the individual exchanges preceding and following the transfer.

To explore this tradeoff, we modified the Central to establish a connection with a 7.5 ms interval and subsequently request a 15 ms interval during service discovery. Both Nordic Peripherals successfully handled this transition.

Compared with a fixed 15 ms interval, the dynamic approach reduced the complete transaction duration by approximately 105 ms without changing payload throughput.

We then used the Nordic Power Profiler Kit II (PPK2) to examine whether this reduction in transaction duration translated into lower energy consumption on the nRF54L15. A third experiment used a fixed 30 ms connection interval.

| Connection Interval | Measurement Window | Measured Charge |
|---|---:|---:|
| 7.5 → 15 ms | 320.2 ms | 443.72 µC |
| Fixed 15 ms | 425.1 ms | 442.07 µC |
| Fixed 30 ms | 697.8 ms | 436.85 µC |

The results proved somewhat surprising. Despite completing the transaction approximately 25% sooner, the dynamic configuration consumed virtually the same charge as the fixed 15 ms configuration.

Increasing the connection interval to 30 ms yielded approximately 1% lower measured charge while substantially extending the transaction duration.

These observations highlight an important distinction between elapsed time and energy consumption. Extending a connection does not necessarily incur a proportional energy penalty, particularly when the Peripheral can enter low-power states between radio activities.

The measurements represent individual captures rather than statistical averages. The small differences in measured charge do not establish a meaningful energy advantage for any of the three configurations.

Given these results, we selected a fixed 15 ms connection interval for the candidate BlueJoule-OTA benchmark. This configuration provides good payload throughput, avoids dynamic connection parameter changes, and leaves ample time within the intended one-second measurement cycle.

## 5. Establishing a Reference

Having selected a fixed 15 ms connection interval, we established a common Zephyr reference across three MCU platforms. All three Peripherals use the same nRF52832 Central, application protocol, payload size, and connection interval.

The two Nordic implementations use nRF Connect SDK 3.0.2 with Zephyr 4.0.99. The Texas Instruments implementation uses the SimpleLink distribution of Zephyr 3.7.

All three platforms successfully receive and verify the complete 10,000-byte payload. Each accommodates five full-sized data writes per connection event, with eight full events followed by a final partial write.

The CC2340R5 negotiates an asymmetric Link Layer data length: 251 bytes for reception and 27 bytes for transmission. This asymmetry does not limit throughput because the bulk data travels from the Central to the Peripheral.

| Peripheral | Payload Transfer | Connection Duration | Measured Charge |
|---|---:|---:|---:|
| nRF52832 | 122.06 ms | 421.62 ms | 771.71 µC |
| nRF54L15 | 122.06 ms | 421.62 ms | 438.57 µC |
| CC2340R5 | 122.06 ms | 406.62 ms | 777.46 µC |

The CC2340R5 begins payload transmission one connection event earlier than the Nordic implementations, accounting for its 15 ms shorter connection duration.

Despite nearly identical payload throughput across all three platforms, the measured charge differs considerably. The nRF54L15 consumes approximately 43% less charge than either of the other two platforms. Interestingly, the nRF52832 and CC2340R5 differ by less than 1%.

The resulting Zephyr implementations also provide preliminary memory-footprint reference points.

| Peripheral | Flash | RAM |
|---|---:|---:|
| nRF52832 | 110.1 KB | 26.4 KB |
| nRF54L15 | 143.3 KB | 34.1 KB |
| CC2340R5 | 165.6 KB | 33.4 KB |

The CC2340R5 additionally requires a separate 2 KB configuration region. These figures reflect linker-reported memory usage rather than normalized benchmark footprint measurements.

The primary result of this investigation concerns workload portability rather than platform rankings. A single reference Central successfully exercises the same bulk-transfer workload across three different MCU families, achieving approximately 655 kbps of useful payload throughput on each.

These implementations provide a common starting point for subsequent EM•Script comparisons. Formal BlueJoule scoring will require additional measurement and validation.

## 6. Scaling the Workload

Although BlueJoule-OTA specifies a 10,000-byte payload, the underlying Peripheral architecture imposes no fixed transfer size. The Peripheral processes incoming data incrementally, maintaining only a running byte count and checksum.

To explore the scalability of this approach, we increased the payload to 100,000 bytes while retaining the same nRF54L15 Peripheral binary and fixed 15 ms connection interval. Only the Central configuration changed.

| Payload Size | Measurement Window | Average Current | Measured Charge |
|---|---:|---:|---:|
| 10,000 bytes | 423.6 ms | 1.04 mA | 438.57 µC |
| 100,000 bytes | 1,548 ms | 2.47 mA | 3,830 µC |

Increasing the payload size by a factor of ten increased the transaction duration by approximately 3.7 times and the measured charge by approximately 8.7 times.

The fixed overhead associated with connection establishment, service discovery, and transaction completion accounts for a larger proportion of the smaller workload. As the payload grows, sustained data transfer increasingly dominates the transaction.

Examination of the 100,000-byte current capture also reveals brief periods of low current between successive bursts of radio activity. These quiet periods suggest opportunities for energy optimization, although further investigation would help characterize the underlying hardware sleep states.

The streaming architecture accommodates larger transfers without increasing payload storage requirements or modifying the Peripheral binary.

For the initial BlueJoule-OTA benchmark, however, we retain the 10,000-byte payload. This workload exercises sustained packet exchanges while remaining compatible with the existing one-second BlueJoule measurement cycle.

The 100,000-byte experiment provides preliminary scaling evidence rather than a separately validated benchmark configuration.

## 7. Conclusions and Next Steps

This investigation establishes a candidate BlueJoule-OTA workload and validates its implementation under Zephyr across three MCU platforms.

A fixed 15 ms connection interval provides a practical balance between payload throughput, transaction duration, and implementation simplicity. All three platforms transfer 10,000 bytes in approximately 122 ms, with complete connection durations well below one second.

The connection interval experiments yield several interesting observations:

- Shorter connection intervals do not necessarily improve payload throughput.
- Packet packing can vary across platforms using the same Central.
- Reducing transaction duration does not necessarily reduce energy consumption.
- Longer connection intervals offer diminishing throughput improvements.
- A simple streaming receiver accommodates larger payloads without additional payload storage.

The preliminary charge measurements also reveal substantial differences across MCU platforms despite nearly identical payload throughput. However, these measurements serve primarily as engineering reference points rather than official BlueJoule scores.

The next step involves implementing the same workload in EM•Script using `em.link.ble`. This effort will explore larger packet sizes, multiple packet exchanges within a connection event, and efficient streaming data processing.

Unlike earlier BlueJoule-GATT workloads, BlueJoule-OTA devotes a substantial portion of the transaction to sustained radio activity. This raises an interesting architectural question: how much energy and memory can a specialized BLE implementation save when bulk data transfer dominates the workload?

Future investigations may also explore the 2 Mbps PHY and larger payloads, providing additional opportunities to examine the relationships between throughput, energy consumption, and implementation footprint.
