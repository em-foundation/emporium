import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as AlarmMgr from '@em.utils/AlarmMgr.em'
import * as BoardController from '@em.utils/BoardController.em'
import * as BusyWait from '@em.utils/BusyWait.em'
import * as ButtonT from '@em.utils/ButtonT.em'
import * as Common from '@em.mcu/Common.em'
import * as Console from '@em.lang/Console.em'
import * as ConsoleUart2 from '@ren.mcu.da1453x/ConsoleUart2.em'
import * as Debug from '@em.lang/Debug.em'
import * as EdgeT from '@ren.mcu.da1453x/EdgeT.em'
import * as ExtFlashDisabler from '@ren.mcu.da1453x/ExtFlashDisabler.em'
import * as GpioT from '@ren.mcu.da1453x/GpioT.em'
import * as Idle from '@ren.mcu.da1453x/Idle.em'
import * as LedT from '@em.utils/LedT.em'
import * as Mcu from '@ren.mcu.da1453x/Mcu.em'
import * as OneShot from '@ren.mcu.da1453x/OneShotTimer0.em'
import * as Poller from '@em.mcu/Poller.em'
import * as Rtc from '@ren.mcu.da1453x/Rtc.em'
import * as Uptimer from '@em.utils/UptimerRtc.em'
import * as GlobalInterrupts from '@em.arch.arm/GlobalInterrupts.em'
import * as UsCounter from '@em.arch.arm/UsCounterSystick.em'

export { OneShot }

export const AppBut = $clone(ButtonT)
export const AppButEdge = $clone(EdgeT)
export const AppButPin = $clone(GpioT)
export const AppLed = $clone(LedT)
export const AppLedPin = $clone(GpioT)
export const AppOutPin = $clone(GpioT)
export const DbgA = $clone(GpioT)
export const DbgB = $clone(GpioT)
export const DbgC = $clone(GpioT)
export const DbgD = $clone(GpioT)
const FlashCsPin = $clone(GpioT)
const FlashClkPin = $clone(GpioT)
const FlashPicoPin = $clone(GpioT)
export const SysLed = $clone(LedT)
export const SysLedPin = $clone(GpioT)

const BRD_DEFAULTS = {
    activeLowLeds: false,
    pins: {
        appBut: <i16>-1,
        appLed: <i16>-1,
        appOut: <i16>-1,
        extFlashCS: <i16>-1,
        extFlashCLK: <i16>-1,
        extFlashPICO: <i16>-1,
        sysDbgA: <i16>-1,
        sysDbgB: <i16>-1,
        sysDbgC: <i16>-1,
        sysDbgD: <i16>-1,
        sysLed: <i16>-1,
    },
}

export function em$configure(): void {
    if ($isbare()) return
    const board = $board(BRD_DEFAULTS)
    const { appBut, appLed, appOut, extFlashCS, extFlashCLK, extFlashPICO, sysDbgA, sysDbgB, sysDbgC, sysDbgD, sysLed } = board.pins
    if ([appBut, appLed, appOut, extFlashCS, extFlashCLK, extFlashPICO, sysDbgA, sysDbgB, sysDbgC, sysDbgD, sysLed].some(pin => pin < 0 || pin > 11)) {
        throw new Error('BoardC requires the button, LED, console, flash, and debug pins in port 0')
    }
    $using(BoardController)
    $using(Console)
    AppBut.Edge.$$dlg = AppButEdge
    AppButEdge.Pin.$$dlg = AppButPin
    AppButEdge.pin_num.$$val = AppButPin.pin_num.$$val = appBut
    AppButEdge.channel.$$val = 0
    AppLed.Pin.$$dlg = AppLedPin
    AppLed.active_low.$$val = board.activeLowLeds
    AppLedPin.pin_num.$$val = appLed
    AppOutPin.pin_num.$$val = appOut
    BoardController.Led.$$dlg = SysLed
    BoardController.ready_delay_usecs.$$val = 1_000_000
    DbgA.pin_num.$$val = sysDbgA
    Debug.DbgA.$$dlg = DbgA
    DbgB.pin_num.$$val = sysDbgB
    Debug.DbgB.$$dlg = DbgB
    DbgC.pin_num.$$val = sysDbgC
    Debug.DbgC.$$dlg = DbgC
    DbgD.pin_num.$$val = sysDbgD
    Debug.DbgD.$$dlg = DbgD
    SysLed.Pin.$$dlg = SysLedPin
    SysLed.active_low.$$val = board.activeLowLeds
    SysLedPin.pin_num.$$val = sysLed
    BusyWait.scalar.$$val = 2
    Common.BusyWait.$$dlg = BusyWait
    Common.GlobalInterrupts.$$dlg = GlobalInterrupts
    Common.Idle.$$dlg = Idle
    Common.Uptimer.$$dlg = Uptimer
    Common.UsCounter.$$dlg = UsCounter
    UsCounter.MHZ_P.$$val = 16
    AlarmMgr.Rtc.$$dlg = Rtc
    Uptimer.Rtc.$$dlg = Rtc
    Poller.OneShot.$$dlg = OneShot
    Common.Mcu.$$dlg = Mcu
    FlashCsPin.pin_num.$$val = extFlashCS
    FlashClkPin.pin_num.$$val = extFlashCLK
    FlashPicoPin.pin_num.$$val = extFlashPICO
    ExtFlashDisabler.ChipSelect.$$dlg = FlashCsPin
    ExtFlashDisabler.CLK.$$dlg = FlashClkPin
    ExtFlashDisabler.PICO.$$dlg = FlashPicoPin
    Common.ConsoleUart.$$dlg = ConsoleUart2
    ConsoleUart2.TxPin.$$dlg = AppOutPin
}
