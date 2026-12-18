import '@$$emscript'
export const $U = $declare('MODULE')

import * as Binder from '@em.link.ble/Binder.em'
import * as Connection from '@em.link.ble/Connection.em'
import * as Debug from '@em.lang/Debug.em'
import * as FiberMgr from '@em.utils/FiberMgr.em'
import * as Heap from '@em.utils/Heap.em'
import * as LedI from '@em.hal/LedI.em'
import * as LnkTx from '@em.link.ble/LnkTx.em'
import * as Link from '@em.link/Link.em'
import * as Mem from '@em.utils/Mem.em'
import * as Registry from '@em.link/Registry.em'
import * as SmpI from '@em.link.ble/SmpI.em'
import * as TB from '@em.link.ble/Types.em'
import * as TL from '@em.link/Types.em'

export const Led = $proxy<LedI.$I>()
export const Smp = $proxy<SmpI.$I>()
export const security_enabled = $config<bool_t>(false)
export const extended_rx_enabled = $config<bool_t>(false)
export const data_exchange_limit = $config<u8>(1)
export const data_exchange_trace = $config<bool_t>(false)
export const public_key_chaining = $config<bool_t>(true) // Optional same-event SMP public-key fragments.
export const connection_trace = $config<bool_t>(false) // Optional connection-only energy marker.
export const hfclk_guard_us = $config<u32>(850) // Wake early enough for crystal settling and RX ramp-up.

const rx_adr = $config<Heap.Adr>()
const second_rx_adr = $config<Heap.Adr>()
const tx_adr = $config<Heap.Adr>()
const reqF = $config<FiberMgr.Obj>()
const secondReqF = $config<FiberMgr.Obj>()
const statusF = $config<FiberMgr.Obj>()
const encAckF = $config<FiberMgr.Obj>()
const status_cb = $config<TL.RecvDoneFxn>()

export namespace em$meta {
    export function bindStatusHandler(h: TL.RecvDoneFxn) {
        status_cb.$$val = h
    }
    export function em$construct() {
        const chained_data = data_exchange_limit.$$val > 1
        if (data_exchange_limit.$$val < 1 || data_exchange_limit.$$val > 5) {
            throw new Error('Data exchange limit must be between one and five')
        }
        if (chained_data && (!extended_rx_enabled.$$val || security_enabled.$$val)) {
            throw new Error('Chained Data exchanges require the cleartext extended RX profile')
        }
        if (data_exchange_trace.$$val && (!chained_data || connection_trace.$$val)) {
            throw new Error('Data exchange tracing requires chained Data and exclusive use of DbgA')
        }
        reqF.$$val = FiberMgr.em$meta.create($cb(reqFB))
        secondReqF.$$val = chained_data ? FiberMgr.em$meta.create($cb(reqFB), 1) : $null
        statusF.$$val = FiberMgr.em$meta.create($cb(statusFB))
        Link.RadioDriver.em$meta.bindHandler($cb(radioHandler))
        // 251 payload octets plus the three-byte RAM header, rounded up to preserve TX alignment.
        rx_adr.$$val = Heap.em$meta.alloc(extended_rx_enabled.$$val ? 256 : 40)
        second_rx_adr.$$val = chained_data ? Heap.em$meta.alloc(256) : 0
        tx_adr.$$val = Heap.em$meta.alloc(40)
        LnkTx.em$meta.bindAttBuf(tx_adr.$$val)
        encAckF.$$val = security_enabled.$$val ? FiberMgr.em$meta.create($cb(encAckFB)) : $null
        if (security_enabled.$$val) LnkTx.em$meta.bindReadyHandler($cb(preparePendingTx))
    }
}

//>> ---- em$targ ---- <<//

