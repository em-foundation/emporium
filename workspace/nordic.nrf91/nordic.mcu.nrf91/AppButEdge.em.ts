import '@$$emscript'
export const $U = $declare('MODULE', EdgeI)

import * as $R from '@nordic.distro.nrf91/REGS.em'

import * as EdgeI from '@em.hal/EdgeI.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'

export const pin_num = $config<i16>()

const detect_handler = $config<EdgeI.Handler>()

export namespace em$meta {
    export function em$construct() {
        IntrVec.em$meta.useIntr('GPIOTE1')
    }

    export function setDetectHandler(handler: EdgeI.Handler) {
        detect_handler.$$val = handler
    }
}

const pin_mask = <u32>1 << pin_num

var enabled = false
var sense_high = false
var detect_rising = false

function clearPortEvent() {
    e$`NRF_GPIOTE1_NS->EVENTS_PORT = 0`
    e$`(void)NRF_GPIOTE1_NS->EVENTS_PORT`
}

function armSense(high: bool_t) {
    sense_high = high
    const sense = high ? $R.GPIO_PIN_CNF_SENSE_High : $R.GPIO_PIN_CNF_SENSE_Low
    $R.P0.PIN_CNF[pin_num].$$ = ($R.P0.PIN_CNF[pin_num].$$ & ~$R.GPIO_PIN_CNF_SENSE_Msk) |
        (sense << $R.GPIO_PIN_CNF_SENSE_Pos)
}

export function clearDetect() {
    $R.P0.LATCH.$$ = pin_mask
    clearPortEvent()
}

export function disableDetect() {
    e$`NRF_GPIOTE1_NS->INTENCLR = GPIOTE_INTENCLR_PORT_Msk`
    $R.P0.PIN_CNF[pin_num].$$ &= ~$R.GPIO_PIN_CNF_SENSE_Msk
    clearDetect()
    IntrVec.NVIC_clear(e$`GPIOTE1_IRQn`)
    enabled = false
}

export function enableDetect() {
    if (enabled) return
    clearDetect()
    // Detect the next transition even if the button is already held.
    armSense(!getState())
    enabled = true
    e$`NRF_GPIOTE1_NS->INTENSET = GPIOTE_INTENSET_PORT_Msk`
    IntrVec.NVIC_enable(e$`GPIOTE1_IRQn`)
}

export function getState(): bool_t {
    return ($R.P0.IN.$$ & pin_mask) != 0
}

export function init(pullup: bool_t) {
    disableDetect()
    $R.P0.DIRCLR.$$ = pin_mask
    const pull = pullup ? $R.GPIO_PIN_CNF_PULL_Pullup : $R.GPIO_PIN_CNF_PULL_Disabled
    $R.P0.PIN_CNF[pin_num].$$ = ($R.P0.PIN_CNF[pin_num].$$ &
        ~($R.GPIO_PIN_CNF_INPUT_Msk | $R.GPIO_PIN_CNF_PULL_Msk)) | (pull << $R.GPIO_PIN_CNF_PULL_Pos)
    // This board driver owns the non-secure PORT event. SENSE can wake System ON idle.
    $R.P0.DETECTMODE.$$ = $R.GPIO_DETECTMODE_DETECTMODE_LDETECT
}

export function setDetectFalling() {
    detect_rising = false
}

export function setDetectRising() {
    detect_rising = true
}

export function GPIOTE1_isr$$() {
    clearPortEvent()
    while (($R.P0.LATCH.$$ & pin_mask) != 0) {
        const rising = sense_high
        // Release the asserted sense level before clearing the pin latch.
        armSense(!rising)
        $R.P0.LATCH.$$ = pin_mask
        if (rising == detect_rising && detect_handler != $null) detect_handler()
        clearPortEvent()
    }
}
