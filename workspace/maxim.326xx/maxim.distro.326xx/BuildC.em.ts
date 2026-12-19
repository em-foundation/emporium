import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as ArmStartupC from '@em.arch.arm/StartupC.em'
import * as BoardC from '@maxim.distro.326xx/BoardC.em'
import * as CompilerC from '@em.target.compiler/CompilerC.em'
import * as IsrDebug from '@em.arch.arm/IsrDebug.em'
import * as IsrEmpty from '@em.arch.arm/IsrEmpty.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as LinkerC from '@em.build.elf/LinkerC.em'
import * as REGS from '@maxim.distro.326xx/REGS.em'
import * as StartupC from '@maxim.distro.326xx/StartupC.em'
import * as TargC from '@em.lang/TargC.em'

import * as Os from 'os'

const NVIC_INTRS = [
    'PF',
    'WDT0',
    'RSV02',
    'RTC',
    'TRNG',
    'TMR0',
    'TMR1',
    'TMR2',
    'TMR3',
    'TMR4',
    'TMR5',
    'RSV11',
    'RSV12',
    'I2C0',
    'UART0',
    'UART1',
    'SPI1',
    'RSV17',
    'RSV18',
    'RSV19',
    'ADC',
    'RSV21',
    'RSV22',
    'FLC0',
    'GPIO0',
    'GPIO1',
    'GPIO2',
    'RSV27',
    'DMA0',
    'DMA1',
    'DMA2',
    'DMA3',
    'RSV32',
    'RSV33',
    'UART2',
    'RSV35',
    'I2C1',
    'RSV37',
    'RSV38',
    'BTLE_TX_DONE',
    'BTLE_RX_RCVD',
    'BTLE_RX_ENG_DET',
    'BTLE_SFD_DET',
    'BTLE_SFD_TO',
    'BTLE_GP_EVENT',
    'BTLE_CFO',
    'BTLE_SIG_DET',
    'BTLE_AGC_EVENT',
    'BTLE_RFFE_SPIM',
    'BTLE_TX_AES',
    'BTLE_RX_AES',
    'BTLE_INV_APB_ADDR',
    'BTLE_IQ_DATA_VALID',
    'WUT',
    'GPIOWAKE',
    'RSV55',
    'SPI0',
    'WDT1',
    'RSV58',
    'PT',
    'RSV60',
    'RSV61',
    'I2C2',
    'RISCV',
    'RSV64',
    'RSV65',
    'RSV66',
    'OWM',
    'RSV68',
    'RSV69',
    'RSV70',
    'RSV71',
    'RSV72',
    'RSV73',
    'RSV74',
    'RSV75',
    'RSV76',
    'RSV77',
    'RSV78',
    'RSV79',
    'RSV80',
    'RSV81',
    'ECC',
    'DVS',
    'SIMO',
    'RSV85',
    'RSV86',
    'RSV87',
    'UART3',
    'RSV89',
    'RSV90',
    'PCIF',
    'RSV92',
    'RSV93',
    'RSV94',
    'RSV95',
    'RSV96',
    'AES',
    'RSV98',
    'I2S',
    'CNN_FIFO',
    'CNN',
    'RSV102',
    'LPCMP',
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
    for (let name of NVIC_INTRS) IntrVec.em$meta.addIntr(name)
}

export function em$generate() {
    const linkerOptions = CompilerC.genScript({ cpu: 'cortex-m4', fpu: false })
    LinkerC.genScript({
        dmem_flash: { orig: 0x20000000, len: 0x00008000 },
        imem_flash: { orig: 0x10000000, len: 0x00008000 },
        dmem_sram: { orig: 0x20008000, len: 0x00008000 },
        imem_sram: { orig: 0x2001C000, len: 0x00004000 },
        lmem_sram: { orig: 0x10000000, len: 0x00008000 },
        cmem_sram: LinkerC.MEM_NULL,
    }, [], linkerOptions)

    genLoadScript()
}

function genLoadScript() {
    const openocddir = $property('em.build.OpenOCD', '').replaceAll('\\', '/')
    if (openocddir) {
        const ext = (process.platform === 'win32')
            ? '.exe'
            : ''
        const exec = `${openocddir}/openocd${ext}`
        const scriptsdir = `${openocddir}/scripts`
        const inter = 'interface/cmsis-dap.cfg'
        const targ = 'target/max32655.cfg'
        const out = $outfile('load.sh', 0o755)
        out.addText(`${exec} -s ${scriptsdir} -f ${inter} -f ${targ} -c "program ./.out/main.out verify reset exit"`)
        out.close()
        const debug = $outfile('debug.sh', 0o755)
        debug.addText(`${exec} -s ${scriptsdir} -f ${inter} -f ${targ}`)
        debug.close()

    } else {
        const out = $outfile('load.sh', 0o755)
        if (process.platform === 'win32') {
            // Probe for the mounted drive only when loading the image.
            out.addText(`#!/bin/sh
set -e
devices=$(wmic logicaldisk where "VolumeName='DAPLINK'" get DeviceID)
drive=$(printf '%s\\n' "$devices" | awk '/^[[:space:]]*[[:alpha:]]:/ { print substr($1, 1, 1); exit }')
if [ -z "$drive" ]; then
    echo "DAPLINK drive not found" >&2
    exit 1
fi
cp -f .out/main.out.hex "/$drive/"
`)
        } else {
            const dst = process.platform === 'linux' ? `/media/${Os.userInfo().username}/DAPLINK/` : 'Volumes/daplink'
            out.addText(`cp -f .out/main.out.hex ${dst}\n`)
        }
        out.close()
    }
}
