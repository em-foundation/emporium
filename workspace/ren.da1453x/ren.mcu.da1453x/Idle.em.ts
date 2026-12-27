import '@$$emscript'
export const $U = $declare('MODULE', IdleI)

import * as IdleI from '@em.hal/IdleI.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as Debug from '@em.lang/Debug.em'
import * as Mcu from '@ren.mcu.da1453x/Mcu.em'
import * as $R from '@ren.distro.da1453x/REGS.em'

const sleep_enter_tab = $table<IdleI.SleepCB>()
const sleep_leave_tab = $table<IdleI.SleepCB>()

export namespace em$meta {
    export function addSleepEnter(cb: IdleI.SleepCB): void {
        sleep_enter_tab.$$add(cb)
    }

    export function addSleepLeave(cb: IdleI.SleepCB): void {
        sleep_leave_tab.$$add(cb)
    }
}

//>> ---- em$targ ---- <<//

var cur_level: IdleI.SleepLevel = 0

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
    cur_level = level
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
    e$`SCB->SCR |= SCB_SCR_SLEEPDEEP_Msk`
    e$`__DSB()`
    e$`__WFI()`
    $R.SYS.SET_FREEZE.$h = $R.FRZ_WDOG
    e$`SCB->SCR &= ~SCB_SCR_SLEEPDEEP_Msk`
    Mcu.selectCrystalClock()
    Mcu.deselectFlash()
    Debug.startup()
    $['%%b+']
    for (let cb of sleep_leave_tab) cb()
    IntrVec.PRIMASK_set(0)
}
