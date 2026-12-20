import '@$$emscript'
export const $U = $declare('MODULE', RadioDriverI)

import * as Channel from '@em.link.ble/Channel.em'
import * as Common from '@em.mcu/Common.em'
import * as FiberMgr from '@em.utils/FiberMgr.em'
import * as GlobalInterrupts from '@em.arch.arm/GlobalInterrupts.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as Link from '@em.link/Link.em'
import * as Mem from '@em.utils/Mem.em'
import * as RadioDriverI from '@em.link/RadioDriverI.em'

import * as Registry from '@em.link/Registry.em'
import * as TL from '@em.link/Types.em'
import * as Idle from '@ti.mcu.cc27xx/Idle.em'
import * as RfCtrl from '@ti.radio.cc27xx/RfCtrl.em'
import * as RfFifo from '@ti.radio.cc27xx/RfFifo.em'
import * as RfFreq from '@ti.radio.cc27xx/RfFreq.em'
import * as RfPatch from '@ti.radio.cc27xx/RfPatch.em'
import * as RfPower from '@ti.radio.cc27xx/RfPower.em'
import * as RfRegs from '@ti.radio.cc27xx/RfRegs.em'
import * as RfTrim from '@ti.radio.cc27xx/RfTrim.em'
import * as Rtc from '@ti.mcu.cc27xx/Rtc.em'
import * as RfXtal from '@ti.radio.cc27xx/RfXtal.em'
import * as $R from '@ti.distro.cc27xx/REGS.em'

const handler = $config<RadioDriverI.Handler>()
const pause_fiber = $config<FiberMgr.Obj>()
const crypto_fiber = $config<FiberMgr.Obj>()

export namespace em$meta {
    export function em$construct() {
        IntrVec.em$meta.useIntr('LRFD_IRQ0')
        pause_fiber.$$val = FiberMgr.em$meta.create($cb(pauseFB))
        crypto_fiber.$$val = FiberMgr.em$meta.create($cb(cryptoFB))
    }
    export function bindHandler(h: RadioDriverI.Handler) {
        handler.$$val = h
    }
}

enum State { OFF, READY, TX, RX }
var state: volatile_t<State> = State.OFF
var old_ipeak: u32
var prepared_tx_power: u16
var rx_connected: bool_t
var tx_channel: u8
var cur_params: $$<TL.Params>
var cur_rx_buf: TL.BufPtr = $null
var rx_timeout: bool_t
var rx_end_time: u32
var tx_chained: bool_t = false
var tx_start: u32
var rx_ok_ticks: u32
var pause_handler: RadioDriverI.Handler = $null
const EVENT_RX_OK = 1 << 8
const EVENT_TIMEOUT = 1 << 30
// CC27xx chained RX-to-TX trigger, calibrated against the decoded modem stream.
const TX_CHAIN_DELAY_US = 22

function setIpeak(value: u32): void {
    const key = GlobalInterrupts.disable()
    const reg = ($reg32[$R.SYS0_BASE + $R.SYS0_O_TMUTE4] & ~$R.SYS0_TMUTE4_IPEAK_M)
        | (value << $R.SYS0_TMUTE4_IPEAK_S)
    $reg32[$R.SYS0_BASE + $R.SYS0_O_MUNLOCK] = $R.SYS0_MUNLOCK_KEY_UNLOCK
    $reg32[$R.SYS0_BASE + $R.SYS0_O_TMUTE4] = reg
    $reg32[$R.SYS0_BASE + $R.SYS0_O_MUNLOCK] = $R.SYS0_MUNLOCK_KEY_LOCK
    GlobalInterrupts.restore(key)
}

export function enable(): void {
    startEnable()
    waitReady()
}

