import '@$$emscript'
export const $U = $declare('MODULE', SchemaI)

import * as Mem from '@em.utils/Mem.em'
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

const CRC32_XOR: u32 = 0xffffffff
const CRC32_POLY: u32 = 0xedb88320

var byte_count: u32 = 0
var crc_state: u32 = CRC32_XOR
var receiving: bool_t = false

export function resetTransfer() {
    byte_count = 0
    crc_state = CRC32_XOR
    receiving = false
}

export function Data_writeCommand(data: Data_T) {
    const len = data.$len
    if (!receiving || len == 0 || len > 0xffffffff - byte_count) {
        receiving = false
        return
    }
    let crc = crc_state
    for (const i of $range(len)) {
        crc ^= data[i]
        for (const bit of $range(8)) {
            crc = (crc >> 1) ^ ((crc & 1) ? CRC32_POLY : 0)
        }
    }
    crc_state = crc
    byte_count += len
}

export function reportTransfer(access_address: u32) {
    printf`BlueJoule-OTA transfer count=%d crc=%08x aa=%08x\n`(byte_count, crc_state ^ CRC32_XOR, access_address)
}

export function Status_read(obuf: TL.BufPtr): u8 {
    Mem.pack32($$(obuf[0]), byte_count)
    Mem.pack32($$(obuf[4]), crc_state ^ CRC32_XOR)
    return $sizeof<Status_T>()
}

export function Start_write(_ibuf: TL.BufPtr) {
    resetTransfer()
    receiving = true
}
