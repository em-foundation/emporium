# CC27xx crypto correctness tests

`AesCmacP` runs the shared AES-128 known-answer test and the four shared
CMAC vectors (0, 16, 40, and 64 bytes). It binds the lightweight AES peripheral
through the CC27 provider and the shared CMAC engine. It does not use the HSM.

From the Emporium `workspace` directory, using Git Bash:

```sh
npx emscript build -S ti.cc27xx://default -B ti.cc27xx://LP_EM_CC2755P10 -u ti.cc27xx/ti.tests.cc27xx/AesCmacP.em.ts
npx emscript load
```

Read AppOut (DIO1) at 115200 baud, 8N1. Expected output:

```text
AES-128: PASS
CMAC-0: PASS
CMAC-16: PASS
CMAC-40: PASS
CMAC-64: PASS
CMAC: PASS
```

## Verified hardware run

2026-12-20: LLVM / Oz / Flash, LP-EM-CC2755P10, image `175f0c83`.
All six result lines were captured through Saleae, with zero UART framing errors.
Build reported text 2736 bytes, constants 356 bytes, data 0 bytes, BSS 36 bytes.
Local evidence: `.debug/cc27-aes-cmac-20261220-152918/` in the Emporium root
(load log, raw CSV, Logic capture, decoded UART, ELF, HEX, and map).

The AES provider follows CC23 unchanged apart from its register-facade import.
`inc/hw_aes.h` comes from TI SimpleLink Low Power F3 SDK 9.20.00.81,
`source/ti/devices/cc27xxx10/inc/hw_aes.h`; regenerate the facade with:

```sh
npx emscript genregs -d ti.cc27xx/ti.distro.cc27xx
```

The initial run above validates AES and CMAC. Packet CCM validation follows.


## Packet CCM

`PacketCryptoTestP` runs the existing CC23 OpenSSL-reference vectors against
CC27 lightweight hardware AES. Both the provider and test are unchanged apart
from target imports. The BLE format uses a 13-byte nonce, one masked header byte
of AAD, a four-byte MIC, and at most 27 plaintext payload bytes.

```sh
npx emscript build -S ti.cc27xx://default -B ti.cc27xx://LP_EM_CC2755P10 -u ti.cc27xx/ti.tests.cc27xx/PacketCryptoTestP.em.ts
npx emscript load
```

Verified on LP-EM-CC2755P10 on 2026-12-20, LLVM / Oz / Flash, image
`15607925`: all four vector cases passed encryption, decryption, invalid-MIC
rejection, header masking, and empty-PDU handling. Cases cover 16- and 27-byte
payloads, both directions, a nonzero high counter byte, and one-byte control
payloads at counters zero and one. UART capture ended with `CCM: PASS` and had
zero framing errors. Build: text 3648 bytes, constants 384, data 0, BSS 140.

Local evidence: `.debug/cc27-packet-ccm-20261220-153249/` (load log, raw CSV,
Logic capture, decoded UART, results, ELF, HEX, and map).

The CC27 radio now follows CC23 prepared ciphertext/retry storage and deferred
RX authentication. It retains the CC27 RF/FIFO setup and
`TX_CHAIN_DELAY_US = 22`. `BlueJouleGattSecureC` also builds successfully
(image `baf28725`; preserved under the evidence directory's `secure-build/`).
The standalone CCM test remains loaded. A complete secure Central transaction
and on-air encrypted turnaround timing have not yet been tested with this port.