export function startEnable(): void {
    if (state != State.OFF && state != State.READY) fail()
    const params = Registry.getParams()
    cur_params = params
    if (params.$$.radio_phy != TL.Phy.BLE_1M
        || params.$$.radio_power != 0) {
        printf`CC27xx requires BLE 1M, 0 dBm\n`()
        fail()
    }
    // CC23xx transition from CONNECT_IND to the connection profile:
    // update AA/CRC without power-cycling a READY radio.
    if (state == State.READY) {
        configureProfile()
        if (handler != $null) handler()
        return
    }
    Idle.setLevel(1)
    RfXtal.enable()
    RfCtrl.enableClocks()
    RfCtrl.resetBlocks()
    RfPatch.loadAll()
    RfRegs.setup()
    RfTrim.apply()
    // CC23xx controller baseline: reset RX once while PBE is stopped,
    // retaining the profile's RX auto-deallocation/commit configuration.
    $R.LRFDPBE.FCMD.$$ = $R.LRFDPBE_FCMD_DATA_RXFIFO_RESET >> $R.LRFDPBE_FCMD_DATA_S
    $reg16[$R.LRFD_BUFRAM_BASE + $R.PBE_COMMON_RAM_O_FIFOCMDADD] = <u16>(($R.LRFDPBE_BASE + $R.LRFDPBE_O_FCMD) & 0x0fff) >> 2
    old_ipeak = ($reg32[$R.SYS0_BASE + $R.SYS0_O_TMUTE4] & $R.SYS0_TMUTE4_IPEAK_M) >> $R.SYS0_TMUTE4_IPEAK_S
    setIpeak(3)
    configureProfile()
    state = State.READY
    if (handler != $null) handler()
}

function configureProfile(): void {
    prepared_tx_power = RfPower.calculate(cur_params.$$.radio_power)
    const acc_adr = cur_params.$$.ble_acc_adr
    const crc_init = cur_params.$$.ble_crc_init
    $reg32[$R.LRFDRFE_BASE + $R.LRFDRFE_O_RSSI] = 127
    $reg32[$R.LRFDPBE32_BASE + $R.LRFDPBE32_O_MDMSYNCA] = acc_adr != 0 ? acc_adr : 0x8e89bed6
    $reg32[$R.LRFD_BUFRAM_BASE + $R.PBE_GENERIC_RAM_O_CRCINITL] = (crc_init != 0 ? crc_init : 0x555555) << 8
}

export function prepareTx(buf: TL.BufFrame): void {
    if (buf.$len < 2 || buf.$len > 39) fail()
    TxPacket_o.prepare(buf)
}

export function startTx(chan: u8): void {
    if (state != State.READY || chan > 39) fail()
    const buf = TxPacket_o.take()
    if (buf == $null) return
    const key = GlobalInterrupts.disable()
    state = State.TX
    CryptoExchange_o.beginTx(buf)
    tx_channel = chan
    $R.LRFDRFE.SPARE5.$$ = prepared_tx_power
    $reg16[$R.LRFD_BUFRAM_BASE + $R.PBE_GENERIC_RAM_O_OPCFG] =
        (2 << $R.PBE_GENERIC_RAM_OPCFG_TXFCMD_S) | (1 << $R.PBE_GENERIC_RAM_OPCFG_SINGLE_S)

        | ((cur_params.$$.ble_chain != $null ? 1 : 0) << $R.PBE_GENERIC_RAM_OPCFG_FS_KEEPON_S)
    $reg16[$R.LRFD_BUFRAM_BASE + $R.PBE_GENERIC_RAM_O_WHITEINIT] = chan | 0x40
    $reg16[$R.LRFD_BUFRAM_BASE + $R.PBE_GENERIC_RAM_O_NESB] = $R.PBE_GENERIC_RAM_NESB_NESBMODE_OFF
    $reg32[$R.LRFDRFE32_BASE + $R.LRFDRFE32_O_ATSTREF] |= $R.LRFDRFE32_ATSTREF_BIAS_M
    if (!tx_chained) {
        RfFreq.program(Channel.getFrequency(chan))
        Common.BusyWait.wait(30)
    }
    RfCtrl.enableImages()
    $R.LRFDDBELL.ICLR0.$$ = 0xffffffff
    $R.LRFDDBELL.IMASK0.$$ = $R.LRFDDBELL_IMASK0_PBE0 | $R.LRFDDBELL_IMASK0_PBE15
    IntrVec.NVIC_enable(e$`LRFD_IRQ0_IRQn`)
    let tries: u32 = 0
    while ($reg16[$R.LRFD_BUFRAM_BASE + $R.PBE_COMMON_RAM_O_MSGBOX] == 0) {
        if (tries++ == 10000) {
            GlobalInterrupts.restore(key)
            printf`CC27xx PBE startup timeout\n`()
            fail()
        }
        Common.BusyWait.wait(1)
    }
    if (!TxPacket_o.write(buf)) {
        GlobalInterrupts.restore(key)
        return
    }
    // Allow PBE to accept OP_TX before its scheduled start event.
    $R.LRFDDBELL.ICLR0.$$ = $R.LRFDDBELL_ICLR0_SYSTIM0
    $R.SYSTIM.CH2CC.$$ = tx_chained ? tx_start : $R.SYSTIM.TIME250N.$$ + 400
    $R.LRFDPBE.API.$$ = $R.PBE_GENERIC_REGDEF_API_OP_TX
    tx_chained = false
    GlobalInterrupts.restore(key)
}

