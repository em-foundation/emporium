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

function check(status, op) {
    if (status !== 0) {
        throw new Error(`${op}: D2XX error ${status}`)
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
}

function send(dev, bytes) {
    const buf = Buffer.from(bytes)
    const written = [0]
    console.log(dev.serial, 'Writing:', buf.toString('hex'))
    check(write(dev.h, buf, buf.length, written), `${dev.serial} FT_Write`)
    console.log(dev.serial, 'Written:', written[0])
    if (written[0] !== buf.length) {
        throw new Error(`${dev.serial}: incomplete write`)
    }
}

async function init(serial) {
    const handle = [null]
    console.log(serial, 'Opening')
    check(open(serial, 1, handle), `${serial} FT_OpenEx`)
    const dev = { serial, h: handle[0] }
    try {
        check(setTimeouts(dev.h, 2000, 2000), `${serial} FT_SetTimeouts`)
        console.log(serial, 'Resetting bit mode')
        check(setBitMode(dev.h, 0, 0), `${serial} Reset`)
        await sleep(100)
        console.log(serial, 'Enabling MPSSE')
        check(setBitMode(dev.h, 0, 2), `${serial} MPSSE`)
        await sleep(100)
        console.log(serial, 'Configuring MPSSE')
        send(dev, [0x8A, 0x97, 0x8D, 0x85])
        console.log(serial, 'Ready')
        return dev
    } catch (err) {
        close(dev.h)
        throw err
    }
}

function enable(dev, state) {
    send(dev, [0x80, state ? 0x40 : 0x00, 0x40])
}

function cleanup(dev) {
    if (!dev) return
    console.log(dev.serial, 'Resetting')
    setBitMode(dev.h, 0, 0)
    console.log(dev.serial, 'Closing')
    close(dev.h)
}

async function main() {
    let a
    let b
    try {
        a = await init('FT73QA9JA')
        b = await init('FT73QA9JB')
        enable(a, true)
        send(b, [0x80, 0x00, 0x01])
        send(b, [0x86, 0xE7, 0x03])
        console.log('Starting 30 kHz clock')
        send(b, [0x8F, 0xFF, 0xFF])
        await sleep(500)
        console.log('ENABLE low')
        enable(a, false)
        await sleep(100)
        console.log('ENABLE high')
        enable(a, true)
        await sleep(18000)
    } finally {
        cleanup(b)
        cleanup(a)
    }
    console.log('Done')
}

main().catch(err => {
    console.error(err)
    process.exitCode = 1
})