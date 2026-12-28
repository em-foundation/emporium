import '@$$emscript'
export const $U = $declare('MODULE')

import * as $R from '@ren.distro.da1453x/REGS.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as EdgeI from '@em.hal/EdgeI.em'

class HandlerInfo extends $struct {
    handler: EdgeI.Handler
    mask: u16
}

const handler_info_tab = $table<HandlerInfo>()

export namespace em$meta {
    const channels = new Set<number>()

    export function em$construct() {
        IntrVec.em$meta.useIntr('WKUP_QUADEC')
    }

    export function setHandler(channel: number, handler: EdgeI.Handler) {
        if (channel !== 0 && channel !== 1) throw new Error('Invalid DA14531 wake-up channel')
        if (channels.has(channel)) throw new Error(`DA14531 wake-up channel ${channel} is already bound`)
        channels.add(channel)
        const info = HandlerInfo.$make()
        info.handler = handler
        info.mask = channel === 0 ? $R.WKUP_IRQ_STATUS : $R.WKUP2_IRQ_STATUS
        handler_info_tab.$$add(info)
    }
}

var irq_enabled: bool_t

export function prepareIrq() {
    if (irq_enabled) return
    $R.QDEC.QDEC_CTRL.$h = ($R.QDEC.QDEC_CTRL.$h & ~$R.QDEC_IRQ_ENABLE) | $R.QDEC_IRQ_STATUS
    $R.WKUP.WKUP_COMPARE.$h = 0
    $R.WKUP.WKUP_IRQ_STATUS.$h = $R.WKUP_IRQ_STATUS | $R.WKUP2_IRQ_STATUS
    IntrVec.NVIC_clear(e$`WKUP_QUADEC_IRQn`)
}

export function enableIrq() {
    if (irq_enabled) return
    irq_enabled = true
    IntrVec.NVIC_enable(e$`WKUP_QUADEC_IRQn`)
}

export function WKUP_QUADEC_isr$$() {
    const pending = $R.WKUP.WKUP_IRQ_STATUS.$h
    for (const info of handler_info_tab) {
        if ((pending & info.mask) && info.handler != $null) info.handler()
    }
}