export function waitReady(): void {
    while (true) {
        const key = GlobalInterrupts.disable()
        if (state == State.READY) {
            GlobalInterrupts.restore(key)
            return
        }
        Idle.exec()
        GlobalInterrupts.restore(key)
    }
}

export function LRFD_IRQ0_isr$$(): void {
    const mis = $R.LRFDDBELL.MIS0.$$
    $R.LRFDDBELL.ICLR0.$$ = mis
    IntrVec.NVIC_clear(e$`LRFD_IRQ0_IRQn`)
    if (mis & $R.LRFDDBELL_IMASK0_PBE15) {
        printf`CC27xx radio error %04x, channel=%d, state=%d\n`(
            $reg16[$R.LRFD_BUFRAM_BASE + $R.PBE_COMMON_RAM_O_ENDCAUSE], tx_channel, state)
        fail()
    }
    if (state == State.RX) {

        if (mis & EVENT_RX_OK) {
            rx_end_time = nowTimeUs()
            rx_ok_ticks = $R.SYSTIM.TIME250N.$$
            tx_start = rx_ok_ticks + TX_CHAIN_DELAY_US * 4
            if (RfFifo.readPkt(cur_rx_buf, rx_connected, CryptoExchange_o.rxEncrypted()) == 0) {
                cur_rx_buf = $null
            }
        } else if (mis & EVENT_TIMEOUT) {
            rx_timeout = true
        } else {
            return
        }

        $R.LRFDDBELL.IMASK0.$$ = 0
        state = State.READY
        if (!rx_timeout && cur_rx_buf != $null && CryptoExchange_o.rxEncrypted()) {
            CryptoExchange_o.deferRx()
            startTx(tx_channel)
            return
        }
        if (!rx_timeout && cur_rx_buf != $null && cur_params.$$.ble_chain != $null) {
            const reply = cur_params.$$.ble_chain(cur_rx_buf)
            if (reply != $null) {
                tx_chained = true
                prepareTx(reply)
                startTx(tx_channel)
                return
            }
        }
    } else if (state == State.TX) {
        if (!(mis & $R.LRFDDBELL_IMASK0_PBE0)) return

        $R.LRFDDBELL.IMASK0.$$ = 0
        state = State.READY
        if (CryptoExchange_o.completeTx()) return
        if (cur_params.$$.ble_exch_buf != $null) {
            startRx(cur_params.$$.ble_exch_buf, tx_channel, cur_params.$$.ble_exch_end_ms)
            return
        }
    } else {
        return
    }
    if (handler != $null) handler()
}
export function disable(): void {
    const key = GlobalInterrupts.disable()
    Rtc.disableAux()
    pause_handler = $null
    TxPacket_o.cancel()
    tx_chained = false
    // Controller.start()/stop() may shut down an already-off radio.
    // Avoid touching unclocked LRFD registers or restoring an unsaved IPEAK.
    if (state == State.OFF) {
        GlobalInterrupts.restore(key)
        return
    }
    IntrVec.NVIC_disable(e$`LRFD_IRQ0_IRQn`)
    $R.LRFDDBELL.IMASK0.$$ = 0
    $R.LRFDDBELL.ICLR0.$$ = 0xffffffff
    IntrVec.NVIC_clear(e$`LRFD_IRQ0_IRQn`)
    RfCtrl.disable()
    RfCtrl.disableSynthRefsys()
    setIpeak(old_ipeak)
    RfXtal.disable()
    state = State.OFF
    Idle.setLevel(0)
    GlobalInterrupts.restore(key)
}
export function nowTimeUs(): u32 {
    return Rtc.getRawUsecs()
}
export function getRxBuf(): TL.BufPtr {
    return rx_timeout ? $null : cur_rx_buf
}
export function getRxEndTimeUs(): u32 {
    return rx_end_time
}
export function pause(usecs: u32, h: RadioDriverI.Handler): void {
    pause_handler = h
    Rtc.enableAuxDelay(usecs, $cb(pauseDone))
}
function pauseDone(): void {
    // Controller may wink an LED through Poller/OneShot. Never run that
    // blocking path inside the RTC ISR, where equal-priority IRQs cannot run.
    pause_fiber.$$.post()
}
function pauseFB(_: arg_t): void {
    const h = pause_handler
    pause_handler = $null
    if (h != $null) h()
}