const ALL_ADV_CHANS = 0x7
const CHAIN_RESERVE_US = 2500
const CHAIN_RX_TIMEOUT_MS = 1
const CHAIN_TX_LIMIT = 4
// The second RX window must cover both TIFS and a full 251-octet LE 1M packet.
const DATA_CHAIN_RX_TIMEOUT_MS = 3
const DATA_CHAIN_RESERVE_US = 4000
const LL_ENC_REQ = 0x03
const LL_ENC_REQ_LEN = 23
const LL_ENC_RSP = 0x04
const LL_START_ENC_REQ = 0x05
const LL_START_ENC_RSP = 0x06
const SMP_ADDR_LEN = 7
const SMP_PAIRING_REQUEST = 0x01
const SMP_PAIRING_REQUEST_LEN = 7
const SMP_PAIRING_NOT_SUPPORTED = $table<u8>([
    0x02, 0x00, 0x06, 0x00, // L2CAP length and SMP CID
    0x05, 0x05,             // Pairing Failed, Pairing Not Supported
])
const NULL_PKT_LIMIT = 6
const NUM_ADV_CHANS = 3

const adv_hdr = <$$<TB.AdvHdr>>Heap.opaq(tx_adr)
const adv_req = <$$<TB.AdvReqHdr>>Heap.opaq(rx_adr)
const conn_pkt = <$$<TB.ConnPkt>>Heap.opaq(rx_adr)
const lnk_req = <$$<TB.LnkHdr>>Heap.opaq(rx_adr)
const rx_buf = <TL.BufPtr>Heap.opaq(rx_adr)
const second_rx_buf = <TL.BufPtr>Heap.opaq(second_rx_adr)
const scan_rsp = <$$<TB.AdvHdr>>Heap.opaq(tx_adr)

enum State {
    ADV_PAUSE,
    ADV_READY,
    ADV_SCAN,
    CONN,
    CONN_PAUSE,
    EXCH,
    EXCH_READY,
    CLOSING,
    IDLE,
}

class Iv extends $vector<u8> { $len = 8 }
class Skd extends $vector<u8> { $len = 16 }
class SmpAddr extends $vector<u8> { $len = SMP_ADDR_LEN }

class Anchor extends $struct {
    usecs: u32
}
interface Anchor {
    nextPause(this: Anchor, air_us: u32): u32
    reset(this: Anchor): void
}

var anchor: Anchor

var adv_con_flag: bool_t
var adv_count: u16
var adv_inter: u16
var adv_mask: u8
var adv_power: i8
var cur_adv_mask: u8
var cur_state: State = State.IDLE
var close_after_ack: bool_t
var null_pkt_cnt: u8
var pending_chan: u8
var pending_end_ms: u16
var pending_status: TL.ConnectionStatus
var upd_flag: bool_t
var enc_rsp_pending: bool_t
var enc_rsp_acked: bool_t
var enc_rx_enabled: bool_t
var enc_start_pending: bool_t
var enc_tx_enabled: bool_t
var enc_tx_pending: bool_t
var enc_tx_sn: u8
var extended_rx_octets: u8
var event_rx_air_us: u32
var event_rx_count: u8
var event_rx_end_us: u32
var rx_ctr_hi: u8
var rx_ctr_lo: u32
var rx_next_sn: u8
var rx_req_pending: volatile_t<bool_t> = false
var second_rx_req_pending: volatile_t<bool_t> = false
var session_iv: Iv
var session_skd: Skd
var tx_ctr_hi: u8
var tx_ctr_lo: u32

export function start() {
    if (cur_state != State.IDLE) {
        return
    }
    if (connection_trace) Debug.DbgA.set() // Exclude advertising.
    const params = Registry.getParams()
    adv_con_flag = params.$$.ble_connectible
    adv_count = params.$$.send_count
    adv_mask = params.$$.ble_adv_chan_mask ? params.$$.ble_adv_chan_mask : ALL_ADV_CHANS
    adv_inter = params.$$.send_interval_ms
    adv_power = params.$$.radio_power
    cur_adv_mask = 0
    close_after_ack = false
    null_pkt_cnt = 0
    if (security_enabled) {
        Smp.reset()
        enc_rsp_pending = false
        enc_rsp_acked = false
        enc_rx_enabled = false
        enc_start_pending = false
        enc_tx_enabled = false
        enc_tx_pending = false
        rx_ctr_hi = 0
        rx_ctr_lo = 0
        tx_ctr_hi = 0
        tx_ctr_lo = 0
    }
    rx_next_sn = 0
    setState(State.ADV_PAUSE)
    controller()
}

export function stop() {
    radioOff()
    if (connection_trace) Debug.DbgA.set() // End the connection marker after radio shutdown.
    setState(State.IDLE)
}

