'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { crc32 } = require('node:zlib')
const { planElf, validateCompatibility, APP_END, FLASH_END, CCFG_BASE, CCFG_SIZE,
    SECTOR_SIZE, CCFG_CRC_REGIONS } = require('../../workspace/ti.cc23xx/ti.distro.cc23xx/openocd-image.cjs')

function code(size = 0x900) {
    const data = Buffer.alloc(size, 0x12)
    data.writeUInt32LE(0x20009000, 0)
    data.writeUInt32LE(0x21, 4)
    return { addr: 0, data, flags: 5 }
}

function imageCcfg() {
    const data = Buffer.alloc(CCFG_SIZE, 0)
    data[0] = 0xff
    data[0x10] = 0xaa
    data[0x7d0] = 0x5a
    return data
}

function targetCcfg(image) {
    const target = Buffer.from(image)
    target.fill(0xff, 0x750, 0x7d0) // only the device's user record differs
    for (const [start, end] of CCFG_CRC_REGIONS) {
        target.writeUInt32LE(crc32(target.subarray(start, end)), end)
    }
    return target
}

function config(data = imageCcfg()) { return { addr: CCFG_BASE, data } }

// Minimal valid ELF32 ARM executable, with optional non-load headers.
function makeElf(segments) {
    const headerBytes = 52 + 32 * segments.length
    const elf = Buffer.alloc(headerBytes + segments.reduce((n, s) => n + s.data.length, 0))
    Buffer.from([0x7f, 0x45, 0x4c, 0x46, 1, 1, 1]).copy(elf)
    elf.writeUInt16LE(2, 16)
    elf.writeUInt16LE(40, 18)
    elf.writeUInt32LE(1, 20)
    elf.writeUInt32LE(0x21, 24)
    elf.writeUInt32LE(52, 28)
    elf.writeUInt16LE(52, 40)
    elf.writeUInt16LE(32, 42)
    elf.writeUInt16LE(segments.length, 44)
    let offset = headerBytes
    segments.forEach((s, i) => {
        const p = 52 + 32 * i
        elf.writeUInt32LE(s.type ?? 1, p)
        elf.writeUInt32LE(offset, p + 4)
        elf.writeUInt32LE(s.vaddr ?? s.addr, p + 8)
        elf.writeUInt32LE(s.addr, p + 12)
        elf.writeUInt32LE(s.data.length, p + 16)
        elf.writeUInt32LE(s.memsz ?? s.data.length, p + 20)
        elf.writeUInt32LE(s.flags ?? 4, p + 24)
        elf.writeUInt32LE(4, p + 28)
        s.data.copy(elf, offset)
        offset += s.data.length
    })
    return elf
}

test('physical initialized data, BSS exclusion, sparse sector plan, CCFG separation', () => {
    const initialized = Buffer.alloc(16, 0x34)
    const plan = planElf(makeElf([
        config(), code(),
        { addr: 0x1300, vaddr: 0x20000000, data: initialized, memsz: 64 },
        { addr: 0x3000, data: Buffer.from([1, 2, 3, 4]) },
        { addr: 0x20000040, data: Buffer.alloc(0), memsz: 128 }, // BSS-only
        { type: 0x6474e551, addr: 0, data: Buffer.alloc(0) }, // GNU_STACK
    ]))
    assert.equal(plan.appBytes, 0x900 + 16 + 4)
    assert.deepEqual(plan.program.map(r => [r.first, r.last, r.offset, r.data.length]),
        [[0, 2, 0, 3 * SECTOR_SIZE], [6, 6, 0x3000, SECTOR_SIZE]])
    assert.equal(plan.app[1].vaddr, 0x20000000)
    assert.deepEqual(plan.program[0].data.subarray(0x1300, 0x1310), initialized)
    assert.equal(plan.program[0].data[0x1310], 0xff) // .bss not written
    assert.equal(plan.program[0].data[0x1000], 0xff) // gap within touched sector
    assert.equal(plan.program[1].data[4], 0xff)
    assert.deepEqual(plan.ccfg, imageCcfg())
})