export function startRx(buf: TL.BufPtr, chan: u8, timeout: u16): void {
    if (state != State.READY || buf == $null || chan > 39) fail()
    const key = GlobalInterrupts.disable()
    if (!CryptoExchange_o.configureRx()) {
        GlobalInterrupts.restore(key)
        return
    }
    state = State.RX
    rx_connected = cur_params.$$.ble_acc_adr != 0
    RfCtrl.enableImages()
    tx_channel = chan
    cur_rx_buf = buf
    rx_timeout = false
    rx_end_time = 0
    $reg16[$R.LRFD_BUFRAM_BASE + $R.PBE_GENERIC_RAM_O_OPCFG] =
        (1 << $R.PBE_GENERIC_RAM_OPCFG_RXINCLUDEHDR_S)
        | (1 << $R.PBE_GENERIC_RAM_OPCFG_RXREPEATNOK_S)
        | (1 << $R.PBE_GENERIC_RAM_OPCFG_FS_KEEPON_S)

        | (1 << $R.PBE_GENERIC_RAM_OPCFG_NEXTOP_S)
        | (1 << $R.PBE_GENERIC_RAM_OPCFG_SINGLE_S)
    $reg16[$R.LRFD_BUFRAM_BASE + $R.PBE_GENERIC_RAM_O_WHITEINIT] = chan | 0x40
    $reg16[$R.LRFD_BUFRAM_BASE + $R.PBE_GENERIC_RAM_O_NESB] = $R.PBE_GENERIC_RAM_NESB_NESBMODE_OFF
    $reg16[$R.LRFD_BUFRAM_BASE + $R.PBE_GENERIC_RAM_O_MAXLEN] = 256
    $reg16[$R.LRFD_BUFRAM_BASE + $R.PBE_GENERIC_RAM_O_RXTIMEOUT] = 0
    $reg16[$R.LRFD_BUFRAM_BASE + $R.PBE_GENERIC_RAM_O_FIRSTRXTIMEOUT] = 0
    let dem = $R.LRFDMDM.DEMC1BE1.$$
    dem = (dem & ~$R.LRFDMDM_DEMC1BE1_THRESHOLDB_M) | (0x7f << $R.LRFDMDM_DEMC1BE1_THRESHOLDB_S)
    $R.LRFDMDM.DEMC1BE1.$$ = dem
    $reg32[$R.LRFDRFE32_BASE + $R.LRFDRFE32_O_ATSTREF] |= $R.LRFDRFE32_ATSTREF_BIAS_M
    RfFreq.program(Channel.getFrequency(chan))
    let tries: u32 = 0
    while ($reg16[$R.LRFD_BUFRAM_BASE + $R.PBE_COMMON_RAM_O_MSGBOX] == 0) {
        if (tries++ == 10000) {
            printf`CC27xx RX startup timeout\n`()
            fail()
        }
        Common.BusyWait.wait(1)
    }
    // FIFO ownership and effective size follow the CC23xx profile.
    $R.LRFDDBELL.ICLR0.$$ = 0xffffffff
    $R.LRFDDBELL.IMASK0.$$ = $R.LRFDDBELL_IMASK0_PBE15 | 0x01f5 | (timeout > 0 ? EVENT_TIMEOUT : 0)
    IntrVec.NVIC_clear(e$`LRFD_IRQ0_IRQn`)
    IntrVec.NVIC_enable(e$`LRFD_IRQ0_IRQn`)
    const start = $R.SYSTIM.TIME250N.$$ + 200 // CC23xx: 50 us command lead
    $R.SYSTIM.CH2CC.$$ = start
    if (timeout > 0) $R.SYSTIM.CH3CC.$$ = start + <u32>timeout * 4000
    $R.LRFDPBE.API.$$ = $R.PBE_GENERIC_REGDEF_API_OP_RX
    GlobalInterrupts.restore(key)
}


function cryptoFB(_: arg_t) {
    CryptoExchange_o.completeRx()
}

// ---- TX packet storage ----

class WirePacket extends $vector<u8> { $len = 34 }

