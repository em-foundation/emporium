import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as ArmStartupC from '@em.arch.arm/StartupC.em'
import * as BoardC from '@nordic.distro.nrf54/BoardC.em'
import * as CompilerC from '@em.target.compiler/CompilerC.em'
import * as FlprArtifacts from '@nordic.distro.nrf54.riscv/FlprArtifacts.em'
import * as FlprIntrVec from '@nordic.distro.nrf54.riscv/IntrVec.em'
import * as FlprIsrDebug from '@em.arch.riscv/IsrDebug.em'
import * as IsrDebug from '@em.arch.arm/IsrDebug.em'
import * as IsrEmpty from '@em.arch.arm/IsrEmpty.em'
import * as IntrC from '@nordic.distro.nrf54/IntrC.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as LinkerC from '@em.build.elf/LinkerC.em'
import * as REGS from '@nordic.distro.nrf54/REGS.em'
import * as StartupC from '@nordic.distro.nrf54/StartupC.em'
import * as TargC from '@em.lang/TargC.em'

export function em$configure() {
    if ($property('em.build.Cpu', 'CortexM33') === 'FLPR') {
        $using(BoardC)
        $using(CompilerC)
        $using(IntrC)
        $using(FlprIntrVec)
        $using(REGS)
        $using(TargC)
        FlprIntrVec.IsrDefault.$$dlg = FlprIsrDebug
        for (let name of IntrC.NAMES) FlprIntrVec.em$meta.addIntr(name)
        return
    }

    $using(ArmStartupC)
    $using(BoardC)
    $using(CompilerC)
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
    const cpu = $property('em.build.Cpu', 'CortexM33')
    const compiler = $property('em.build.Compiler', 'llvm')
    const mcu = $property('em.build.Mcu', '')

    if (cpu !== 'CortexM33' && cpu !== 'FLPR') {
        throw new Error(`Unknown em.build.Cpu "${cpu}". Use CortexM33 or FLPR.`)
    }
    if (compiler !== 'llvm' && compiler !== 'gcc') {
        throw new Error(`Unknown em.build.Compiler "${compiler}". Use llvm or gcc.`)
    }
    if (cpu === 'FLPR' && compiler !== 'llvm') {
        throw new Error('FLPR builds require the LLVM compiler.')
    }
    if (mcu !== '') {
        if (mcu !== 'NRF54L15' && mcu !== 'NRF54LM20B') {
            throw new Error(`Unknown em.build.Mcu "${mcu}".`)
        }
    }
    if (cpu === 'FLPR') {
        if (!mcu) throw new Error('FLPR requires an nRF54 family board.')
        FlprArtifacts.generate(mcu === 'NRF54LM20B')
        const out = $outfile('nordic.distro.nrf54/startup.cpp')
        out.addText('#include "../nordic.distro.nrf54.riscv/startup.cpp"\n')
        out.close()
        return
    }

    const lm20 = mcu === 'NRF54LM20B'
    let regs = $outfile('nordic.distro.nrf54/REGS.hpp')
    regs.addFile(lm20
        ? '../nordic.nrf54/nordic.distro.nrf54/REGS-LM20.hpp.txt'
        : '../nordic.nrf54/nordic.distro.nrf54/REGS-L15.hpp.txt')
    regs.close()

    let linkerOptions
    if (lm20) {
        linkerOptions = CompilerC.genScript({
            cpu: 'cortex-m33',
            fpu: $property('em.build.FPU', '') === 'true',
            includeDirs: [
                '../em.core/em.arch.arm/inc',
                '../nordic.nrf54/nordic.distro.nrf54/inc'
            ]
        })
        LinkerC.genScript({
            dmem_flash: { orig: 0x20000000, len: $property('em.build.Lm20FlprLauncher', false) ? 0x00066C00 : 0x0007FC00 },
            imem_flash: { orig: 0x00000000, len: $property('em.build.Lm20FlprLauncher', false) ? 0x001E5000 : 0x001FD000 },
            dmem_sram: { orig: 0x20040000, len: 0x0003FC00 },
            imem_sram: { orig: 0x20000060, len: 0x0003FFA0 },
            lmem_sram: { orig: 0x00000000, len: 0x001FD000 },
            cmem_sram: LinkerC.MEM_NULL,
        }, [], linkerOptions)
    } else {
        linkerOptions = CompilerC.genScript({ cpu: 'cortex-m33', fpu: $property('em.build.FPU', '') === 'true' })
        LinkerC.genScript({
            dmem_flash: { orig: 0x2003c000, len: 0x00004000 },
            imem_flash: { orig: 0x00000000, len: 0x00008000 },
            dmem_sram: { orig: 0x2003c000, len: 0x00004000 },
            imem_sram: { orig: 0x20008000, len: 0x00008000 },
            lmem_sram: { orig: 0x00000000, len: 0x00008000 },
            cmem_sram: LinkerC.MEM_NULL,
        }, [], linkerOptions)
    }
    const tools = $property('em.build.ToolsHome', '')
    const ext = (process.platform === 'win32') ? '.exe' : 'Exe'
    let out = $outfile('load.sh', 0o755)
    const exec = $property(
        'em.build.JLinkPath',
        `${tools}/segger-jlink/JLink${ext}`
    )
    if (lm20) {
        out.addText(`"${exec}" -CommandFile ../nordic.nrf54/nordic.distro.nrf54/jlink-cmds-lm20`)
    } else {
        out.addText(`${exec} -CommandFile ../nordic.nrf54/nordic.distro.nrf54/jlink-cmds`)
    }
    out.close()
    if (!lm20) {
        out = $outfile('debug.sh', 0o755)
        out.addText(`${exec} -CommandFile ../nordic.nrf54/nordic.distro.nrf54/jlink-debug-cmds`)
        out.close()
    }
}
