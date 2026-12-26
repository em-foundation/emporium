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
    $['%%b-']
    IntrVec.PRIMASK_set(1)
    e$`asm volatile ("wfi")`
    $['%%b+']
    IntrVec.PRIMASK_set(0)
}

function doSleep(): void {
    // Deep sleep is deferred until the RTC and wake path are in place.
    fail()
}
