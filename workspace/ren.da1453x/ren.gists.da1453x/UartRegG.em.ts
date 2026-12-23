import '@$$emscript'
export const $U = $declare('MODULE')

import * as $R from '@ren.distro.da1453x/REGS.em'

export namespace em$meta { }

//>> ---- em$targ ---- <<//

export function em$run() {
    $R.SYS.SET_FREEZE.$h = $R.FRZ_WDOG

    // Boot ROM hands off on the RC oscillator. Use the crystal for UART timing.
    $R.CLK.CLK_CTRL.$h &= ~$R.XTAL32M_DISABLE
    while (!($R.SYS.SYS_STAT.$h & $R.XTAL32M_SETTLED)) { }
    $R.CLK.CLK_CTRL.$h &= ~$R.SYS_CLK_SEL
    while (!($R.CLK.CLK_CTRL.$h & $R.RUNNING_AT_XTAL32M)) { }

    $R.CLK.CLK_PER.$h |= $R.UART2_ENABLE

    // 115200 baud from the 16 MHz UART clock, with 8 data bits, no parity, and one stop bit.
    const data_8_bits = 3
    $R.UART2.UART2_LCR.$h = $R.UART_DLAB | data_8_bits
    $R.UART2.UART2_DLF.$h = 11
    $R.UART2.UART2_RBR_THR_DLL.$h = 8
    $R.UART2.UART2_IER_DLH.$h = 0
    $R.UART2.UART2_LCR.$h = data_8_bits
    $R.UART2.UART2_IER_DLH.$h = 0

    // P0_5 drives the Pro board's single-wire USB serial connection.
    const output_mode = 0x0300
    $R.GPIO.P05_MODE.$h = output_mode | $R.FUNC_UART2_TX
    $R.PAD.PAD_LATCH.$h |= $R.PAD_LATCH_EN

    put(c$`O`)
    put(c$`K`)
    put(13) // CR
    put(10) // LF
    while (!($R.UART2.UART2_LSR.$h & $R.UART_TEMT)) { }
}

function put(data: u8): void {
    while (!($R.UART2.UART2_LSR.$h & $R.UART_THRE)) { }
    $R.UART2.UART2_RBR_THR_DLL.$h = data
}
