import '@$$emscript'
export const $U = $declare('MODULE', IdleI)

import * as IdleI from '@em.hal/IdleI.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'

export namespace em$meta {
    export function addSleepEnter(cb: IdleI.SleepCB): void { }
    export function addSleepLeave(cb: IdleI.SleepCB): void { }
}

//>> ---- em$targ ---- <<//

var cur_level: IdleI.SleepLevel = 0

export function em$startup(): void {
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
    waitForInterrupt()
}

function doSleep(): void {
    $['%%b:'](2)
    waitForInterrupt()
}

function waitForInterrupt(): void {
    $['%%b-']
    IntrVec.PRIMASK_set(1)
    e$`SCB->SCR &= ~SCB_SCR_SLEEPDEEP_Msk`
    e$`asm volatile ("wfi")`
    $['%%b+']
    IntrVec.PRIMASK_set(0)
}