// Prepare the queued candidate; the incoming peer ACK still determines final selection.
function preparePendingTx() {
    if (!enc_tx_enabled) return
    const tx = LnkTx.pending()
    if (tx == $null) return
    let lo = tx_ctr_lo
    let hi = tx_ctr_hi
    // A queued reply follows any encrypted packet still awaiting acknowledgement.
    if (enc_tx_pending) {
        lo += 1
        if (lo == 0) hi += 1
        if (hi > 0x7f) {
            printf`Controller TX packet counter exhausted FAIL\n`()
            fail()
            return
        }
    }
    const params = Registry.getParams()
    params.$$.ble_tx_encrypted = true
    params.$$.ble_tx_ctr_lo = lo
    params.$$.ble_tx_ctr_hi = hi
    Link.RadioDriver.prepareTx(tx)
}

function chooseEncryptedTx(req: $$<TB.LnkHdr>): TL.BufFrame {
    let tx = LnkTx.choose(req)
    tx[0] = (tx[0] & ~0x04) | (rx_next_sn >> 1)
    const params = Registry.getParams()
    params.$$.ble_tx_ctr_hi = tx_ctr_hi
    params.$$.ble_tx_ctr_lo = tx_ctr_lo
    params.$$.ble_tx_encrypted = true
    if (tx[1] != 0) {
        enc_tx_pending = true
        enc_tx_sn = tx[0] & 0x08
    }
    Smp.txChosen()
    return tx
}

function controller() {
    while (true) {
        switch (cur_state) {
            case State.ADV_PAUSE: {
                radioOff()
                if (adv_count-- == 0) {
                    setState(State.IDLE)
                    notifyStatus(TL.ConnectionStatus.TIMEOUT)
                    return
                }
                setTimeout(adv_inter * 1000)
                setState(State.ADV_SCAN)
                return
            }
            case State.ADV_READY: {
                setState(State.ADV_SCAN)
                Link.RadioDriver.prepareTx(adv_hdr.$$.frame())
                Link.RadioDriver.startTx(pending_chan)
                return
            }
            case State.ADV_SCAN: {
                if (cur_adv_mask == NUM_ADV_CHANS) {
                    cur_adv_mask = 0
                    setState(State.ADV_PAUSE)
                    continue
                }
                const idx = cur_adv_mask++
                if (!(adv_mask & (1 << idx))) {
                    continue
                }
                doAdvScan(TB.ADV_CHAN + idx)
                return
            }
            case State.CONN: {
                Connection.open(conn_pkt)
                if (extended_rx_enabled) extended_rx_octets = TB.LL_LEGACY_OCTETS
                if (security_enabled) {
                    enc_rsp_pending = false
                    enc_rsp_acked = false
                    setSmpAddresses()
                }
                notifyStatus(TL.ConnectionStatus.OPENING)
                anchor.reset()
                LnkTx.reset()
                doExch(1000)
                return
            }
            case State.CONN_PAUSE: {
                if (close_after_ack && !Registry.getParams().$$.ble_rx_ack_pending) {
                    close_after_ack = false
                    setState(State.CLOSING)
                    continue
                }
                radioOff()
                const air_us = event_rx_air_us
                if (air_us == 0) {
                    if (++null_pkt_cnt >= NULL_PKT_LIMIT) {
                        notifyStatus(TL.ConnectionStatus.HANGUP)
                        return
                    }
                } else {
                    null_pkt_cnt = 0
                }
                setTimeout(anchor.nextPause(air_us))
                setState(State.EXCH)
                return
            }
            case State.EXCH: {
                upd_flag = Connection.next()
                doExch(upd_flag ? 1000 : TB.INTERVAL_FUDGE * 3)
                return
            }
            case State.EXCH_READY: {
                if (data_exchange_limit > 1 && rx_req_pending) {
                    // The previous event's worker still owns the primary DMA slot.
                    setState(State.CONN_PAUSE)
                    continue
                }
                const deadline = anchor.usecs + Connection.params().$$.interval_us - hfclk_guard_us
                const remaining = <i32>(deadline - Link.RadioDriver.nowTimeUs())
                const limit_ms: u16 = remaining >= 1000 ? <u16>(remaining / 1000) : 1
                let end_ms = pending_end_ms
                if (end_ms > limit_ms) end_ms = limit_ms
                setState(State.CONN_PAUSE)
                Link.RadioDriver.startRx(rx_buf, Connection.channel(), end_ms)
                return
            }
            case State.CLOSING: {
                radioOff()
                setState(State.IDLE)
                notifyStatus(TL.ConnectionStatus.CLOSED)
                return
            }
            case State.IDLE: {
                return
            }
        }
    }
}

