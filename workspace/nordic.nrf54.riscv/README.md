# nRF54 RISC-V toolchain setup

The RISC-V core runs from SRAM. The default setup selects `sram-llvm`.

| Setup | Local toolchain directory |
| --- | --- |
| `sram-llvm` | `tools/llvm` with Clang, LLD, LLVM utilities, and an `ilp32e` compiler-rt archive |
| `sram-gcc` | `tools/gcc-riscv` with GCC, GNU Binutils, and an `ilp32e` libgcc |

Provision SRecord and J-Link through the usual Emporium setup. Select the RISC-V board and build as usual. The build merges the SRAM payload with the Cortex-M33 launcher. To program the merged image, run `./load.sh` from `workspace/.emscript`.
