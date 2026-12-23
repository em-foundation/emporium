import '@$$emscript'
export const $T = $declare('TEMPLATE')

import * as $R from '@ren.distro.da1453x/REGS.em'

import * as GpioI from '@em.hal/GpioI.em'

export namespace em$template {
    export const $U = $declare('MODULE', GpioI)
    export const pin_num = $config<i16>(-1)

    export namespace em$meta {
        export function pinId(): i16 {
            return pin_num
        }
    }

    const mask = 1 << pin_num

    export function clear(): void {
        $R.GPIO.P0_RESET_DATA.$h = mask
    }

    export function functionSelect(select: u8): void {
        const mode = $R.GPIO.P00_MODE.$[pin_num].$h
        $R.GPIO.P00_MODE.$[pin_num].$h = (mode & ~$R.PID) | (select & $R.PID)
    }

    export function get(): bool_t {
        return ($R.GPIO.P0_DATA.$h & mask) != 0
    }

    export function isInput(): bool_t {
        return !isOutput()
    }

    export function isOutput(): bool_t {
        return ($R.GPIO.P00_MODE.$[pin_num].$h & $R.PUPD) == $R.DIR_OUTPUT
    }

    export function makeInput(): void {
        $R.GPIO.P00_MODE.$[pin_num].$h = $R.DIR_INPUT | $R.FUNC_GPIO
        $R.PAD.PAD_LATCH.$h |= $R.PAD_LATCH_EN
    }

    export function makeOutput(): void {
        $R.GPIO.P00_MODE.$[pin_num].$h = $R.DIR_OUTPUT | $R.FUNC_GPIO
        $R.PAD.PAD_LATCH.$h |= $R.PAD_LATCH_EN
    }

    export function pinId(): i16 {
        return pin_num
    }

    export function reset(): void {
        makeInput()
    }

    export function set(): void {
        $R.GPIO.P0_SET_DATA.$h = mask
    }

    export function setInternalPulldown(enable: bool_t): void {
        setPull($R.DIR_PULLDOWN, enable)
    }

    export function setInternalPullup(enable: bool_t): void {
        setPull($R.DIR_PULLUP, enable)
    }

    export function toggle(): void {
        if (get()) {
            clear()
        } else {
            set()
        }
    }

    function setPull(pull: u16, enable: bool_t): void {
        const mode = $R.GPIO.P00_MODE.$[pin_num].$h
        const direction = mode & $R.PUPD
        // The pull and output modes share one field.
        if (direction == $R.DIR_OUTPUT || (!enable && direction != pull)) return
        $R.GPIO.P00_MODE.$[pin_num].$h = (mode & ~$R.PUPD) | (enable ? pull : $R.DIR_INPUT)
    }
}

export function $clone() {
    return { $T, ...em$template }
}
