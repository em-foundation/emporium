import '@$$emscript'
export const $U = $declare('MODULE')

import * as Common from '@em.mcu/Common.em'
import * as T from '@em.utils/TimeTypes.em'

export function em$run(): void {
    for (const _ of $range(5)) {
        Common.BusyWait.wait(500_000)
        $['%%d+']
        const raw = Common.Uptimer.read()
        $['%%d-']
        const time = T.RawTimeToTimeParts(raw)
        printf`%dT%02d:%02d:%02d.%03d\n`(time.days, time.hours, time.minutes, time.seconds, time.milliseconds)
    }
    halt()
}