function setSmpAddresses() {
    let central = SmpAddr.$make()
    let peripheral = SmpAddr.$make()
    central[0] = (conn_pkt.$$.advType & 0x40) ? 1 : 0
    peripheral[0] = (conn_pkt.$$.advType & 0x80) ? 1 : 0
    for (const i of $range(TL.ADDR_SIZE)) {
        central[i + 1] = conn_pkt.$$.initA[TL.ADDR_SIZE - 1 - i]
        peripheral[i + 1] = conn_pkt.$$.advA[TL.ADDR_SIZE - 1 - i]
    }
    Smp.setAddresses(central.$ptr(), peripheral.$ptr())
}

function doAdvScan(chan: u8) {
    Binder.initAdvPkt(adv_hdr)
    Registry.setupParams($cb(scanProf))
    pending_chan = chan
    setState(State.ADV_READY)
    radioOn()
}

function doExch(end_ms: u16) {
    event_rx_air_us = 0
    event_rx_count = 0
    event_rx_end_us = 0
    Registry.setupParams($cb(exchProf))
    pending_end_ms = end_ms
    setState(State.EXCH_READY)
    radioOn()
}

function exchChain(in_buf: TL.BufPtr): TL.BufFrame {
    const req = data_exchange_limit > 1 ? $cast2<$$<TB.LnkHdr>>(in_buf) : lnk_req
    const params = Registry.getParams()
    params.$$.ble_exch_buf = $null
    if (event_rx_count == 0) {
        event_rx_air_us = rxAirtimeUs(req)
        event_rx_end_us = Link.RadioDriver.getRxEndTimeUs()
    }
    event_rx_count += 1
    // Each event starts in the primary slot. Every armed continuation alternates slots.
    const second_slot = (event_rx_count & 1) == 0
    const fresh = (req.$$.lnkFlags & 0x08) == rx_next_sn
    if (security_enabled && enc_tx_pending && (req.$$.lnkFlags & 0x04) != (enc_tx_sn >> 1)) {
        tx_ctr_lo += 1
        if (tx_ctr_lo == 0) tx_ctr_hi += 1
        if (tx_ctr_hi > 0x7f) {
            printf`Controller TX packet counter exhausted FAIL\n`()
            fail()
        }
        enc_tx_pending = false
    }
    LnkTx.ack(req)
    if (security_enabled) Smp.txAcked()
    if (security_enabled && enc_rx_enabled && !enc_tx_enabled && req.$$.pduLen > 0) {
        if (!req.$$.isCtrl() || req.$$.pduLen != 1 || req.$$.pduPtr()[0] != LL_START_ENC_RSP) {
            printf`SMP expected encrypted LL_START_ENC_RSP FAIL\n`()
            fail()
            return $null
        }
        const rsp = LnkTx.getCtrlPkt()
        if (rsp == $null) {
            printf`SMP START_ENC_RSP buffer unavailable FAIL\n`()
            fail()
            return $null
        }
        rsp.$$.init(TB.LL_CTRL)
        rsp.$$.pduPtr()[0] = LL_START_ENC_RSP
        rsp.$$.pduLen = 1
        LnkTx.setCtrlReady()
        rx_ctr_lo = 1
        rx_next_sn = (req.$$.lnkFlags & 0x08) ^ 0x08
        enc_tx_enabled = true
        return chooseEncryptedTx(req)
    }
    // Do not accept another ATT/signaling request until its response slot is free.
    // Its peer ACK was handled above, so that ACK can release the previous reply.
    const accepted = fresh && canAcceptRequest(req)
    if (accepted) {
        rx_next_sn ^= 0x08
        if (security_enabled && enc_rx_enabled && req.$$.pduLen > 0) {
            rx_ctr_lo += 1
            if (rx_ctr_lo == 0) rx_ctr_hi += 1
            if (rx_ctr_hi > 0x7f) {
                printf`Controller RX packet counter exhausted FAIL\n`()
                fail()
            }
        }
    }
    if (security_enabled && LnkTx.takeCtrlAck() && enc_rsp_pending && !enc_rsp_acked) {
        enc_rsp_pending = false
        enc_rsp_acked = true
        encAckF.$$.post()
    }
    if (accepted && req.$$.pduLen > 0 && !(security_enabled && Smp.accept(req))) {
        if (data_exchange_limit > 1 && second_slot) {
            second_rx_req_pending = true
            if (data_exchange_trace) Debug.DbgD.clear()
            secondReqF.$$.post()
        } else {
            if (data_exchange_limit > 1) rx_req_pending = true
            if (data_exchange_trace) Debug.DbgC.clear()
            reqF.$$.post()
        }
    }
    if (security_enabled && enc_tx_enabled) return chooseEncryptedTx(req)
    let tx = LnkTx.choose(req)
    // ACK only accepted packets; a busy response slot leaves NESN unchanged.
    tx[0] = (tx[0] & ~0x14) | (rx_next_sn >> 1)
    if (event_rx_count < data_exchange_limit && accepted
        && (req.$$.lnkFlags & 0x10) != 0 && isWriteCommand(req)) {
        const next_busy = second_slot ? rx_req_pending : second_rx_req_pending
        if (!next_busy) {
            const deadline = event_rx_end_us - event_rx_air_us + Connection.params().$$.interval_us - hfclk_guard_us
            if (<i32>(deadline - Link.RadioDriver.nowTimeUs()) > DATA_CHAIN_RESERVE_US) {
                params.$$.ble_exch_buf = second_slot ? rx_buf : second_rx_buf
                params.$$.ble_exch_end_ms = DATA_CHAIN_RX_TIMEOUT_MS
            }
        }
    }
    if (security_enabled && public_key_chaining && !enc_rx_enabled && req.$$.pduLen == 0
        && (tx[0] & 0x03) != TB.LL_CTRL && tx[1] != 0
        && Smp.publicKeyTxActive() && event_rx_count < CHAIN_TX_LIMIT) {
        const deadline = event_rx_end_us - event_rx_air_us + Connection.params().$$.interval_us - hfclk_guard_us
        const remaining = <i32>(deadline - Link.RadioDriver.nowTimeUs())
        if (remaining > CHAIN_RESERVE_US) {
            tx[0] |= 0x10
            params.$$.ble_exch_buf = rx_buf
            params.$$.ble_exch_end_ms = CHAIN_RX_TIMEOUT_MS
        }
    }
    if (security_enabled && enc_start_pending && tx[1] == 1 && (tx[0] & 0x03) == TB.LL_CTRL && tx[3] == LL_START_ENC_REQ) {
        enc_rx_enabled = true
        enc_start_pending = false
    }
    if (security_enabled) Smp.txChosen()
    return tx
}

