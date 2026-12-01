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

const setTimeouts = dll.func(
    'uint32_t __stdcall FT_SetTimeouts(void *handle, uint32_t readMs, uint32_t writeMs)'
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

async function main() {
    const handle = [null]
    check(open('FT73QA9JA', 1, handle))
    const h = handle[0]
    try {
        check(setTimeouts(h, 2000, 2000))
        check(setBitMode(h, 0, 0))
        await sleep(100)
        check(setBitMode(h, 0, 2))
        await sleep(100)
        send(h, [0x8A, 0x97, 0x8D, 0x85])
        send(h, [0x80, 0x00, 0x4B])
        await sleep(500)
        for (const [bit, name] of [
            [0, 'SCK'],
            [1, 'MOSI'],
            [3, 'CSN'],
            [6, 'ENABLE']
        ]) {
            console.log(`Pulsing AD${bit}: ${name}`)
            send(h, [0x80, 1 << bit, 0x4B])
            await sleep(500)
            send(h, [0x80, 0x00, 0x4B])
            await sleep(500)
        }
    } finally {
        check(setBitMode(h, 0, 0))
        check(close(h))
    }
    console.log('Done')
}

main().catch(console.error)