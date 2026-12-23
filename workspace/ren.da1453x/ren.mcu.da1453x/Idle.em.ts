import '@$$emscript'
export const $U = $declare('MODULE', IdleI)

import * as IdleI from '@em.hal/IdleI.em'

export namespace em$meta {
    export function addSleepEnter(cb: IdleI.SleepCB): void { }
    export function addSleepLeave(cb: IdleI.SleepCB): void { }
}

//>> ---- em$targ ---- <<//

export function em$startup(): void {
    $['%%b+']
}

export function exec(): void {
    // Ex04 always reposts its fiber. Replace this trap when adding real idle.
    fail()
}

export function getLevel(): IdleI.SleepLevel { return 0 }

export function setLevel(level: IdleI.SleepLevel): void { }

export function wakeup(): void { }
