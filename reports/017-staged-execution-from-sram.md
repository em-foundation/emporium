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
