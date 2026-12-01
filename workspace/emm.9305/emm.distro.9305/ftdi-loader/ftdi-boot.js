const koffi = require('koffi')

const dll = koffi.load('C:/Windows/System32/ftd2xx.dll')

const open = dll.func(
    'uint32_t __stdcall FT_OpenEx(str serial, uint32_t flags, _Out_ void **handle)'
)

const close = dll.func(
    'uint32_t __stdcall FT_Close(void *handle)'
)

const setBitMode = dll.func(
    'uint32_t __stdcall FT_SetBitMode(void *handle, uint8_t mask, uint8_t mode)'
)

const write = dll.func(
    'uint32_t __stdcall FT_Write(void *handle, void *buf, uint32_t len, _Out_ uint32_t *written)'
)

function check(status) {
    if (status !== 0) {
        throw new Error(`D2XX error: ${status}`)
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
}

function send(h, bytes) {
    const buf = Buffer.from(bytes)
    const written = [0]
    check(write(h, buf, buf.length, written))
    if (written[0] !== buf.length) {
        throw new Error('Incomplete write')
    }
}

async function init(serial) {
    const handle = [null]
    check(open(serial, 1, handle))
    const h = handle[0]
    check(setBitMode(h, 0, 0))
    await sleep(100)
    check(setBitMode(h, 0, 2))
    await sleep(100)
    send(h, [0x8A, 0x97, 0x8D, 0x85])
    return h
}

async function main() {
    const a = await init('FT73QA9JA')
    const b = await init('FT73QA9JB')
    try {
        // AD0, AD1, AD3, AD6 outputs
        // CSN high, ENABLE low
        send(a, [0x80, 0x08, 0x4B])
        send(b, [0x80, 0x00, 0x01])
        send(b, [0x86, 0xE7, 0x03])
        console.log('ENABLE low')
        await sleep(100)
        console.log('Starting 30 kHz clock')
        send(b, [0x8F, 0xA5, 0x0E])
        await sleep(100)
        console.log('ENABLE high')
        send(a, [0x80, 0x48, 0x4B])
        await sleep(1100)
        console.log('Clock complete')
        await sleep(1000)
        // Return target to reset before cleanup
        send(a, [0x80, 0x08, 0x4B])
        await sleep(100)
    } finally {
        check(setBitMode(b, 0, 0))
        check(setBitMode(a, 0, 0))
        check(close(b))
        check(close(a))
    }
    console.log('Done')
}

main().catch(console.error)