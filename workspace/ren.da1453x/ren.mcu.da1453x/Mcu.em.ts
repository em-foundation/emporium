import '@$$emscript'
export const $U = $declare('MODULE', McuI)

import * as Debug from '@em.lang/Debug.em'
import * as McuI from '@em.hal/McuI.em'
import * as $R from '@ren.distro.da1453x/REGS.em'

export namespace em$meta { }

//>> ---- em$targ ---- <<//

export function isWarm(): bool_t {
    return false
}

export function startup(): void {
    $R.SYS.SET_FREEZE.$h = $R.FRZ_WDOG

    // Boot ROM hands off on the RC oscillator. Use the crystal for UART timing.
    $R.CLK.CLK_CTRL.$h &= ~$R.XTAL32M_DISABLE
    while (!($R.SYS.SYS_STAT.$h & $R.XTAL32M_SETTLED)) { }
    $R.CLK.CLK_CTRL.$h &= ~$R.SYS_CLK_SEL
    while (!($R.CLK.CLK_CTRL.$h & $R.RUNNING_AT_XTAL32M)) { }

    Debug.startup()
    $['%%a:'](2)
}