// One prepared candidate plus retained ciphertext for link-layer retries.
class TxPacket extends $struct {
    prepared_buf: TL.BufPtr
    prepared_len: u16
    cipher_buf: TL.BufPtr
    cipher_source: TL.BufPtr
    cipher_lo: u32
    cipher_hi: u8
    wire_source: TL.BufPtr
    wire_lo: u32
    wire_hi: u8
    wire: WirePacket
}
interface TxPacket {
    prepare(this: TxPacket, buf: TL.BufFrame): void
    stage(this: TxPacket, buf: TL.BufFrame): bool_t
    take(this: TxPacket): TL.BufFrame
    write(this: TxPacket, buf: TL.BufFrame): bool_t
    cancel(this: TxPacket): void
}

var TxPacket_o: TxPacket

TxPacket.prototype.prepare = function (this: TxPacket, buf: TL.BufFrame): void {
    // A fiber can prepare while a radio interrupt consumes the previous packet.
    const key = GlobalInterrupts.disable()
    const params = Registry.getParams()
    const src = <TL.BufPtr>$$(buf[0])
    if (!params.$$.ble_tx_encrypted) {
        this.cipher_buf = $null
        this.cipher_source = $null
        this.wire_source = $null
    } else if (src[1] != 0) {
        const lo = params.$$.ble_tx_ctr_lo
        const hi = params.$$.ble_tx_ctr_hi
        if (!(this.wire_source == src && this.wire_lo == lo && this.wire_hi == hi)
            && !(this.cipher_source == src && this.cipher_lo == lo && this.cipher_hi == hi)) {
            this.cipher_buf = Link.PacketCrypto.prepareTx(src, lo, hi)
            if (this.cipher_buf == $null) {
                GlobalInterrupts.restore(key)
                fail()
                return
            }
            this.cipher_source = src
            this.cipher_lo = lo
            this.cipher_hi = hi
        }
    }
    this.prepared_len = buf.$len
    this.prepared_buf = src
    GlobalInterrupts.restore(key)
}

TxPacket.prototype.stage = function (this: TxPacket, buf: TL.BufFrame): bool_t {
    const src = <TL.BufPtr>$$(buf[0])
    const lo = cur_params.$$.ble_tx_ctr_lo
    const hi = cur_params.$$.ble_tx_ctr_hi
    if (!(this.wire_source == src && this.wire_lo == lo && this.wire_hi == hi)) {
        if (this.cipher_source != src || this.cipher_lo != lo || this.cipher_hi != hi || this.cipher_buf == $null) {
            printf`TI TX ciphertext not prepared FAIL\n`()
            fail()
            return false
        }
        Mem.cpy(this.wire.$ptr(), this.cipher_buf, 3 + this.cipher_buf[1])
        this.wire_source = src
        this.wire_lo = lo
        this.wire_hi = hi
    }
    // CCM excludes SN/NESN/MD from AAD.
    this.wire[0] = buf[0]
    return true
}

TxPacket.prototype.take = function (this: TxPacket): TL.BufFrame {
    if (this.prepared_buf == $null) {
        printf`RadioDriver TX not prepared FAIL\n`()
        fail()
        return $null
    }
    const buf = this.prepared_buf.$frame(this.prepared_len)
    this.prepared_buf = $null
    return buf
}

TxPacket.prototype.cancel = function (this: TxPacket): void {
    this.prepared_buf = $null
}

TxPacket.prototype.write = function (this: TxPacket, buf: TL.BufFrame): bool_t {
    if (CryptoExchange_o.txEncrypted() && buf[1] != 0) {
        if (!this.stage(buf)) return false
        RfFifo.writePkt(this.wire.$frame(0, 3 + this.wire[1]), true)
    } else {
        RfFifo.writePkt(buf, cur_params.$$.ble_acc_adr != 0)
    }
    return true
}

// ---- Deferred crypto exchange ----

class EmptyReply extends $vector<u8> { $len = 3 }

class CryptoExchange extends $struct {
    empty_reply: EmptyReply
    reply_buf: TL.BufPtr
    reply_len: u16
    last_tx_flags: u8
    ack_pending: bool_t
    ack_flags: u8
    pending: volatile_t<bool_t>
    rx_lo: u32
    rx_hi: u8
    rx_encrypted: bool_t
    tx_encrypted: bool_t
}
interface CryptoExchange {
    configureRx(this: CryptoExchange): bool_t
    rxEncrypted(this: CryptoExchange): bool_t
    txEncrypted(this: CryptoExchange): bool_t
    beginTx(this: CryptoExchange, buf: TL.BufFrame): void
    deferRx(this: CryptoExchange): void
    completeTx(this: CryptoExchange): bool_t
    completeRx(this: CryptoExchange): void
}

