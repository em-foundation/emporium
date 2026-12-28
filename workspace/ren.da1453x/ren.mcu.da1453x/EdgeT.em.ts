import '@$$emscript'
export const $T = $declare('TEMPLATE')

import * as $R from '@ren.distro.da1453x/REGS.em'
import * as EdgeI from '@em.hal/EdgeI.em'
import * as GpioI from '@em.hal/GpioI.em'
import * as Aux from '@ren.mcu.da1453x/EdgeAux.em'
import * as Idle from '@ren.mcu.da1453x/Idle.em'

export namespace em$template {
    export const $U = $declare('MODULE', EdgeI)
    export const Pin = $proxy<GpioI.$I>()
    export const pin_num = $config<i16>()
    export const channel = $config<u8>()

    export namespace em$meta {
        export function setDetectHandler(handler: EdgeI.Handler) {
            Aux.em$meta.setHandler(channel.$$val, handler)
            Idle.em$meta.addSleepLeave($cb(restorePin))
        }
    }

    const mask = 1 << pin_num
    const irq_enable = channel == 0 ? $R.WKUP_ENABLE_IRQ : $R.WKUP2_ENABLE_IRQ
    const irq_status = channel == 0 ? $R.WKUP_IRQ_STATUS : $R.WKUP2_IRQ_STATUS
    const counter_reset = channel == 0 ? $R.WKUP_CNTR_RST : $R.WKUP2_CNTR_RST
    var pullup_enabled: bool_t

    export function clearDetect(): void {
        $R.WKUP.WKUP_IRQ_STATUS.$h = irq_status | counter_reset
    }

    export function disableDetect(): void {
        if (channel == 0) $R.WKUP.WKUP_SELECT_GPIO.$h = 0
        else $R.WKUP.WKUP2_SELECT_GPIO.$h = 0
    }

    export function enableDetect(): void {
        Aux.prepareIrq()
        $R.WKUP.WKUP_IRQ_STATUS.$h = counter_reset
        $R.WKUP.WKUP_CTRL.$h |= irq_enable
        if (channel == 0) $R.WKUP.WKUP_SELECT_GPIO.$h = mask
        else $R.WKUP.WKUP2_SELECT_GPIO.$h = mask
        Aux.enableIrq()
    }

    export function getState(): bool_t {
        return Pin.get()
    }

    export function init(pullup: bool_t): void {
        $R.CLK.CLK_PER.$h |= $R.WAKEUPCT_ENABLE
        pullup_enabled = pullup
        restorePin()
    }

    function restorePin(): void {
        Pin.makeInput()
        Pin.setInternalPullup(pullup_enabled)
    }

    export function setDetectFalling(): void {
        if (channel == 0) $R.WKUP.WKUP_POL_GPIO.$h = mask
        else $R.WKUP.WKUP2_POL_GPIO.$h = mask
    }

    export function setDetectRising(): void {
        if (channel == 0) $R.WKUP.WKUP_POL_GPIO.$h = 0
        else $R.WKUP.WKUP2_POL_GPIO.$h = 0
    }
}

export function $clone() {
    return { $T, ...em$template }
}
