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

const read = dll.func(
    'uint32_t __stdcall FT_Read(void *handle, void *buf, uint32_t len, _Out_ uint32_t *received)'
)

function check(status) {
    if (status !== 0) {
        throw new Error(`D2XX error: ${status}`)
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
}

function hex(bytes) {
    return Buffer.from(bytes).toString('hex').match(/../g)?.join(' ') || ''
}

function send(h, bytes) {
    const buf = Buffer.from(bytes)
    const written = [0]
    check(write(h, buf, buf.length, written))
    if (written[0] !== buf.length) {
        throw new Error('Incomplete write')
    }
}

function receive(h, len) {
    const buf = Buffer.alloc(len)
    const received = [0]
    check(read(h, buf, len, received))
    if (received[0] !== len) {
        throw new Error('Incomplete read')
    }
    return buf
}

async function init(serial) {
    const handle = [null]
    check(open(serial, 1, handle))
    const h = handle[0]
    try {
        check(setTimeouts(h, 1000, 2000))
        check(setBitMode(h, 0, 0))
        await sleep(100)
        check(setBitMode(h, 0, 2))
        await sleep(100)
        send(h, [0x8A, 0x97, 0x8D, 0x85])
        return h
    } catch (err) {
        close(h)
        throw err
    }
}

function pins(h, value, outputs = 0x4B) {
    send(h, [0x80, value, outputs])
}

function readPins(h) {
    send(h, [0x81, 0x87])
    return receive(h, 1)[0]
}

function ready(h) {
    return Boolean(readPins(h) & 0x10)
}

async function waitReady(h) {
    const deadline = Date.now() + 2000
    while (!ready(h)) {
        if (Date.now() >= deadline) {
            throw new Error('RDY timeout')
        }
        await sleep(1)
    }
}

function exchange(h, byte) {
    send(h, [0x31, 0x00, 0x00, byte, 0x87])
    return receive(h, 1)[0]
}

async function boot(a, b, startupOnly, outputs) {
    pins(a, 0x48, outputs)
    send(a, [0x86, 0x2B, 0x01])
    if (startupOnly) {
        if (readPins(a) & 0x40) {
            throw new Error('ENABLE is high. Hold BEN before starting the script.')
        }
        console.log('Keep holding BEN for 10 seconds')
        await sleep(10000)
    }
    send(b, [0x80, 0x00, 0x01])
    send(b, [0x86, 0xE7, 0x03])
    await sleep(100)
    console.log('Starting 30 kHz clock for 2 seconds')
    send(b, [0x8F, 0x4B, 0x1D])
    const clockStarted = performance.now()
    await sleep(50)
    if (startupOnly) {
        console.log('Release BEN now')
        const deadline = clockStarted + 1500
        while (!(readPins(a) & 0x40)) {
            if (performance.now() >= deadline) {
                throw new Error('ENABLE did not rise in time. Check the ENABLE sense wire and BEN.')
            }
            await sleep(5)
        }
        console.log('ENABLE high detected')
        await sleep(150)
        return clockStarted + 2100
    }
    console.log('ENABLE low')
    pins(a, 0x08)
    await sleep(100)
    console.log('ENABLE high')
    pins(a, 0x48)
    await sleep(2100)
    send(b, [0x80, 0x00, 0x00])
    console.log('GPIO5 released')
    await sleep(50)
}

async function readEvent(h, outputs) {
    pins(h, 0x40, outputs)
    try {
        await sleep(1)
        await waitReady(h)
        const sts1 = exchange(h, 0x81)
        await waitReady(h)
        const sts2 = exchange(h, 0x00)
        console.log('Read header:', hex([sts1, sts2]))
        if (sts1 !== 0xC0) {
            throw new Error('Unexpected SPI read status')
        }
        const data = []
        for (let i = 0; i < sts2; i++) {
            await waitReady(h)
            data.push(exchange(h, 0x00))
        }
        console.log('Received:', hex(data))
        return Buffer.from(data)
    } finally {
        pins(h, 0x48, outputs)
    }
}

async function writeCommand(h, data) {
    pins(h, 0x40)
    try {
        await sleep(1)
        await waitReady(h)
        const sts1 = exchange(h, 0x42)
        await waitReady(h)
        const sts2 = exchange(h, 0x00)
        console.log('Write header:', hex([sts1, sts2]))
        if (sts1 !== 0xC0) {
            throw new Error('Unexpected SPI write status')
        }
        if (sts2 < data.length) {
            throw new Error('Insufficient RX FIFO space')
        }
        for (const byte of data) {
            await waitReady(h)
            exchange(h, byte)
        }
        console.log('Sent:', hex(data))
    } finally {
        pins(h, 0x48)
    }
}

async function readPacket(h) {
    let event = Buffer.alloc(0)
    const deadline = Date.now() + 5000
    while (event.length < 3 || event.length < event[2] + 3) {
        if (Date.now() >= deadline) {
            throw new Error('HCI event timeout')
        }
        await waitReady(h)
        event = Buffer.concat([event, await readEvent(h)])
        if (event.length > 0 && event[0] !== 0x04) {
            throw new Error('Unexpected HCI packet type')
        }
        await sleep(10)
    }
    console.log('Complete event:', hex(event))
    return event
}

async function readProductInfo(h) {
    console.log('Reading product information')
    await writeCommand(h, [0x01, 0x01, 0xFC, 0x00])
    const event = await readPacket(h)
    if (event.length < 7 || event[1] !== 0x0E ||
        event[4] !== 0x01 || event[5] !== 0xFC) {
        throw new Error('Unexpected HCI response')
    }
    console.log('HCI status:', hex([event[6]]))
    if (event[6] !== 0) {
        throw new Error('HCI command failed')
    }
    console.log('Product info:', hex(event.subarray(7)))
}

function cleanup(h) {
    if (!h) return
    setBitMode(h, 0, 0)
    close(h)
}

async function main() {
    const startupOnly = process.argv.includes('--startup-only')
    // In the BEN test AD6 senses ENABLE and the SPI outputs stay enabled.
    const outputs = startupOnly ? 0x0B : 0x4B
    let a
    let b
    let releaseClockAt
    try {
        a = await init('FT73QA9JA')
        b = await init('FT73QA9JB')
        releaseClockAt = await boot(a, b, startupOnly, outputs)
        if (!startupOnly) {
            console.log('RDY before CSN:', ready(a))
        }
        const event = await readEvent(a, outputs)
        if (!event.equals(Buffer.from([0x04, 0xFF, 0x01, 0x03]))) {
            throw new Error('Configuration Mode entry not confirmed')
        }
        console.log('Configuration Mode confirmed')
        if (!startupOnly) {
            await readProductInfo(a)
        }
    } finally {
        try {
            if (releaseClockAt !== undefined) {
                await sleep(Math.max(0, releaseClockAt - performance.now()))
                send(b, [0x80, 0x00, 0x00])
                console.log('GPIO5 released')
            }
            if (a && !startupOnly) {
                pins(a, 0x08)
                await sleep(100)
            }
        } finally {
            cleanup(b)
            cleanup(a)
        }
    }
    console.log('Done')
}

main().catch(err => {
    console.error(err)
    process.exitCode = 1
})