function canAcceptRequest(req: $$<TB.LnkHdr>): bool_t {
    if (req.$$.isCtrl() || req.$$.pduLen < 4
        || (req.$$.lnkFlags & 0x03) != TB.LL_START) return true
    const cid = req.$$.l2capPkt().$$.cid16()
    if (cid == TB.L2CAP_CID_ATT && isWriteCommand(req)) return true
    if (cid == TB.L2CAP_CID_ATT || cid == TB.L2CAP_CID_LE_SIG
        || (!security_enabled && cid == TB.L2CAP_CID_SMP && isPairingRequest(req))) {
        return LnkTx.getAttPkt() != $null
    }
    return true
}

function isWriteCommand(req: $$<TB.LnkHdr>): bool_t {
    return req.$$.pduLen >= 5 && (req.$$.lnkFlags & 0x03) == TB.LL_START
        && req.$$.l2capPkt().$$.cid16() == TB.L2CAP_CID_ATT
        && req.$$.attPkt().$$.opcode == TB.ATT_WRITE_CMD
}

function isPairingRequest(req: $$<TB.LnkHdr>): bool_t {
    if (req.$$.pduLen != 4 + SMP_PAIRING_REQUEST_LEN) return false
    const pdu = req.$$.pduPtr()
    return pdu[0] == SMP_PAIRING_REQUEST_LEN && pdu[1] == 0 && pdu[4] == SMP_PAIRING_REQUEST
}