test('malformed, non-ARM and truncated load records rejected', () => {
    const elf = makeElf([code(), config()])
    assert.throws(() => planElf(elf.subarray(0, 50)), /Truncated ELF/)
    const wrong = Buffer.from(elf)
    wrong.writeUInt16LE(62, 18)
    assert.throws(() => planElf(wrong), /ARM ELF/)
    const badSize = Buffer.from(elf)
    badSize.writeUInt32LE(0x100000, 52 + 16)
    assert.throws(() => planElf(badSize), /file size exceeds/)
    assert.throws(() => planElf(elf.subarray(0, elf.length - 1)), /truncated or overflowing/)
})

test('unsupported, crossing and overlapping physical ranges rejected', () => {
    for (const s of [
        { addr: APP_END - 8, data: Buffer.alloc(16) },
        { addr: FLASH_END - 8, data: Buffer.alloc(16) },
        { addr: 0x20000000, data: Buffer.alloc(16) },
    ]) assert.throws(() => planElf(makeElf([code(), config(), s])), /Unsupported or crossing/)
    assert.throws(() => planElf(makeElf([code(), config(), { addr: 8, data: Buffer.alloc(8) }])), /Overlapping/)
})

test('complete CCFG required; malformed or missing vectors rejected', () => {
    assert.throws(() => planElf(makeElf([code()])), /complete 2 KiB CCFG/)
    assert.throws(() => planElf(makeElf([code(), config(Buffer.alloc(0x100))])), /complete 2 KiB CCFG/)
    assert.throws(() => planElf(makeElf([{ addr: 0x800, data: Buffer.alloc(16) }, config()])), /Missing flash vector/)
    const badStack = code()
    badStack.data.writeUInt32LE(0, 0)
    assert.throws(() => planElf(makeElf([badStack, config()])), /stack pointer/)
    const badReset = code()
    badReset.data.writeUInt32LE(0x20000001, 4)
    assert.throws(() => planElf(makeElf([badReset, config()])), /Reset vector/)
})

test('CCFG compares configuration bytes/valid CRCs, ignoring only device user record', () => {
    const raw = imageCcfg()
    const plan = planElf(makeElf([code(), config(raw)]))
    const target = targetCcfg(raw)
    assert.equal(validateCompatibility(plan, target), true)
    const cooked = Buffer.from(target)
    cooked.fill(0x77, 0x750, 0x7d0)
    assert.equal(validateCompatibility(planElf(makeElf([code(), config(cooked)])), target), true)
    assert.throws(() => validateCompatibility(plan, Buffer.alloc(10)), /full target CCFG/)
    const corrupt = Buffer.from(target)
    corrupt[0x74c] ^= 1
    assert.throws(() => validateCompatibility(plan, corrupt), /Invalid target CCFG CRC/)
    const changed = Buffer.from(target)
    changed[0x10] ^= 1
    changed.writeUInt32LE(crc32(changed.subarray(0x10, 0x74c)), 0x74c)
    assert.throws(() => validateCompatibility(plan, changed), /Incompatible CCFG/)
    const badRaw = Buffer.from(raw)
    badRaw.writeUInt32LE(0x12345678, 0x74c)
    assert.throws(() => validateCompatibility(planElf(makeElf([code(), config(badRaw)])), target), /Invalid image CCFG CRC/)
})

test('radio firmware is compare-only; missing or mismatched readback rejected', () => {
    const raw = imageCcfg()
    const data = Buffer.from([1, 2, 3, 4])
    const plan = planElf(makeElf([code(), config(raw), { addr: APP_END + 8, data }]))
    const target = targetCcfg(raw)
    assert.equal(plan.radio.length, 1)
    assert.ok(plan.program.every(r => r.offset + r.data.length <= APP_END))
    assert.throws(() => validateCompatibility(plan, target), /full target radio readback/)
    const radio = Buffer.alloc(FLASH_END - APP_END, 0xff)
    assert.throws(() => validateCompatibility(plan, target, radio), /Incompatible reserved radio/)
    data.copy(radio, 8)
    assert.equal(validateCompatibility(plan, target, radio), true)
})

test('last application sector cannot erase radio region', () => {
    const plan = planElf(makeElf([code(), config(), { addr: APP_END - 4, data: Buffer.alloc(4, 0x42) }]))
    const last = plan.program.at(-1)
    assert.equal(last.last, APP_END / SECTOR_SIZE - 1)
    assert.equal(last.offset + last.data.length, APP_END)
})
