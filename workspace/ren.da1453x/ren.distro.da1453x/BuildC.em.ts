import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as ArmStartupC from '@em.arch.arm/StartupC.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as IsrEmpty from '@em.arch.arm/IsrEmpty.em'
import * as LinkerC from '@em.build.elf/LinkerC.em'
import * as TargC from '@em.lang/TargC.em'
import * as CompilerC from '@em.target.compiler/CompilerC.em'
import * as REGS from '@ren.distro.da1453x/REGS.em'
import * as StartupC from '@ren.distro.da1453x/StartupC.em'

export function em$configure() {
    $using(ArmStartupC)
    $using(CompilerC)
    $using(IntrVec)
    $using(LinkerC)
    $using(REGS)
    $using(StartupC)
    $using(TargC)
    IntrVec.IsrDefault.$$dlg = IsrEmpty
}

export function em$generate() {
    const linkerOptions = CompilerC.genScript(
        { cpu: 'cortex-m0plus', fpu: false, includeDirs: ['../em.core/em.arch.arm/inc'] },
        '"$OBJCOPY" -O binary "$OUT/main.out" "$OUT/main.out.bin"'
    )

    // The direct-load layout uses the linker's non-copying code path.
    // Place vectors and code in SysRAM1, data and stack in SysRAM2.
    LinkerC.genScript(
        {
            dmem_flash: { orig: 0x07fc4000, len: 0x00003000 },
            imem_flash: { orig: 0x07fc0000, len: 0x00004000 },
            dmem_sram: LinkerC.MEM_NULL,
            imem_sram: LinkerC.MEM_NULL,
            lmem_sram: LinkerC.MEM_NULL,
            cmem_sram: LinkerC.MEM_NULL,
        },
        [],
        linkerOptions
    )

    const tools = $property('em.build.ToolsHome', '').replaceAll('\\', '/')
    const ext = process.platform === 'win32' ? '.exe' : 'Exe'
    const jlink = `${tools}/segger-jlink/JLink${ext}`.replaceAll("'", "'\\''")
    const out = $outfile('load.sh', 0o755)
    out.addText(`#!/bin/sh\nset -eu\nJLINK='${jlink}'\n`)
    out.addFile('../ren.da1453x/ren.distro.da1453x/load-sram.sh')
    out.close()
}
