import '@$$emscript'
export const $U = $declare('MODULE')

import * as AppSchema from '@em.link.ble/BlueJouleOtaS.em'
import * as Binder from '@em.link.ble/Binder.em'
import * as BoardC from '@$distro/BoardC.em'
import * as Connection from '@em.link.ble/Connection.em'
import * as Controller from '@em.link.ble/Controller.em'
import * as FiberMgr from '@em.utils/FiberMgr.em'
import * as LinkC from '@em.link/LinkC.em'
import * as RadioC from '@$distro/RadioC.em'
import * as Registry from '@em.link/Registry.em'
import * as TickerMgr from '@em.utils/TickerMgr.em'
import * as TL from '@em.link/Types.em'
import * as TT from '@em.utils/TimeTypes.em'

const ticker = $config<TickerMgr.Obj>()

export namespace em$meta {
    export function em$configure() {
        Controller.security_enabled.$$val = false
        Controller.extended_rx_enabled.$$val = RadioC.RadioDriver.$U!.uid == 'nordic.radio.nrf52/RadioDriver'
        $using(LinkC)
        Binder.AppSchema.$$dlg = AppSchema
        Controller.Led.$$dlg = $delegate(BoardC.AppLed)
        Registry.DEFAULT_PARAMS.$$val.ble_connectible = true
        Registry.DEFAULT_PARAMS.$$val.ble_adv_chan_mask = 0x1
        Registry.DEFAULT_PARAMS.$$val.send_count = 15
        Registry.DEFAULT_PARAMS.$$val.send_interval_ms = 25
    }

    export function em$construct() {
        ticker.$$val = TickerMgr.em$meta.create()
        Controller.em$meta.bindStatusHandler($cb(statusHandler))
    }
}

//>> ---- em$targ ---- <<//

var cycle_active: bool_t = false
var access_address: u32

export function em$run() {
    ticker.$$.start(TT.Secs30p2_initMsecs(1000), $cb(tickCb))
    FiberMgr.run()
}

function tickCb() {
    if (cycle_active) return
    cycle_active = true
    Controller.start()
}

function statusHandler(stat: TL.ConnectionStatus) {
    switch (stat) {
        case TL.ConnectionStatus.OPENING:
            access_address = Connection.params().$$.accAdr
            AppSchema.resetTransfer()
            break
        case TL.ConnectionStatus.CLOSED:
        case TL.ConnectionStatus.HANGUP:
        case TL.ConnectionStatus.TIMEOUT:
            Controller.stop()
            if (stat != TL.ConnectionStatus.TIMEOUT) AppSchema.reportTransfer(access_address)
            cycle_active = false
            break
    }
}
