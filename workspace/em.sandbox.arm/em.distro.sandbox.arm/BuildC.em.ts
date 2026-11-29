import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as ArmStartupC from '@em.arch.arm/StartupC.em'
import * as IsrEmpty from '@em.arch.arm/IsrEmpty.em'
import * as CompilerC from '@em.target.compiler/CompilerC.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as LinkerC from '@em.build.segger/LinkerC.em'
import * as REGS from '@em.distro.sandbox.arm/REGS.em'
import * as StartupC from '@em.distro.sandbox.arm/StartupC.em'
import * as TargC from '@em.lang/TargC.em'

const NVIC_INTRS = <Array<string>>[
    // add MCU-specific interrupt names here
]

export function em$configure() {
    $using(ArmStartupC)
    $using(CompilerC)
    $using(IntrVec)
    $using(LinkerC)
    $using(REGS)
    $using(StartupC)
    $using(TargC)
    IntrVec.IsrDefault.$$dlg = IsrEmpty
    for (const name of NVIC_INTRS) IntrVec.em$meta.addIntr(name)
}

export function em$generate() {
    const linkerOptions = CompilerC.genScript({ cpu: 'cortex-m0plus', fpu: false, includeDirs: ['../em.core/em.arch.arm/inc'] })
    LinkerC.genScript(
        {
            dmem_flash: { orig: 0x20000000, len: 0x00004000 },
            imem_flash: { orig: 0x00000000, len: 0x00008000 },
            dmem_sram: LinkerC.MEM_NULL,
            imem_sram: LinkerC.MEM_NULL,
            lmem_sram: LinkerC.MEM_NULL,
            cmem_sram: LinkerC.MEM_NULL,
        },
        [],
        linkerOptions
    )
    const tools = $property('em.build.ToolsHome', '')
    const ext = (process.platform === 'win32') ? '.exe' : 'Exe'
    const out = $outfile('load.sh', 0o755)
    const exec = `${tools}/segger-jlink/JLink${ext}`
    out.addText(`${exec} -CommandFile ../em.sandbox.arm/em.distro.sandbox.arm/jlink-cmds`)
    out.close()
}
