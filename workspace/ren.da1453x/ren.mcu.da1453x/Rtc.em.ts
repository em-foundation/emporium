import '@$$emscript'
export const $U = $declare('MODULE', RtcI)

import * as $R from '@ren.distro.da1453x/REGS.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as RcxClock from '@ren.mcu.da1453x/RcxClock.em'
import * as RtcI from '@em.hal/RtcI.em'
import * as T from '@em.utils/TimeTypes.em'

export namespace em$meta {
    export function em$construct(): void {
        IntrVec.em$meta.useIntr('RTC')
    }
}

//>> ---- em$targ ---- <<//

const EPOCH_YEAR = 2000
const EPOCH_CALENDAR = 0x2000_010f // 2000-01-01, weekday 7 (Saturday).
const CALENDAR_MASK = 0x3fff_ffff // Exclude the change flag and reserved top bit.
const VALID_CLOCK = $R.RTC_VALID_TIME | $R.RTC_VALID_CAL
const VALID_ALARM = $R.RTC_VALID_TIME_ALM | $R.RTC_VALID_CAL_ALM
const ALARM_FIELDS = $R.RTC_ALARM_MNTH_EN | $R.RTC_ALARM_DATE_EN | $R.RTC_ALARM_HOUR_EN |
    $R.RTC_ALARM_MIN_EN | $R.RTC_ALARM_SEC_EN | $R.RTC_ALARM_HOS_EN
const IRQn = e$`RTC_IRQn`

var cur_handler: RtcI.Handler = $null

export function em$startup(): void {
    $R.SYS.PMU_CTRL.$h &= ~$R.TIM_SLEEP
    while (!($R.SYS.SYS_STAT.$h & $R.TIM_IS_UP)) { }
    const stop_clock = $R.RTC_TIME_DISABLE | $R.RTC_CAL_DISABLE
    $R.RTC.RTC_CONTROL.$$ |= stop_clock
    RcxClock.enable()
    const hz = RcxClock.getHz()
    // Divide by Hz / 100, with a fractional denominator of 1000.
    $R.CLK.CLK_RTCDIV.$$ = $R.RTC_DIV_ENABLE | ((hz / 100) << 10) | ((hz % 100) * 10)
    $R.RTC.RTC_HOUR_MODE.$$ &= ~$R.RTC_HMS
    $R.RTC.RTC_TIME.$$ = 0
    $R.RTC.RTC_CALENDAR.$$ = EPOCH_CALENDAR
    while (($R.RTC.RTC_STATUS.$$ & VALID_CLOCK) != VALID_CLOCK) { }
    $R.RTC.RTC_CONTROL.$$ &= ~stop_clock
}

export function disable(): void {
    IntrVec.NVIC_disable(IRQn)
    $R.RTC.RTC_INTERRUPT_DISABLE.$$ = $R.RTC_ALRM_INT_DIS
    $R.RTC.RTC_ALARM_ENABLE.$$ = 0
    const _events = $R.RTC.RTC_EVENT_FLAGS.$$
    IntrVec.NVIC_clear(IRQn)
    cur_handler = $null
}

export function enable(thresh: T.RtcThresh, handler: RtcI.Handler): void {
    disable()
    const hours = (thresh >> 16) & 0x3f
    const minutes = (thresh >> 9) & 0x7f
    const seconds = (thresh >> 2) & 0x7f
    const hundredths = toBcd((thresh & 3) * 25)
    const day = (thresh >> 22) & 0x3f
    const month = toBcd(thresh >> 28)
    $R.RTC.RTC_TIME_ALARM.$$ = (hours << 24) | (minutes << 16) | (seconds << 8) | hundredths
    $R.RTC.RTC_CALENDAR_ALARM.$$ = (day << 8) | (month << 3)
    while (($R.RTC.RTC_STATUS.$$ & VALID_ALARM) != VALID_ALARM) { }
    cur_handler = handler
    $R.RTC.RTC_ALARM_ENABLE.$$ = ALARM_FIELDS
    $R.RTC.RTC_INTERRUPT_ENABLE.$$ = $R.RTC_ALRM_INT_EN
    IntrVec.NVIC_enable(IRQn)
}

export function toThresh(qsecs: T.Secs30p2): T.RtcThresh {
    const secs = qsecs >> 2
    const hours = (secs / T.SECONDS_PER_HOUR) % T.HOURS_PER_DAY
    const minutes = (secs / T.SECONDS_PER_MINUTE) % T.MINUTES_PER_HOUR
    const seconds = secs % T.SECONDS_PER_MINUTE
    // High to low: binary month (4), BCD day/hour/minute/second (6/6/7/7), quarter (2).
    return calendarThresh(secs / T.SECONDS_PER_DAY) | (toBcd(hours) << 16) |
        (toBcd(minutes) << 9) | (toBcd(seconds) << 2) | (qsecs & 3)
}

export function RTC_isr$$(): void {
    const events = $R.RTC.RTC_EVENT_FLAGS.$$
    const handler = cur_handler
    disable()
    if ((events & $R.RTC_EVENT_ALRM) && handler != $null) handler()
}

function calendarThresh(days: u32): u32 {
    let year = EPOCH_YEAR
    while (days >= daysBeforeYear(year + 1) - daysBeforeYear(year)) {
        days -= daysBeforeYear(year + 1) - daysBeforeYear(year)
        year++
    }
    let month = 1
    while (days >= daysInMonth(year, month)) {
        days -= daysInMonth(year, month)
        month++
    }
    return (month << 28) | (toBcd(days + 1) << 22)
}

function toBcd(value: u32): u32 {
    return ((value / 10) << 4) | (value % 10)
}

export function getRawTime(): T.RawTime {
    let calendar: u32
    let time: u32
    // Retry if midnight changed the date while reading the time.
    while (true) {
        calendar = $R.RTC.RTC_CALENDAR.$$ & CALENDAR_MASK
        time = $R.RTC.RTC_TIME.$$
        if (calendar == ($R.RTC.RTC_CALENDAR.$$ & CALENDAR_MASK)) break
    }
    const year = fromBcd(calendar >> 24) * 100 + fromBcd(calendar >> 16)
    const month = fromBcd((calendar >> 3) & 0x1f)
    const day = fromBcd((calendar >> 8) & 0x3f)
    const hours = fromBcd((time >> 24) & 0x3f)
    const minutes = fromBcd((time >> 16) & 0x7f)
    const seconds = fromBcd((time >> 8) & 0x7f)
    const hundredths = fromBcd(time)
    let days = daysBeforeYear(year) - daysBeforeYear(EPOCH_YEAR) + day - 1
    for (let m = 1; m < month; m++) days += daysInMonth(year, m)
    let raw = T.RawTime.$make()
    raw.secs = days * T.SECONDS_PER_DAY + hours * T.SECONDS_PER_HOUR + minutes * T.SECONDS_PER_MINUTE + seconds
    raw.subs = T.UsecsToRawSubs(hundredths * 10_000)
    return raw
}

function fromBcd(value: u32): u32 {
    return ((value >> 4) & 0xf) * 10 + (value & 0xf)
}

function daysBeforeYear(year: u32): u32 {
    const y = year - 1
    return y * 365 + y / 4 - y / 100 + y / 400
}

function daysInMonth(year: u32, month: u32): u32 {
    if (month == 2) {
        if (year % 4 == 0 && (year % 100 != 0 || year % 400 == 0)) return 29
        return 28
    }
    if (month == 4 || month == 6 || month == 9 || month == 11) return 30
    return 31
}
