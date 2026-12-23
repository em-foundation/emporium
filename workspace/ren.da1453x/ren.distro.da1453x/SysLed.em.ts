import '@$$emscript'
export const $U = $declare('MODULE', LedI)

import * as LedI from '@em.hal/LedI.em'
import * as Common from '@em.mcu/Common.em'
import * as $R from '@ren.distro.da1453x/REGS.em'

export const active_low = $config<bool_t>()
export const pin_num = $config<i16>()

export namespace em$meta { }

//>> ---- em$targ ---- <<//

export function em$startup(): void {
    off()
    $R.GPIO.P00_MODE.$[pin_num].$h = $R.DIR_OUTPUT | $R.FUNC_GPIO
    $R.PAD.PAD_LATCH.$h |= $R.PAD_LATCH_EN
}

export function off(): void {
    drive(active_low)
}

export function on(): void {
    drive(!active_low)
}

export function toggle(): void {
    drive(!($R.GPIO.P0_DATA.$h & (1 << pin_num)))
}

export function wink(msecs: u32): void {
    on()
    Common.BusyWait.wait(msecs * 1000)
    off()
}

function drive(high: bool_t): void {
    const mask = 1 << pin_num
    if (high) {
        $R.GPIO.P0_SET_DATA.$h = mask
    } else {
        $R.GPIO.P0_RESET_DATA.$h = mask
    }
}
