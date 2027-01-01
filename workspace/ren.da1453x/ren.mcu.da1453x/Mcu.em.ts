import '@$$emscript'
export const $U = $declare('MODULE', McuI)

import * as Debug from '@em.lang/Debug.em'
import * as ExtFlashDisabler from '@ren.mcu.da1453x/ExtFlashDisabler.em'
import * as McuI from '@em.hal/McuI.em'
import * as $R from '@ren.distro.da1453x/REGS.em'

const retainSysRam3 = $config<bool_t>(false)

export namespace em$meta {
    export function em$construct() {
        retainSysRam3.$$val = ($property('em.hal/McuI.sramRetainMask', 3) & 0x4) !== 0
    }
}

//>> ---- em$targ ---- <<//

export function isWarm(): bool_t {
    return false
}

export function startup(): void {
    // The linker places the image and stack in SysRAM1 and SysRAM2.
    $R.SYS.RAM_PWR_CTRL.$h = ($R.SYS.RAM_PWR_CTRL.$h & ~$R.RAM3_PWR_CTRL) | (retainSysRam3 ? 0 : 1 << 4)
    // Boot ROM hands off on the RC oscillator. Use the crystal for UART timing.
    selectCrystalClock()
    // Set the RC32K oscillator to 32 kHz. Timer0 follows the selected low-power clock.
    const power_aon = $R.SYS.POWER_AON_CTRL.$h
    $R.SYS.POWER_AON_CTRL.$h = (power_aon & ~$R.RC32K_HIGH_SPEED_FORCE) | $R.RC32K_LOW_SPEED_FORCE
    // Boot ROM has loaded SRAM. Power down flash before DbgB takes over SCK.
    ExtFlashDisabler.powerDown()
    Debug.startup()
    $['%%a:'](2)
}

export function selectCrystalClock(): void {
    $R.CLK.CLK_CTRL.$h &= ~$R.XTAL32M_DISABLE
    while (!($R.SYS.SYS_STAT.$h & $R.XTAL32M_SETTLED)) { }
    $R.CLK.CLK_CTRL.$h &= ~$R.SYS_CLK_SEL
    while (!($R.CLK.CLK_CTRL.$h & $R.RUNNING_AT_XTAL32M)) { }
}