function exchProf(params: $$<TL.Params>) {
    params.$$.ble_enable = true
    params.$$.radio_phy = TL.Phy.BLE_1M
    params.$$.radio_power = adv_power
    params.$$.ble_acc_adr = Connection.params().$$.accAdr
    params.$$.ble_crc_init = Connection.params().$$.crcInit
    params.$$.ble_exch_buf = $null
    params.$$.ble_chain = $cb(exchChain)
    params.$$.ble_rx_start_us = anchor.usecs - RX_START_LEAD_US
    params.$$.ble_rx_start_valid = cur_state == State.EXCH && !upd_flag
    if (extended_rx_enabled) params.$$.ble_rx_max_octets = extended_rx_octets
    if (security_enabled) {
        params.$$.ble_rx_ctr_hi = rx_ctr_hi
        params.$$.ble_rx_ctr_lo = rx_ctr_lo
        params.$$.ble_rx_encrypted = enc_rx_enabled
        params.$$.ble_rx_next_sn = rx_next_sn
        params.$$.ble_tx_ctr_hi = tx_ctr_hi
        params.$$.ble_tx_ctr_lo = tx_ctr_lo
        params.$$.ble_tx_encrypted = enc_tx_enabled
    }
}

function radioHandler() {
    controller()
}


function notifyStatus(status: TL.ConnectionStatus) {
    if (connection_trace && (status == TL.ConnectionStatus.CLOSED
        || status == TL.ConnectionStatus.HANGUP || status == TL.ConnectionStatus.TIMEOUT)) Debug.DbgA.set() // Exclude subsequent advertising.
    pending_status = status
    statusF.$$.post()
}

function statusFB(_: arg_t) {
    if (pending_status == TL.ConnectionStatus.HANGUP) {
        printf`BLE CONNECTION HANGUP (RX timeout)\n`()
    }
    status_cb(pending_status)
}

function encAckFB(_: arg_t) {
    const key = Smp.deriveSessionKey(session_skd.$ptr())
    Link.PacketCrypto.configure(key, session_iv.$ptr(), 0)
    const rsp = LnkTx.getCtrlPkt()
    if (rsp == $null) {
        printf`SMP START_ENC_REQ buffer unavailable FAIL\n`()
        fail()
        return
    }
    rsp.$$.init(TB.LL_CTRL)
    rsp.$$.pduPtr()[0] = LL_START_ENC_REQ
    rsp.$$.pduLen = 1
    enc_start_pending = true
    LnkTx.setCtrlReady()
}

function radioOff() {
    Link.RadioDriver.disable()
}

function radioOn() {
    if (cur_state == State.ADV_READY) {
        Led.wink(1)
    }
    Link.RadioDriver.startEnable()
}

