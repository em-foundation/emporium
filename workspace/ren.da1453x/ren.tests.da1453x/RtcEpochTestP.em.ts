import '@$$emscript'
export const $U = $declare('MODULE')

import * as Common from '@em.mcu/Common.em'
import * as Rtc from '@ren.mcu.da1453x/Rtc.em'
import * as T from '@em.utils/TimeTypes.em'

export namespace em$meta { }

//>> ---- em$targ ---- <<//

export function em$run(): void {
    const first = sample()
    let previous = first
    for (const _ of $range(12)) {
        Common.BusyWait.wait(100_000)
        const now = sample()
        if (now.secs < previous.secs || (now.secs == previous.secs && now.subs <= previous.subs)) fail()
        previous = now
    }
    if (previous.secs == first.secs) fail()
    printf`RTC epoch test passed\n`()
    halt()
}

function sample(): T.RawTime {
    $['%%d+']
    const now = Rtc.getRawTime()
    $['%%d-']
    // Round the binary fraction back to the nearest RTC hundredth for display.
    const hundredths = (T.RawSubsToUsecs(now.subs) + 5_000) / 10_000
    printf`RTC +%d.%02d s\n`(now.secs, hundredths)
    return now
}
