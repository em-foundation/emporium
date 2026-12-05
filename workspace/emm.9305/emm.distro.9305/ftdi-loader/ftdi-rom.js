const koffi = require('koffi')
const { crc32 } = require('node:zlib')
const { loadImage } = require('./ftdi-image')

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

function pins(h, value) {
    send(h, [0x80, value, 0x4B])
}

function ready(h) {
    send(h, [0x81, 0x87])
    return Boolean(receive(h, 1)[0] & 0x10)
}

async function waitReady(h, deadline = performance.now() + 2000) {
    while (performance.now() < deadline) {
        if (ready(h)) return
        await sleep(1)
    }
    throw new Error('RDY timeout')
}

function exchange(h, byte) {
    send(h, [0x31, 0x00, 0x00, byte, 0x87])
    return receive(h, 1)[0]
}

async function boot(a, b) {
    pins(a, 0x48)
    send(a, [0x86, 0x2B, 0x01])
    send(b, [0x80, 0x00, 0x01])
    send(b, [0x86, 0xE7, 0x03])
    await sleep(100)
    console.log('Starting 30 kHz clock')
    send(b, [0x8F, 0xC1, 0x01])
    await sleep(50)
    console.log('ENABLE low')
    pins(a, 0x08)
    await sleep(10)
    console.log('ENABLE high')
    pins(a, 0x48)
    await sleep(100)
    send(b, [0x80, 0x00, 0x00])
    console.log('GPIO5 released')
    await sleep(50)
}

// Keep the boot and startup SPI sequence from ftdi-spi.js.
const SPI_READ = 0x81
const SPI_WRITE = 0x42
const FIFO_SIZE = 16
const CONFIGURATION_MODE_ENTERED = Buffer.from([0x04, 0xFF, 0x01, 0x03])
const READ_PRODUCT_INFORMATION = 0xFC01
const CALCULATE_CRC32 = 0xFC4E
const NVM_WRITE_AT_ADDRESS = 0xFD03
const NVM_ERASE_PAGE = 0xFD07
const NVM_GET_LOCK_PAGE = 0xFD08
const NVM_MAIN_AREA = 0x00
const WRITE_BLOCK_SIZE = 64

async function spiTransaction(h, control, writeData, deadline) {
    pins(h, 0x40)
    try {
        await sleep(1)
        await waitReady(h, deadline)
        const sts1 = exchange(h, control)
        await waitReady(h, deadline)
        const count = exchange(h, 0x00)
        const reading = control === SPI_READ
        const operation = reading ? 'Read' : 'Write'
        if (deadline === undefined) console.log(`${operation} SPI header:`, hex([sts1, count]))
        if (sts1 !== 0xC0) {
            throw new Error(`${operation} SPI status 0x${hex([sts1])}, expected 0xc0`)
        }
        if (count > FIFO_SIZE) {
            throw new Error(`${operation} SPI FIFO count ${count} exceeds ${FIFO_SIZE}`)
        }
        const data = reading ? Buffer.alloc(count) : writeData.subarray(0, count)
        for (let i = 0; i < data.length; i++) {
            await waitReady(h, deadline)
            const received = exchange(h, reading ? 0x00 : data[i])
            if (reading) data[i] = received
        }
        return reading ? data : data.length
    } finally {
        pins(h, 0x48)
    }
}

async function readHciEvent(h) {
    const deadline = performance.now() + 5000
    let event = Buffer.alloc(0)
    while (event.length < 3 || event.length < 3 + event[2]) {
        await waitReady(h, deadline)
        const data = await spiTransaction(h, SPI_READ, undefined, deadline)
        if (data.length === 0) {
            await sleep(1)
            continue
        }
        event = Buffer.concat([event, data])
        if (event[0] !== 0x04) {
            throw new Error(`Unexpected HCI packet type 0x${hex(event.subarray(0, 1))}`)
        }
    }
    if (event.length !== 3 + event[2]) {
        throw new Error(`Unexpected bytes after HCI event: ${hex(event)}`)
    }
    return event
}

async function romCommand(h, opcode, parameters, operation, verbose = false) {
    const command = Buffer.alloc(4 + parameters.length)
    command[0] = 0x01
    command.writeUInt16LE(opcode, 1)
    command[3] = parameters.length
    parameters.copy(command, 4)
    const deadline = performance.now() + 10000
    let sent = 0
    while (sent < command.length) {
        const written = await spiTransaction(h, SPI_WRITE, command.subarray(sent), deadline)
        sent += written
        if (written === 0) await sleep(1)
    }
    if (verbose) console.log('HCI command:', hex(command))
    const event = await readHciEvent(h)
    if (verbose) console.log('HCI event:', hex(event))
    if (event.length < 7 || event[1] !== 0x0E || event.readUInt16LE(4) !== opcode) {
        throw new Error(`${operation}: unexpected HCI Command Complete: ${hex(event)}`)
    }
    const status = event[6]
    if (status !== 0) {
        throw new Error(`${operation} failed with status 0x${hex([status])}`)
    }
    return event.subarray(7)
}

