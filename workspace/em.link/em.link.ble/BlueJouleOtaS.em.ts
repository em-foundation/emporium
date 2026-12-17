import '@$$emscript'
export const $U = $declare('MODULE', SchemaI)

import * as SchemaI from '@em.link/SchemaI.em'
import * as TL from '@em.link/Types.em'

export const $S_name = 'BlueJoule-OTA'
export const $S_uuid = '0000b200-0000-1000-8000-00805f9b34fb'

export type Start_T = void
export const Start_uuid = '0000b201-0000-1000-8000-00805f9b34fb'

export type Data_T = frame_t<u8>
export const Data_uuid = '0000b202-0000-1000-8000-00805f9b34fb'
export const Data_writeWithoutResponse = true

export type Status_T = vec_t<u8, 8>
export const Status_uuid = '0000b203-0000-1000-8000-00805f9b34fb'

export namespace em$meta { }

//>> ---- em$targ ---- <<//

export function Status_read(obuf: TL.BufPtr): u8 {
    const len = $sizeof<Status_T>()
    for (const i of $range(len)) {
        obuf[i] = 0
    }
    return len
}

export function Start_write(_ibuf: TL.BufPtr) {
    // Discovery milestone stub.
}
