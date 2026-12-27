import '@$$emscript'
export const $U = $declare('MODULE', ConsoleUartI)

import * as ConsoleUartI from '@em.hal/ConsoleUartI.em'
import * as GpioI from '@em.hal/GpioI.em'
import * as $R from '@ren.distro.da1453x/REGS.em'
import * as Idle from '@ren.mcu.da1453x/Idle.em'

export const TxPin = $proxy<GpioI.$I>()

export namespace em$meta {
    export function em$configure(): void {
        Idle.em$meta.addSleepEnter($cb(sleepEnter))
        Idle.em$meta.addSleepLeave($cb(sleepLeave))
    }
}

//>> ---- em$targ ---- <<//

export function em$startup(): void {
    sleepLeave()
}

function sleepEnter(): void {
    flush()
    $R.CLK.CLK_PER.$h &= ~$R.UART2_ENABLE
    TxPin.reset()
}

function sleepLeave(): void {
    $R.CLK.CLK_PER.$h |= $R.UART2_ENABLE
    // 115200 baud at 16 MHz, with 8 data bits, no parity, and one stop bit.
    const data_8_bits = 3
    $R.UART2.UART2_LCR.$h = $R.UART_DLAB | data_8_bits
    $R.UART2.UART2_DLF.$h = 11
    $R.UART2.UART2_RBR_THR_DLL.$h = 8
    $R.UART2.UART2_IER_DLH.$h = 0
    $R.UART2.UART2_LCR.$h = data_8_bits
    $R.UART2.UART2_IER_DLH.$h = 0
    TxPin.set()
    TxPin.makeOutput()
    TxPin.functionSelect($R.FUNC_UART2_TX)
}

export function put(data: u8): void {
    while (!($R.UART2.UART2_LSR.$h & $R.UART_THRE)) { }
    $R.UART2.UART2_RBR_THR_DLL.$h = data
}

export function flush(): void {
    while (!($R.UART2.UART2_LSR.$h & $R.UART_TEMT)) { }
}
