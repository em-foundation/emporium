import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as ArmStartupC from '@em.arch.arm/StartupC.em'
import * as BoardC from '@rpi.distro.2040/BoardC.em'
import * as CompilerC from '@em.target.compiler/CompilerC.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as IsrDefault from '@em.arch.arm/IsrEmpty.em'
import * as LinkerC from '@em.build.segger/LinkerC.em'
import * as REGS from '@rpi.distro.2040/REGS.em'
import * as StartupC from '@rpi.distro.2040/StartupC.em'
import * as TargC from '@em.lang/TargC.em'


const NVIC_INTRS = <Array<string>>[
    'TIMER_IRQ_0',
    'TIMER_IRQ_1',
    'TIMER_IRQ_2',
    'TIMER_IRQ_3',
    'PWM_IRQ_WRAP',
    'USBCTRL_IRQ',
    'XIP_IRQ',
    'PIO0_IRQ_0',
    'PIO0_IRQ_1',
    'PIO1_IRQ_0',
    'PIO1_IRQ_1',
    'DMA_IRQ_0',
    'DMA_IRQ_1',
    'IO_IRQ_BANK0',
    'IO_IRQ_QSPI',
    'SIO_IRQ_PROC0',
    'SIO_IRQ_PROC1',
    'CLOCKS_IRQ',
    'SPI0_IRQ',
    'SPI1_IRQ',
    'UART0_IRQ',
    'UART1_IRQ',
    'ADC_IRQ_FIFO',
    'I2C0_IRQ',
    'I2C1_IRQ',
    'RTC_IRQ',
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
    IntrVec.IsrDefault.$$dlg = IsrDefault
    for (const name of NVIC_INTRS) IntrVec.em$meta.addIntr(name)
}

export function em$generate() {
    const boot_sz = 0x100
    const linkerOptions = CompilerC.genScript({ cpu: 'cortex-m0plus', fpu: false, includeDirs: ['../em.core/em.arch.arm/inc'] })
    LinkerC.genScript(
        {
            dmem_flash: { orig: 0x2000_0000, len: 0x0000_8000 },
            imem_flash: { orig: 0x1000_0000 + boot_sz, len: 0x0008_0000 - boot_sz },
            dmem_sram: { orig: 0, len: 0 },
            imem_sram: { orig: 0, len: 0 },
            lmem_sram: { orig: 0, len: 0 },
            cmem_sram: LinkerC.MEM_NULL,
        },
        [
            { name: 'BOOT2', sect: '.boot2', desc: { orig: 0x1000_0000, len: boot_sz } }
        ],
        linkerOptions
    )
    const out = $outfile('load.sh', 0o755)
    out.addText(`echo '*** use the Wokwi simulator to load this program ***'`)
    out.close()
}
