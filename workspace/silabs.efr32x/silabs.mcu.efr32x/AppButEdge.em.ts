import '@$$emscript'
export const $U = $declare('MODULE', EdgeI)

import * as $R from '@silabs.distro.efr32x/REGS.em'

import * as EdgeI from '@em.hal/EdgeI.em'
import * as GpioI from '@em.hal/GpioI.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'

export const Pin = $proxy<GpioI.$I>()

const detect_handler = $config<EdgeI.Handler>()

export namespace em$meta {
    export function em$construct() {
        IntrVec.em$meta.useIntr('GPIO_EVEN')
    }

    export function setDetectHandler(handler: EdgeI.Handler) {
        detect_handler.$$val = handler
    }
}

// The Explorer Kit button is wired to PC07, the fixed input for EM4WU8.
// This wake input can interrupt from EM2, where Port C cannot use standard EXTI.
const button_port = 2
const button_mode_shift = 7 * 4
const wake_mask = $R.GPIO_IEN_EM4WUIEN8

export function clearDetect() {
    $R.GPIO.IF_CLR.$$ = wake_mask
}

export function disableDetect() {
    $R.GPIO.IEN_CLR.$$ = wake_mask
    $R.GPIO.EM4WUEN_CLR.$$ = wake_mask
    clearDetect()
}

export function enableDetect() {
    if (($R.GPIO.IEN.$$ & wake_mask) != 0) return
    $R.GPIO.EM4WUEN_SET.$$ = wake_mask
    clearDetect()
    $R.GPIO.IEN_SET.$$ = wake_mask
    IntrVec.NVIC_enable(e$`GPIO_EVEN_IRQn`)
}

export function getState(): bool_t {
    return Pin.get()
}

export function init(pullup: bool_t) {
    disableDetect()
    Pin.reset()
    // DOUT high selects pull-up in INPUTPULLFILTER and enables filtering in INPUT.
    Pin.set()
    const mode = pullup ? $R.GPIO_P_MODEL_MODE0_INPUTPULLFILTER : $R.GPIO_P_MODEL_MODE0_INPUT
    $R.GPIO.P_SET[button_port].MODEL.$$ = mode << button_mode_shift
}

export function setDetectFalling() {
    $R.GPIO.EM4WUPOL_CLR.$$ = wake_mask
}

export function setDetectRising() {
    $R.GPIO.EM4WUPOL_SET.$$ = wake_mask
}

export function GPIO_EVEN_isr$$() {
    if (($R.GPIO.IF.$$ & $R.GPIO.IEN.$$ & wake_mask) == 0) return
    clearDetect()
    if (detect_handler != $null) detect_handler()
}
