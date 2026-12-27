import '@$$emscript'
export const $U = $declare('MODULE', McuI)

import * as Debug from '@em.lang/Debug.em'
import * as GpioI from '@em.hal/GpioI.em'
import * as McuI from '@em.hal/McuI.em'
import * as $R from '@ren.distro.da1453x/REGS.em'

export const FlashCsPin = $proxy<GpioI.$I>()

export namespace em$meta { }

//>> ---- em$targ ---- <<//

export function isWarm(): bool_t {
    return false
}

export function startup(): void {
    // Boot ROM hands off on the RC oscillator. Use the crystal for UART timing.
    selectCrystalClock()
    // Timer0 uses the RC oscillator in its 32 kHz mode.
    const power_aon = $R.SYS.POWER_AON_CTRL.$h
    $R.SYS.POWER_AON_CTRL.$h = (power_aon & ~$R.RC32K_HIGH_SPEED_FORCE) | $R.RC32K_LOW_SPEED_FORCE
    // Boot ROM has loaded SRAM. Deselect flash before DbgB takes over SCK.
    deselectFlash()
    Debug.startup()
    $['%%a:'](2)
}

export function selectCrystalClock(): void {
    $R.CLK.CLK_CTRL.$h &= ~$R.XTAL32M_DISABLE
    while (!($R.SYS.SYS_STAT.$h & $R.XTAL32M_SETTLED)) { }
    $R.CLK.CLK_CTRL.$h &= ~$R.SYS_CLK_SEL
    while (!($R.CLK.CLK_CTRL.$h & $R.RUNNING_AT_XTAL32M)) { }
}

export function deselectFlash(): void {
    FlashCsPin.set()
    FlashCsPin.makeOutput()
}