function reqCtrl(req: $$<TB.LnkHdr>, rsp_pkt: $$<TB.LnkHdr>): bool_t {
    const req_pdu = req.$$.pduPtr()
    let rsp_data = TB.LL_REJECT_DATA.$frame(0)
    let unk_flag = false
    const opcode = req_pdu[0]
    switch (opcode) {
        case TB.LL_CONN_UPDATE_IND: {
            const upd = $cast2<$$<TB.ConnUpdData>>($$(req_pdu[1]))
            Connection.update(upd)
            return false
        }
        case LL_ENC_REQ: {
            if (!security_enabled) {
                unk_flag = true
                break
            }
            if (req.$$.pduLen != LL_ENC_REQ_LEN) {
                printf`SMP bad LL_ENC_REQ len=%d\n`(req.$$.pduLen)
                fail()
            }
            for (const i of $range(8)) session_skd[i] = req_pdu[11 + i]
            for (const i of $range(4)) session_iv[i] = req_pdu[19 + i]
            // Fixed SKDs/IVs for packet-at-a-time bring-up only.
            rsp_pkt.$$.init(TB.LL_CTRL)
            const out = rsp_pkt.$$.pduPtr()
            out[0] = LL_ENC_RSP
            for (const i of $range(8)) {
                out[1 + i] = i
                session_skd[8 + i] = i
            }
            for (const i of $range(4)) {
                out[9 + i] = 8 + i
                session_iv[4 + i] = 8 + i
            }
            rsp_pkt.$$.pduLen = 13
            enc_rsp_pending = true
            return true
        }
        case LL_START_ENC_REQ: {
            if (!security_enabled) {
                unk_flag = true
                break
            }
            if (req.$$.pduLen != 1) {
                printf`SMP bad LL_START_ENC_REQ len=%d\n`(req.$$.pduLen)
                fail()
            }
            printf`SMP LL_START_ENC_REQ\n`()
            req.$$.print()
            halt()
            return false
        }
        case TB.LL_FEATURE_REQ: {
            rsp_data = TB.LL_FEATURE_RSP_DATA.$frame(0)
            break
        }
        case TB.LL_LENGTH_REQ: {
            if (extended_rx_enabled) {
                if (req.$$.pduLen != 9) return false
                const peer_tx_octets = Mem.scan16($$(req_pdu[5]))
                const peer_tx_time = Mem.scan16($$(req_pdu[7]))
                if (peer_tx_octets < TB.LL_LEGACY_OCTETS || peer_tx_octets > TB.LL_DLE_MAX_OCTETS
                    || peer_tx_time < 328) return false
                // Cleartext LE 1M has ten fixed on-air octets per packet.
                const time_limited_octets = (peer_tx_time / 8) - 10
                extended_rx_octets = <u8>(peer_tx_octets < time_limited_octets ? peer_tx_octets : time_limited_octets)
                rsp_data = TB.LL_LENGTH_RSP_RX_EXTENDED_DATA.$frame(0)
            } else {
                rsp_data = TB.LL_LENGTH_RSP_DATA.$frame(0)
            }
            break
        }
        case TB.LL_VERSION_IND: {
            rsp_data = TB.LL_VERSION_IND_DATA.$frame(0)
            break
        }
        case TB.LL_TERMINATE_IND: {
            // A deferred driver must transmit the verified RX acknowledgement first.
            if (Registry.getParams().$$.ble_rx_ack_pending) {
                close_after_ack = true
            } else {
                setState(State.CLOSING)
            }
            return false
        }
        case TB.LL_UNKNOWN_RSP: {
            return false
        }
        default: {
            unk_flag = true
        }
    }
    rsp_pkt.$$.init(TB.LL_CTRL)
    if (unk_flag) {
        rsp_pkt.$$.addUnkRsp(opcode)
    } else {
        rsp_pkt.$$.addPdu(rsp_data)
        if (opcode == TB.LL_FEATURE_REQ) {
            if (!security_enabled) rsp_pkt.$$.pduPtr()[1] &= ~0x01
            if (extended_rx_enabled) rsp_pkt.$$.pduPtr()[1] |= TB.LL_FEATURE_DLE
        }
    }
    return true
}

function reqFB(slot: arg_t) {
    const second_slot = data_exchange_limit > 1 && slot != 0
    const req = second_slot ? $cast2<$$<TB.LnkHdr>>(second_rx_buf) : lnk_req
    if (data_exchange_trace) Debug.DbgA.clear()
    dispatchRequest(req)
    if (data_exchange_trace) Debug.DbgA.set()
    // Drive the trace high before releasing the slot, so an ISR can safely mark its next owner.
    if (second_slot) {
        if (data_exchange_trace) Debug.DbgD.set()
        second_rx_req_pending = false
    } else if (data_exchange_limit > 1) {
        if (data_exchange_trace) Debug.DbgC.set()
        rx_req_pending = false
    }
}

