const { createHash } = require('node:crypto')
const { readFileSync } = require('node:fs')

const MAIN_START = 0x00300000
const MAIN_END = 0x00380000
const PAGE_SIZE = 0x2000

function loadImage(filename) {
    const file = readFileSync(filename)
    const pages = new Map()
    let base = 0
    let byteCount = 0
    let eof = false
    for (const [index, rawLine] of file.toString('utf8').split(/\r?\n/).entries()) {
        const line = rawLine.trim()
        if (!line) continue
        const location = `${filename}:${index + 1}`
        if (eof || !/^:(?:[0-9a-f]{2}){5,}$/i.test(line)) {
            throw new Error(`${location}: invalid Intel HEX record`)
        }
        const record = Buffer.from(line.slice(1), 'hex')
        const length = record[0]
        const offset = record.readUInt16BE(1)
        const type = record[3]
        if (record.length !== length + 5 || (record.reduce((sum, byte) => sum + byte, 0) & 0xFF) !== 0) {
            throw new Error(`${location}: invalid record length or checksum`)
        }
        switch (type) {
            case 0x00: {
                const address = base + offset
                if (address < MAIN_START || address + length > MAIN_END || offset + length > 0x10000) {
                    throw new Error(`${location}: data outside EM9305 main flash or past the record boundary`)
                }
                for (let i = 0; i < length; i++) {
                    const relative = address + i - MAIN_START
                    const page = Math.floor(relative / PAGE_SIZE)
                    const position = relative % PAGE_SIZE
                    if (!pages.has(page)) {
                        pages.set(page, {
                            page,
                            address: MAIN_START + page * PAGE_SIZE,
                            data: Buffer.alloc(PAGE_SIZE, 0xFF),
                            seen: new Uint8Array(PAGE_SIZE)
                        })
                    }
                    const target = pages.get(page)
                    if (target.seen[position]) {
                        throw new Error(`${location}: overlapping data at 0x${(address + i).toString(16)}`)
                    }
                    target.seen[position] = 1
                    target.data[position] = record[4 + i]
                }
                byteCount += length
                break
            }
            case 0x01:
                if (offset !== 0 || length !== 0) throw new Error(`${location}: invalid EOF record`)
                eof = true
                break
            case 0x02:
            case 0x04:
                if (offset !== 0 || length !== 2) throw new Error(`${location}: invalid extended address record`)
                base = record.readUInt16BE(4) * (type === 0x02 ? 0x10 : 0x10000)
                break
            case 0x03:
            case 0x05:
                if (offset !== 0 || length !== 4) throw new Error(`${location}: invalid entry address record`)
                break
            default:
                throw new Error(`${location}: unsupported Intel HEX record type ${type}`)
        }
    }
    if (!eof || byteCount === 0) throw new Error(`${filename}: missing EOF or image data`)
    const sortedPages = Array.from(pages.values())
        .sort((a, b) => a.page - b.page)
        .map(({ page, address, data }) => ({ page, address, data }))
    return { byteCount, pages: sortedPages, sha256: createHash('sha256').update(file).digest('hex') }
}

module.exports = { loadImage }
