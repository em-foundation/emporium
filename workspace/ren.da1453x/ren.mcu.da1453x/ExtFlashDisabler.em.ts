import '@$$emscript'
export const $U = $declare('MODULE')

import * as BusyWait from '@em.utils/BusyWait.em'
import * as GpioI from '@em.hal/GpioI.em'
import * as $R from '@ren.distro.da1453x/REGS.em'

export const ChipSelect = $proxy<GpioI.$I>()
export const CLK = $proxy<GpioI.$I>()
export const PICO = $proxy<GpioI.$I>()

const POWER_DOWN = <u8>0xb9

//>> ---- em$targ ---- <<//

export function deselect(): void {
    ChipSelect.set()
    ChipSelect.makeOutput()
}

export function powerDown(): void {
    deselect()
    // P0_0 shares MOSI with hardware reset.
    const reset_ctrl = $R.SYS.HWR_CTRL.$h
    const pico_mode = $R.GPIO.P00_MODE.$[PICO.pinId()].$h
    $R.SYS.HWR_CTRL.$h = reset_ctrl | $R.DISABLE_HWR
    CLK.clear()
    CLK.makeOutput()
    PICO.clear()
    PICO.makeOutput()
    BusyWait.wait(1)
    ChipSelect.clear()
    for (let i of $range(8)) {
        if ((POWER_DOWN >> (7 - i)) & 1) PICO.set()
        else PICO.clear()
        BusyWait.wait(1)
        CLK.set()
        BusyWait.wait(1)
        CLK.clear()
    }
    BusyWait.wait(1)
    ChipSelect.set()
    BusyWait.wait(50)
    CLK.reset()
    PICO.clear()
    $R.GPIO.P00_MODE.$[PICO.pinId()].$h = pico_mode
    // Let P0_0 settle low as an input before re-enabling active-high reset.
    BusyWait.wait(30_000)
    $R.SYS.HWR_CTRL.$h = reset_ctrl
}