// Pass the selected RX slot once, so field loads share the same packet pointer.
a$`noinline`
function dispatchRequest(req: $$<TB.LnkHdr>) {
    if (req.$$.isCtrl()) {
        const rsp = LnkTx.getCtrlPkt()
        if (rsp == $null) return
        if (reqCtrl(req, rsp)) {
            LnkTx.setCtrlReady()
        }
    } else {
        if (req.$$.pduLen < 4 || (req.$$.lnkFlags & 0x03) != TB.LL_START) return
        const l2 = req.$$.l2capPkt()
        switch (l2.$$.cid16()) {
            case TB.L2CAP_CID_ATT: {
                if (req.$$.pduLen < 5) return
                const att = req.$$.attPkt()
                if (isWriteCommand(req)) {
                    Binder.recvWriteCommand(att, req.$$.pduLen)
                    return
                }
                const rsp = LnkTx.getAttPkt()
                if (rsp == $null) return
                if (Binder.reqGatt(att, rsp)) {
                    LnkTx.setAttReady()
                }
                break
            }
            case TB.L2CAP_CID_LE_SIG: {
                const rsp = LnkTx.getAttPkt()
                if (rsp == $null) return
                rsp.$$.init(TB.LL_START)
                switch (l2.$$.code) {
                    case TB.L2CAP_LE_CREDIT_BASED_CONNECTION_REQ: {
                        const data = l2.$$.cmdDataPtr()
                        const scid = (data[3] << 8) | data[2]
                        if (scid >= 0x0040) {
                            rsp.$$.addL2capLeCreditConnRsp(
                                l2.$$.ident,
                                TB.L2CAP_LE_CB_RESULT_NO_RESOURCES
                            )
                        } else {
                            rsp.$$.addL2capCmdReject(
                                l2.$$.ident,
                                TB.L2CAP_REJ_CMD_NOT_UNDERSTOOD
                            )
                        }
                        break
                    }
                    default: {
                        rsp.$$.addL2capCmdReject(
                            l2.$$.ident,
                            TB.L2CAP_REJ_CMD_NOT_UNDERSTOOD
                        )
                        break
                    }
                }
                LnkTx.setAttReady()
                break
            }
            case TB.L2CAP_CID_SMP: {
                if (security_enabled) {
                    Smp.unexpected(req)
                } else if (isPairingRequest(req)) {
                    const rsp = LnkTx.getAttPkt()
                    if (rsp == $null) return
                    rsp.$$.init(TB.LL_START)
                    rsp.$$.addPdu(SMP_PAIRING_NOT_SUPPORTED.$frame(0))
                    LnkTx.setAttReady()
                }
                break
            }
            default: {
                // Unsupported fixed/dynamic CID: ignore.
                break
            }
        }
    }
}

function rxAirtimeUs(pkt: $$<TB.LnkHdr>): u32 {
    const mic_len = security_enabled && enc_rx_enabled && pkt.$$.pduLen > 0 ? 4 : 0
    return (10 + pkt.$$.pduLen + mic_len) * 8
}

var cnt = 0

function scanChain(in_buf: TL.BufPtr): TL.BufFrame {
    if (adv_req.$$.isScan()) {
        Binder.initScanRspPkt(scan_rsp)
        return scan_rsp.$$.frame()
    }
    if (adv_req.$$.isConn()) {
        if (connection_trace) Debug.DbgA.clear() // Include connection setup and all following exchanges.
        setState(State.CONN)
    }
    return $null
}

function scanProf(params: $$<TL.Params>) {
    params.$$.ble_enable = true
    params.$$.radio_phy = TL.Phy.BLE_1M
    params.$$.radio_power = adv_power
    if (!adv_con_flag) {
        return
    }
    params.$$.ble_chain = $cb(scanChain)
    params.$$.ble_exch_buf = rx_buf
    params.$$.ble_exch_end_ms = 1
}

function setState(s: State) {
    cur_state = s
}

function setTimeout(usecs: u32) {
    Link.RadioDriver.pause(usecs, $cb(timerHandler))
}

function timerHandler() {
    controller()
}

const RX_GUARD_US = 0
const RX_START_LEAD_US = 50
const RX_WAKE_DELAY_US = 0

Anchor.prototype.nextPause = function (this: Anchor, air_us: u32): u32 {
    const interval_us = Connection.params().$$.interval_us
    if (air_us != 0) {
        this.usecs = event_rx_end_us - air_us
    }
    this.usecs += interval_us
    const wake_us = this.usecs - hfclk_guard_us - RX_GUARD_US + RX_WAKE_DELAY_US
    const now_us = Link.RadioDriver.nowTimeUs()
    const remaining = <i32>(wake_us - now_us)
    return remaining > 0 ? <u32>remaining : 0
}

Anchor.prototype.reset = function (this: Anchor): void {
    this.usecs = Link.RadioDriver.getRxEndTimeUs() + 1250 + Connection.params().$$.winOff_us
}
