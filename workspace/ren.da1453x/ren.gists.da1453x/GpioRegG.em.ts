import '@$$emscript'
export const $U = $declare('MODULE')

import * as $R from '@ren.distro.da1453x/REGS.em'

export namespace em$meta { }

//>> ---- em$targ ---- <<//

export function em$run() {
    $R.SYS.SET_FREEZE.$h = $R.FRZ_WDOG
    // D5 on the DA1453x Pro motherboard is active high on P0_9.
    const led_mask = 1 << 9
    const output_mode = 0x0300
    $R.GPIO.P0_SET_DATA.$h = led_mask
    $R.GPIO.P09_MODE.$h = output_mode | $R.FUNC_GPIO
    $R.PAD.PAD_LATCH.$h |= $R.PAD_LATCH_EN
}
