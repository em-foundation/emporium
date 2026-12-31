import '@$$emscript'
export const $U = $declare('MODULE', IdleI)

import * as IdleI from '@em.hal/IdleI.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as Debug from '@em.lang/Debug.em'
import * as ExtFlashDisabler from '@ren.mcu.da1453x/ExtFlashDisabler.em'
import * as Mcu from '@ren.mcu.da1453x/Mcu.em'
import * as RcxClock from '@ren.mcu.da1453x/RcxClock.em'
import * as $R from '@ren.distro.da1453x/REGS.em'

const sleep_enter_tab = $table<IdleI.SleepCB>()
const sleep_leave_tab = $table<IdleI.SleepCB>()

const min_level = $config<IdleI.SleepLevel>(0)

export namespace em$meta {
    export function em$construct() {
        min_level.$$val = $property('em.hal/IdleI.minLevel', 0)
    }

    export function addSleepEnter(cb: IdleI.SleepCB): void {
        sleep_enter_tab.$$add(cb)
    }

    export function addSleepLeave(cb: IdleI.SleepCB): void {
        sleep_leave_tab.$$add(cb)
    }
}

//>> ---- em$targ ---- <<//

var cur_level: IdleI.SleepLevel = min_level

export function em$startup(): void {
    $R.SYS.SET_FREEZE.$h = $R.FRZ_WDOG
    $['%%b+']
}

export function exec(): void {
    if (cur_level > 0) {
        doPause()
    } else {
        doSleep()
    }
}

export function getLevel(): IdleI.SleepLevel {
    return cur_level
}

export function setLevel(level: IdleI.SleepLevel): void {
    cur_level = min_level > 0 && min_level > level ? min_level : level
}

export function wakeup(): void { }

function doPause(): void {
    $['%%b:'](1)
    $['%%b-']
    IntrVec.PRIMASK_set(1)
    e$`SCB->SCR &= ~SCB_SCR_SLEEPDEEP_Msk`
    e$`asm volatile ("wfi")`
    $['%%b+']
    IntrVec.PRIMASK_set(0)
}

function doSleep(): void {
    for (let cb of sleep_enter_tab) cb()
    $['%%b:'](2)
    $['%%b-']
    Debug.reset()
    IntrVec.PRIMASK_set(1)
    $R.PAD.PAD_LATCH.$h &= ~$R.PAD_LATCH_EN
    const buck_mode = !($R.SYS.ANA_STATUS.$h & $R.BOOST_SELECTED)
    const power_ctrl = $R.SYS.POWER_CTRL.$h
    // Match the SDK's buck-mode LDO_LOW setting during Extended Sleep.
    if (buck_mode) $R.SYS.POWER_CTRL.$h = (power_ctrl & ~$R.LDO_LOW_CTRL_REG) | (2 << 5)
    $R.CLK.CLK_RC32M.$h &= ~$R.RC32M_DISABLE
    $R.CLK.CLK_CTRL.$h = ($R.CLK.CLK_CTRL.$h & ~$R.SYS_CLK_SEL) | 1
    while (!($R.CLK.CLK_CTRL.$h & $R.RUNNING_AT_RC32M)) { }
    const using_rcx = RcxClock.isSelected()
    if (using_rcx) $R.SYS.GP_DATA.$h = ($R.SYS.GP_DATA.$h & ~$R.FORCE_RCX_VREF) | $R.FORCE_RCX_VDD
    e$`SCB->SCR |= SCB_SCR_SLEEPDEEP_Msk`
    e$`__DSB()`
    e$`__WFI()`
    $R.SYS.SET_FREEZE.$h = $R.FRZ_WDOG
    if (using_rcx) $R.SYS.GP_DATA.$h = ($R.SYS.GP_DATA.$h & ~$R.FORCE_RCX_VDD) | $R.FORCE_RCX_VREF
    if (buck_mode) $R.SYS.POWER_CTRL.$h = ($R.SYS.POWER_CTRL.$h & ~$R.LDO_LOW_CTRL_REG) | (power_ctrl & $R.LDO_LOW_CTRL_REG)
    e$`SCB->SCR &= ~SCB_SCR_SLEEPDEEP_Msk`
    Mcu.selectCrystalClock()
    ExtFlashDisabler.deselect()
    Debug.startup()
    $['%%b+']
    for (let cb of sleep_leave_tab) cb()
    IntrVec.PRIMASK_set(0)
}
