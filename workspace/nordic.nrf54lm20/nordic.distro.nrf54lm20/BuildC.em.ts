import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as ArmStartupC from '@em.arch.arm/StartupC.em'
import * as BoardC from '@nordic.distro.nrf54lm20/BoardC.em'
import * as CompilerC from '@em.target.compiler/CompilerC.em'
import * as IsrDebug from '@em.arch.arm/IsrDebug.em'
import * as IsrEmpty from '@em.arch.arm/IsrEmpty.em'
import * as LinkerC from '@em.build.elf/LinkerC.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as IntrC from '@nordic.distro.nrf54lm20/IntrC.em'
import * as REGS from '@nordic.distro.nrf54lm20/REGS.em'
import * as StartupC from '@nordic.distro.nrf54lm20/StartupC.em'
import * as TargC from '@em.lang/TargC.em'

export function em$configure() {
    $using(CompilerC)
    $using(ArmStartupC)
    $using(BoardC)
    $using(IntrC)
    $using(IntrVec)
    $using(LinkerC)
    $using(REGS)
    $using(StartupC)
    $using(TargC)
    IntrVec.IsrDefault.$$dlg = $isbare() ? IsrEmpty : IsrDebug
    for (let name of IntrC.NAMES) IntrVec.em$meta.addIntr(name)
}

export function em$generate() {
    const linkerOptions = CompilerC.genScript({
        cpu: 'cortex-m33',
        fpu: $property('em.build.FPU', '') === 'true',
        includeDirs: [
            '../em.core/em.arch.arm/inc',
            '../nordic.nrf54lm20/nordic.distro.nrf54lm20/inc'
        ]
    })
    LinkerC.genScript({
        dmem_flash: { orig: 0x20000000, len: 0x0007FC00 },
        imem_flash: { orig: 0x00000000, len: 0x001FD000 },
        dmem_sram: { orig: 0x20000000, len: 0x0007FC00 },
        imem_sram: { orig: 0x00000000, len: 0x00000000 },
        lmem_sram: { orig: 0x00000000, len: 0x001FD000 },
        cmem_sram: LinkerC.MEM_NULL,
    }, [], linkerOptions)

    const tools = $property('em.build.ToolsHome', '')
    const ext = (process.platform === 'win32') ? '.exe' : 'Exe'
    const out = $outfile('load.sh', 0o755)
    const exec = $property(
        'em.build.JLinkPath',
        `${tools}/segger-jlink/JLink${ext}`
    )
    out.addText(`"${exec}" -CommandFile ../nordic.nrf54lm20/nordic.distro.nrf54lm20/jlink-cmds`)
    out.close()
}