async function readProductInformation(h) {
    const info = await romCommand(h, READ_PRODUCT_INFORMATION, Buffer.alloc(0), 'Read Product Information', true)
    if (info.length === 0) {
        throw new Error('Read Product Information returned an empty payload')
    }
    console.log('Read Product Information status: 00')
    console.log('Product information:', hex(info))
}

function hex32(value) {
    return `0x${value.toString(16).padStart(8, '0')}`
}

async function flashCrc(h, { page, address, data }) {
    const parameters = Buffer.alloc(8)
    parameters.writeUInt32LE(address, 0)
    parameters.writeUInt32LE(address + data.length, 4)
    const response = await romCommand(h, CALCULATE_CRC32, parameters, `Read CRC for page ${page}`)
    if (response.length !== 4) throw new Error(`Page ${page}: expected a four-byte CRC`)
    return response.readUInt32LE()
}

async function programImage(h, image) {
    const pending = []
    for (const page of image.pages) {
        if (await flashCrc(h, page) !== crc32(page.data)) pending.push(page)
    }
    if (!pending.length) {
        console.log('All image pages already match. Verified by CRC32')
        return
    }
    for (const { page } of pending) {
        const lock = await romCommand(h, NVM_GET_LOCK_PAGE, Buffer.from([NVM_MAIN_AREA, page]), `Check lock for page ${page}`)
        if (lock.length !== 1 || lock[0] !== 0) throw new Error(`Main flash page ${page} is locked or lock status is unknown`)
    }
    for (const { page } of pending) {
        console.log(`Erasing main flash page ${page}`)
        await romCommand(h, NVM_ERASE_PAGE, Buffer.from([NVM_MAIN_AREA, page]), `Erase page ${page}`)
    }
    // Write the boot page last so a partial load cannot activate its new entry.
    for (const { page, address, data } of pending.toReversed()) {
        console.log(`Writing main flash page ${page}`)
        for (let offset = 0; offset < data.length; offset += WRITE_BLOCK_SIZE) {
            const block = data.subarray(offset, offset + WRITE_BLOCK_SIZE)
            if (block.every(byte => byte === 0xFF)) continue
            const parameters = Buffer.alloc(4 + block.length)
            parameters.writeUInt32LE(address + offset)
            block.copy(parameters, 4)
            await romCommand(h, NVM_WRITE_AT_ADDRESS, parameters, `Write at ${hex32(address + offset)}`)
        }
    }
    for (const page of image.pages) {
        const actual = await flashCrc(h, page)
        const expected = crc32(page.data)
        if (actual !== expected) {
            throw new Error(`Page ${page.page} CRC mismatch: device ${hex32(actual)}, expected ${hex32(expected)}`)
        }
        console.log(`Verified page ${page.page}: CRC32 ${hex32(actual)}`)
    }
    console.log('Image programmed and verified')
}

function printPlan(filename, image) {
    const erasePages = image.pages.map(({ page }) => page).join(',')
    console.log(`Image: ${filename} (${image.byteCount} data bytes)`)
    console.log(`SHA256: ${image.sha256}`)
    console.log(`Main flash pages: ${erasePages}`)
    for (const { page, address, data } of image.pages) {
        console.log(`Page ${page}: ${hex32(address)}–${hex32(address + data.length - 1)}, CRC32 ${hex32(crc32(data))}`)
    }
    return erasePages
}

function cleanup(h) {
    if (!h) return
    setBitMode(h, 0, 0)
    close(h)
}

async function main() {
    const args = process.argv.slice(2)
    const [mode, filename, eraseFlag, approvedPages] = args
    const planning = mode === '--plan' && args.length === 2
    const programming = mode === '--program' && args.length === 4 && eraseFlag === '--erase-pages'
    const productInfo = mode === '--product-info' && args.length === 1
    if (args.length && !planning && !programming && !productInfo) {
        throw new Error('Usage: node ftdi-rom.js [--product-info | --plan FILE | --program FILE --erase-pages LIST]')
    }
    const image = planning || programming ? loadImage(filename) : undefined
    if (image) {
        const erasePages = printPlan(filename, image)
        if (planning) return
        if (erasePages !== approvedPages) {
            throw new Error(`Image requires --erase-pages ${erasePages}. Recheck the plan before programming.`)
        }
    }
    let a
    let b
    try {
        a = await init('FT73QA9JA')
        b = await init('FT73QA9JB')
        await boot(a, b)
        console.log('RDY before CSN:', ready(a))
        const startup = await spiTransaction(a, SPI_READ)
        console.log('Received:', hex(startup))
        if (!startup.equals(CONFIGURATION_MODE_ENTERED)) {
            throw new Error('Expected ROM Configuration Mode event 04 ff 01 03')
        }
        console.log('Configuration Mode confirmed')
        if (productInfo) await readProductInformation(a)
        if (programming) await programImage(a, image)
    } finally {
        try {
            if (a) {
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
