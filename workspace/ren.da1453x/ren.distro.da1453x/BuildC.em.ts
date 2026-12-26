import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as ArmStartupC from '@em.arch.arm/StartupC.em'
import * as BoardC from '@ren.distro.da1453x/BoardC.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as IsrDebug from '@em.arch.arm/IsrDebug.em'
import * as IsrEmpty from '@em.arch.arm/IsrEmpty.em'
import * as LinkerC from '@em.build.elf/LinkerC.em'
import * as TargC from '@em.lang/TargC.em'
import * as CompilerC from '@em.target.compiler/CompilerC.em'
import * as REGS from '@ren.distro.da1453x/REGS.em'
import * as StartupC from '@ren.distro.da1453x/StartupC.em'

// DA14531 IRQ numbers 0–23, in vendor IRQn order.
const NVIC_INTRS = [
    'BLE_WAKEUP_LP',
    'BLE_GEN',
    'UART',
    'UART2',
    'I2C',
    'SPI',
    'ADC',
    'KEYBRD',
    'BLE_RF_DIAG',
    'RF_CAL',
    'GPIO0',
    'GPIO1',
    'GPIO2',
    'GPIO3',
    'GPIO4',
    'SWTIM',
    'WKUP_QUADEC',
    'SWTIM1',
    'RTC',
    'DMA',
    'XTAL32M_RDY',
    'RESERVED21',
    'RESERVED22',
    'RESERVED23',
]

export function em$configure() {
    $using(ArmStartupC)
    $using(BoardC)
    $using(CompilerC)
    $using(IntrVec)
    $using(LinkerC)
    $using(REGS)
    $using(StartupC)
    $using(TargC)
    IntrVec.IsrDefault.$$dlg = $isbare() ? IsrEmpty : IsrDebug
    for (const name of NVIC_INTRS) IntrVec.em$meta.addIntr(name)
}

export function em$generate() {
    const linkerOptions = CompilerC.genScript(
        { cpu: 'cortex-m0plus', fpu: false, includeDirs: ['../em.core/em.arch.arm/inc'] },
        '"$OBJCOPY" -O binary "$OUT/main.out" "$OUT/main.out.bin"'
    )
    // BootROM loads the image into SysRAM1 before entering startup.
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
    const tools = $property('em.build.ToolsHome', '').replaceAll('\\', '/').replaceAll("'", "'\\''")
    const suffix = process.platform === 'win32' ? '.exe' : ''
    const out = $outfile('load.sh', 0o755)
    out.addText(`#!/bin/sh\nset -eu\nJLINK='${tools}/segger-jlink/JLink${suffix || 'Exe'}'\n`)
    out.addText(`SREC_CAT='${tools}/srecord/bin/srec_cat${suffix}'\n`)
    out.addFile('../ren.da1453x/ren.distro.da1453x/load-da14531.sh')
    out.close()
}
