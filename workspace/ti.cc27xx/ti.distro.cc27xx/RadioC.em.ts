import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as Controller from '@em.link.ble/Controller.em'
import * as Smp from '@em.link.ble/Smp.em'
import * as PacketCrypto from '@ti.radio.cc27xx/PacketCrypto.em'
import * as RadioDriver from '@ti.radio.cc27xx/RadioDriver.em'

export { PacketCrypto, RadioDriver }

export function em$configure() {
    Controller.hfclk_guard_us.$$val = 800
    Controller.public_key_chaining.$$val = false
    Smp.ecdh_busywait_test.$$val = false // use the existing software P256 provider
}
