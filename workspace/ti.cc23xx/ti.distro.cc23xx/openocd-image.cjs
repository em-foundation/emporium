'use strict'

// Read-only image validation and planning for the LP-EM-CC2340R5.
// No programmer, USB access, shell commands or flash operations in this module.
const Fs = require('node:fs')
const Crypto = require('node:crypto')
const { crc32 } = require('node:zlib')

const FLASH_END = 0x80000
const APP_END = 0x7c000
const SECTOR_SIZE = 0x800
const CCFG_BASE = 0x4e020000
const CCFG_SIZE = 0x800
const RAM_BASE = 0x20000000
const RAM_END = 0x20009000
const CCFG_CRC_REGIONS = [[0x000, 0x00c], [0x010, 0x74c], [0x7d0, 0x7fc]]
// 0x750..0x7cf is the device's user record including its own CRC; preserve it.

const sha256 = bytes => Crypto.createHash('sha256').update(bytes).digest('hex')
const hex = n => '0x' + n.toString(16)

function check(condition, message) {
    if (!condition) throw new Error(message)
}

function region(addr, end) {
    if (addr < APP_END && end <= APP_END) return 'application'
    if (addr >= APP_END && end <= FLASH_END) return 'radio'
    if (addr >= CCFG_BASE && end <= CCFG_BASE + CCFG_SIZE) return 'ccfg'
    throw new Error(`Unsupported or crossing physical load range ${hex(addr)}..${hex(end)} (exclusive)`)
}

// The load address is p_paddr, not p_vaddr: .data executes in SRAM but its
// initial contents occupy flash. p_filesz excludes uninitialized .bss.
function planElf(elf) {
    check(Buffer.isBuffer(elf) && elf.length >= 52, 'Truncated ELF header')
    check(elf.subarray(0, 4).equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46])) &&
        elf[4] === 1 && elf[5] === 1 && elf[6] === 1, 'Expected ELF32 little-endian version 1')
    check(elf.readUInt16LE(16) === 2 && elf.readUInt16LE(18) === 40 &&
        elf.readUInt32LE(20) === 1, 'Expected an executable ARM ELF')
    check(elf.readUInt16LE(40) === 52 && elf.readUInt16LE(42) === 32, 'Unexpected ELF/program header size')
    const phoff = elf.readUInt32LE(28)
    const phnum = elf.readUInt16LE(44)
    check(phnum > 0 && phnum !== 0xffff && phoff >= 52 &&
        phoff + 32 * phnum <= elf.length, 'Truncated or unsupported ELF program header table')

    const segments = []
    for (let i = 0; i < phnum; i++) {
        const p = phoff + 32 * i
        if (elf.readUInt32LE(p) !== 1) continue // PT_LOAD only
        const offset = elf.readUInt32LE(p + 4)
        const vaddr = elf.readUInt32LE(p + 8)
        const addr = elf.readUInt32LE(p + 12)
        const filesz = elf.readUInt32LE(p + 16)
        const memsz = elf.readUInt32LE(p + 20)
        const flags = elf.readUInt32LE(p + 24)
        check(filesz <= memsz, `PT_LOAD ${i}: file size exceeds memory size`)
        if (filesz === 0) continue // no flash data
        check(offset + filesz <= elf.length && addr + filesz <= 0x100000000 &&
            vaddr + memsz <= 0x100000000, `PT_LOAD ${i}: truncated or overflowing range`)
        const end = addr + filesz
        const kind = region(addr, end)
        if (kind === 'application') {
            const flashVma = vaddr === addr && vaddr + memsz <= APP_END
            const ramVma = vaddr >= RAM_BASE && vaddr + memsz <= RAM_END
            check(flashVma || ramVma, `PT_LOAD ${i}: unsupported application virtual range`)
        } else {
            check(vaddr === addr && memsz === filesz, `PT_LOAD ${i}: invalid protected-region segment`)
        }
        segments.push({ addr, end, vaddr, flags, kind, data: Buffer.from(elf.subarray(offset, offset + filesz)) })
    }
    segments.sort((a, b) => a.addr - b.addr)
    for (let i = 1; i < segments.length; i++) {
        check(segments[i - 1].end <= segments[i].addr,
            `Overlapping physical load segments at ${hex(segments[i].addr)}`)
    }
    const app = segments.filter(s => s.kind === 'application')
    const radio = segments.filter(s => s.kind === 'radio')
    const config = segments.filter(s => s.kind === 'ccfg')
    check(app.length && app[0].addr === 0 && app[0].data.length >= 8, 'Missing flash vector table')

    // This initial path is for flash-resident Cortex-M0+ applications.
    const stack = app[0].data.readUInt32LE(0)
    const reset = app[0].data.readUInt32LE(4)
    const codeAddr = reset - (reset % 2)
    check(stack > RAM_BASE && stack <= RAM_END && stack % 8 === 0, 'Invalid initial stack pointer')
    check(reset % 2 === 1 && app.some(s => s.vaddr === s.addr && (s.flags & 1) &&
        codeAddr >= s.addr && codeAddr < s.end), 'Reset vector is not Thumb code in application flash')

    // Never infer a missing CCFG, and never include it in program/erase data.
    let next = CCFG_BASE
    for (const s of config) {
        check(s.addr === next, 'Incomplete or non-contiguous image CCFG')
        next = s.end
    }
    check(next === CCFG_BASE + CCFG_SIZE, 'Image must contain a complete 2 KiB CCFG')
    const ccfg = Buffer.concat(config.map(s => s.data))

    // Build full sector buffers (erased fill for holes within selected sectors)
    // and coalesce only adjacent touched sectors. Whole untouched sectors,
    // the reserved radio region and CCFG are never part of an erase run.
    const sectors = new Map()
    for (const s of app) {
        for (let addr = s.addr; addr < s.end;) {
            const index = Math.floor(addr / SECTOR_SIZE)
            const start = index * SECTOR_SIZE
            const count = Math.min(s.end - addr, start + SECTOR_SIZE - addr)
            if (!sectors.has(index)) sectors.set(index, Buffer.alloc(SECTOR_SIZE, 0xff))
            s.data.copy(sectors.get(index), addr - start, addr - s.addr, addr - s.addr + count)
            addr += count
        }
    }
    const runs = []
    for (const index of [...sectors.keys()].sort((a, b) => a - b)) {
        let run = runs[runs.length - 1]
        if (!run || index !== run.last + 1) {
            run = { first: index, last: index, offset: index * SECTOR_SIZE, buffers: [] }
            runs.push(run)
        }
        run.last = index
        run.buffers.push(sectors.get(index))
    }
    const program = runs.map(({ first, last, offset, buffers }) =>
        ({ first, last, offset, data: Buffer.concat(buffers) }))
    return { app, radio, ccfg, program, entry: elf.readUInt32LE(24), stack, reset,
        appBytes: app.reduce((total, s) => total + s.data.length, 0), elfSha256: sha256(elf) }
}