var CryptoExchange_o: CryptoExchange

CryptoExchange.prototype.configureRx = function (this: CryptoExchange): bool_t {
    if (this.pending) {
        printf`TI RX buffer still owned by crypto FAIL\n`()
        fail()
        return false
    }
    this.rx_encrypted = cur_params.$$.ble_rx_encrypted
    if (!this.rx_encrypted) {
        this.reply_buf = $null
        this.ack_pending = false
    }
    // Profiles reset each event; pending ACKs must survive RX timeouts.
    cur_params.$$.ble_rx_ack_pending = this.ack_pending
    return true
}

CryptoExchange.prototype.rxEncrypted = function (this: CryptoExchange): bool_t {
    return this.rx_encrypted
}

CryptoExchange.prototype.txEncrypted = function (this: CryptoExchange): bool_t {
    return this.tx_encrypted
}

CryptoExchange.prototype.beginTx = function (this: CryptoExchange, buf: TL.BufFrame): void {
    this.tx_encrypted = cur_params.$$.ble_tx_encrypted
    this.last_tx_flags = buf[0]
}

CryptoExchange.prototype.deferRx = function (this: CryptoExchange): void {
    this.rx_lo = cur_params.$$.ble_rx_ctr_lo
    this.rx_hi = cur_params.$$.ble_rx_ctr_hi
    // A retry uses the last authenticated RX counter.
    if (cur_rx_buf[1] != 0 && (cur_rx_buf[0] & 0x08) != cur_params.$$.ble_rx_next_sn
        && (this.rx_lo != 0 || this.rx_hi != 0)) {
        if (this.rx_lo == 0) this.rx_hi -= 1
        this.rx_lo -= 1
    }
    this.pending = true
    this.rx_encrypted = false
    tx_chained = true
    if (this.reply_buf != $null) {
        // This reply was selected and encrypted after the previous event.
        prepareTx(this.reply_buf.$frame(this.reply_len))
    } else {
        // Do not acknowledge this RX until its MIC has been verified.
        // Reuse the old TX SN: the controller has not selected a new PDU.
        this.empty_reply[0] = 0x01 | (this.last_tx_flags & 0x08) | (cur_params.$$.ble_rx_next_sn >> 1)
        this.empty_reply[1] = 0
        this.empty_reply[2] = 0
        prepareTx(this.empty_reply.$frame())
    }
}

CryptoExchange.prototype.completeTx = function (this: CryptoExchange): bool_t {
    if (this.tx_encrypted) {
        Link.PacketCrypto.completeTx()
        this.tx_encrypted = false
    }
    if (this.ack_pending && (this.last_tx_flags & 0x04) == this.ack_flags) {
        this.ack_pending = false
        cur_params.$$.ble_rx_ack_pending = false
    }
    if (this.pending) {
        $R.LRFDDBELL.IMASK0.$$ = 0
        state = State.READY
        crypto_fiber.$$.post()
        return true
    }
    return false
}

// Own cur_rx_buf until authentication and the controller callback have finished.
// The next event is scheduled only after this fiber releases that ownership.
CryptoExchange.prototype.completeRx = function (this: CryptoExchange): void {
    if (!this.pending) return
    Link.PacketCrypto.prepareRx(cur_rx_buf, this.rx_lo, this.rx_hi)
    const plain = Link.PacketCrypto.completeRx()
    if (plain == $null) {
        printf`TI deferred RX MIC verification FAIL\n`()
        fail()
        return
    }
    if (plain != cur_rx_buf) Mem.cpy(cur_rx_buf, plain, 3 + plain[1])
    this.reply_buf = $null
    if (cur_params.$$.ble_chain != $null) {
        const tx = cur_params.$$.ble_chain(cur_rx_buf)
        if (tx != $null) {
            prepareTx(tx)
            if (cur_params.$$.ble_tx_encrypted && tx[1] != 0 && !TxPacket_o.stage(tx)) return
            this.reply_buf = <TL.BufPtr>$$(tx[0])
            this.reply_len = tx.$len
            this.ack_flags = tx[0] & 0x04
            this.ack_pending = (this.last_tx_flags & 0x04) != this.ack_flags
            cur_params.$$.ble_rx_ack_pending = this.ack_pending
        }
    }
    this.pending = false
    if (handler != $null) handler()
}
