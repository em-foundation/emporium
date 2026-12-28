import '@$$emscript'
export const $U = $declare('MODULE', McuI)

import * as Debug from '@em.lang/Debug.em'
import * as BusyWait from '@em.utils/BusyWait.em'
import * as ExtFlashDisabler from '@ren.mcu.da1453x/ExtFlashDisabler.em'
import * as McuI from '@em.hal/McuI.em'
import * as $R from '@ren.distro.da1453x/REGS.em'

export namespace em$meta { }

//>> ---- em$targ ---- <<//

export const LP_CLK_RCX = 1 << 3

export function selectRcxClock(): void {
    // Use the SDK's DA14531 clamp trim and core retention supply for RCX.
    $R.SYS.POWER_AON_CTRL.$h = ($R.SYS.POWER_AON_CTRL.$h & ~$R.LDO_RET_TRIM) | (0xe << 10)
    $R.SYS.POWER_CTRL.$h |= $R.LDO_CORE_RET_ENABLE
    $R.SYS.GP_DATA.$h = ($R.SYS.GP_DATA.$h & ~$R.FORCE_RCX_VDD) | $R.FORCE_RCX_VREF
    $R.CLK.CLK_RCX.$h = ($R.CLK.CLK_RCX.$h & ~$R.RCX_BIAS) | (0xb << 8) | $R.RCX_ENABLE
    BusyWait.wait(1_000)
    $R.CLK.CLK_CTRL.$h = ($R.CLK.CLK_CTRL.$h & ~$R.LP_CLK_SEL) | LP_CLK_RCX
}

export function isWarm(): bool_t {
    return false
}

export function startup(): void {
    // The linker places the image and stack in SysRAM1 and SysRAM2.
    $R.SYS.RAM_PWR_CTRL.$h = ($R.SYS.RAM_PWR_CTRL.$h & ~$R.RAM3_PWR_CTRL) | (1 << 4)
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