// TI CCFG CRC ranges (three configuration records, excluding the user record).
// EM's raw ELF has zero CRC placeholders; accept either zero or a computed
// correct CRC in the image, but only a valid stored CRC in the provisioned chip.
// Compare the actual configuration bytes, not CRC checksums alone.
function validateCompatibility(plan, targetCcfg, targetRadio) {
    check(Buffer.isBuffer(targetCcfg) && targetCcfg.length === CCFG_SIZE, 'Expected full target CCFG readback')
    for (const [start, end] of CCFG_CRC_REGIONS) {
        const source = plan.ccfg.subarray(start, end)
        const target = targetCcfg.subarray(start, end)
        const storedTarget = targetCcfg.readUInt32LE(end)
        const storedImage = plan.ccfg.readUInt32LE(end)
        const imageCrc = crc32(source)
        check(storedTarget === crc32(target), `Invalid target CCFG CRC at ${hex(end)}`)
        check(storedImage === 0 || storedImage === imageCrc, `Invalid image CCFG CRC at ${hex(end)}`)
        check(source.equals(target), `Incompatible CCFG configuration region at ${hex(start)}`)
    }
    if (plan.radio.length) {
        check(Buffer.isBuffer(targetRadio) && targetRadio.length === FLASH_END - APP_END,
            'Image includes reserved radio firmware; full target radio readback required')
        for (const s of plan.radio) {
            check(s.data.equals(targetRadio.subarray(s.addr - APP_END, s.end - APP_END)),
                `Incompatible reserved radio firmware at ${hex(s.addr)} (not writable)`)
        }
    }
    return true
}

function inspect(args) {
    if (args.length < 1 || args.length > 3) {
        throw new Error('Usage: node openocd-image.cjs IMAGE.elf [TARGET-CCFG.bin [TARGET-RADIO.bin]]')
    }
    const plan = planElf(Fs.readFileSync(args[0]))
    console.log(`ELF SHA-256: ${plan.elfSha256}`)
    console.log(`Entry: ${hex(plan.entry)}, stack: ${hex(plan.stack)}, reset vector: ${hex(plan.reset)}`)
    console.log(`Application bytes: ${plan.appBytes}`)
    for (const s of plan.app) console.log(`  app ${hex(s.addr)}..${hex(s.end)} (exclusive), VMA ${hex(s.vaddr)}`)
    if (plan.app.every((s, i) => i === 0 ? s.addr === 0 : s.addr === plan.app[i - 1].end)) {
        console.log(`Contiguous application SHA-256: ${sha256(Buffer.concat(plan.app.map(s => s.data)))}`)
    }
    console.log(`Image CCFG SHA-256: ${sha256(plan.ccfg)}`)
    for (const s of plan.radio) console.log(`  compare-only radio ${hex(s.addr)}..${hex(s.end)} (exclusive)`)
    for (const r of plan.program) console.log(`  planned sectors ${r.first}..${r.last}, offset ${hex(r.offset)}, ${r.data.length} bytes`)
    if (args.length >= 2) {
        validateCompatibility(plan, Fs.readFileSync(args[1]), args[2] ? Fs.readFileSync(args[2]) : undefined)
        console.log('CCFG / required radio compatibility: PASS (supplied readback)')
    } else console.log('CCFG / radio compatibility: not checked')
    console.log('Read-only image plan complete; no target access or writes.')
}

if (require.main === module) {
    try { inspect(process.argv.slice(2)) }
    catch (err) { console.error(`CC2340 image rejected: ${err.message}`); process.exitCode = 1 }
}

module.exports = { FLASH_END, APP_END, SECTOR_SIZE, CCFG_BASE, CCFG_SIZE, CCFG_CRC_REGIONS,
    planElf, validateCompatibility }
