'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const Fs = require('node:fs')
const Os = require('node:os')
const Path = require('node:path')
const { scanXds110, selectProbe, parseArgs, openocdArgs, readOnlyCommands,
    validateConnection, targetGuard, TARGET_OK, SERIAL_ENV } =
    require('../../workspace/ti.cc23xx/ti.distro.cc23xx/openocd-preflight.cjs')

const probe = (serial = 'L400A1BU', product = 'bef3', location = '1-1') =>
    ({ vendor: '0451', product, serial, location })
const log = [
    'Info : Using CMSIS-DAPv2 interface with VID:PID=0x0451:0xbef3, serial=L400A1BU',
    'Info : cc23xx: CC23x0R5, DEVICEID 0x1bb8402f, PARTID 0x803b2dda, main bank 0x00000000 512 kB',
    TARGET_OK,
].join('\n')

test('sysfs enumeration distinguishes physical probes, USB interfaces and other vendors', () => {
    const root = Fs.mkdtempSync(Path.join(Os.tmpdir(), 'em-sysfs-'))
    try {
        function add(loc, vendor, product, serial) {
            const dir = Path.join(root, loc)
            Fs.mkdirSync(dir)
            Fs.writeFileSync(Path.join(dir, 'idVendor'), vendor + '\n')
            Fs.writeFileSync(Path.join(dir, 'idProduct'), product + '\n')
            if (serial !== null) Fs.writeFileSync(Path.join(dir, 'serial'), serial + '\n')
        }
        add('1-1', '0451', 'bef3', 'L400A1BU')
        add('1-1:1.0', '0451', 'bef3', 'L400A1BU')
        add('1-2.3', '0451', 'bef4', 'L400A1BV')
        add('1-3', '0451', 'bef3', null)
        add('2-1', '1366', '1061', 'L400A1BW')
        assert.deepEqual(scanXds110(root), [
            probe(), probe('L400A1BV', 'bef4', '1-2.3'), probe(null, 'bef3', '1-3'),
        ])
    } finally { Fs.rmSync(root, { recursive: true, force: true }) }
})

test('only a uniquely identified, qualified probe is accepted', () => {
    const a = probe(), b = probe('L400A1BV', 'bef3', '1-2')
    assert.equal(selectProbe([a]), a)
    assert.equal(selectProbe([a, b], b.serial), b)
    assert.throws(() => selectProbe([]), /No XDS110/)
    assert.throws(() => selectProbe([a, b]), /Multiple/)
    assert.throws(() => selectProbe([a, b], 'L400A1BX'), /not found exactly once/)
    assert.throws(() => selectProbe([a, probe(a.serial, 'bef3', '1-2')], a.serial), /not found exactly once/)
    assert.throws(() => selectProbe([probe(null)]), /Missing or unqualified/)
    assert.throws(() => selectProbe([probe('short')]), /Missing or unqualified/)
    assert.throws(() => selectProbe([probe(a.serial, 'bef4')]), /Only USB/)
    assert.throws(() => selectProbe([a, probe('L400A1BV', 'bef4')]), /Multiple/)
    assert.throws(() => selectProbe([a], 'bad;init'), /alphanumeric/)
})

test('CLI accepts one ELF path, explicit or environment serial and tools home', () => {
    assert.deepEqual(parseArgs(['main.out'], {}), { image: 'main.out', options: {} })
    assert.deepEqual(parseArgs(['main.out', '--serial', 'L400A1BU', '--tools-home', '/tools home'], {}),
        { image: 'main.out', options: { serial: 'L400A1BU', toolsHome: '/tools home' } })
    assert.deepEqual(parseArgs(['main.out'], { [SERIAL_ENV]: 'L400A1BU' }),
        { image: 'main.out', options: { serial: 'L400A1BU' } })
    assert.doesNotThrow(() => parseArgs(['main.out', '--serial', 'L400A1BU'], { [SERIAL_ENV]: 'L400A1BU' }))
    assert.throws(() => parseArgs(['main.out', '--serial', 'L400A1BU'], { [SERIAL_ENV]: 'L400A1BV' }), /conflicts/)
    assert.throws(() => parseArgs(['main.out'], { [SERIAL_ENV]: 'bad;init' }), /Invalid/)
    assert.throws(() => parseArgs([], {}), /Usage/)
    assert.throws(() => parseArgs(['main.out', '--serial'], {}), /Missing value/)
    assert.throws(() => parseArgs(['main.out', '--serial', 'L400A1BU', '--serial', 'L400A1BV'], {}), /Duplicate/)
    assert.throws(() => parseArgs(['main.out', '--unknown'], {}), /Unexpected/)
    assert.throws(() => parseArgs(['main.out', 'other.out'], {}), /Unexpected/)
})

test('preflight commands are limited to identity and protected-region reads', () => {
    const commands = readOnlyCommands()
    assert.deepEqual(commands, [
        'init', 'flash probe 0', targetGuard(),
        'dump_image target-ccfg.bin 0x4e020000 0x800',
        'dump_image target-radio.bin 0x7c000 0x4000', 'shutdown',
    ])
    assert.ok(!commands.some(c => /\b(?:erase|erase_sector|write_bank|write_image|reset|program)\b/.test(c)))
    assert.match(commands[2], /flash info 0/)
    assert.match(commands[2], /0x00080000/)
    assert.match(commands[2], /0x0007f800/)
    assert.match(commands[2], /0x1bb8402f PARTID 0x803b2dda/)
    assert.deepEqual(openocdArgs('/tools home/openocd', probe(), commands), [
        '-f', '/tools home/openocd/share/openocd/scripts/board/ti_lp_em_cc2340r5.cfg',
        '-c', 'adapter usb vid_pid 0x0451 0xbef3',
        '-c', 'cmsis-dap backend usb_bulk',
        '-c', 'adapter serial L400A1BU',
        '-c', 'gdb port disabled', '-c', 'tcl port disabled', '-c', 'telnet port disabled',
        ...commands.flatMap(c => ['-c', c]),
    ])
    assert.throws(() => openocdArgs('/tools', probe('bad;init'), commands), /Invalid/)
    assert.throws(() => openocdArgs('/tools', probe('L400A1BU', 'bef4'), commands), /Invalid/)
})

test('OpenOCD result must confirm exact serial, target identity and geometry sentinel', () => {
    assert.doesNotThrow(() => validateConnection(log, probe()))
    assert.throws(() => validateConnection(log.replace('L400A1BU', 'L400A1BV'), probe()), /serial/)
    assert.throws(() => validateConnection(log.replace('0xbef3', '0xbef4'), probe()), /serial/)
    assert.throws(() => validateConnection(log + '\n' + log, probe()), /serial/)
    assert.throws(() => validateConnection(log.replace('0x803b2dda', '0x803b2ddb'), probe()), /target/)
    assert.throws(() => validateConnection(log.replace(TARGET_OK, ''), probe()), /geometry/)
})
