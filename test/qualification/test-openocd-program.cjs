'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const { APP_END, SECTOR_SIZE } = require('../../workspace/ti.cc23xx/ti.distro.cc23xx/openocd-image.cjs')
const { targetGuard } = require('../../workspace/ti.cc23xx/ti.distro.cc23xx/openocd-preflight.cjs')
const { PROGRAM_OK, PROTECTED_OK, validateRuns, writeLength, programmingCommands, validateProgrammingResult } =
    require('../../workspace/ti.cc23xx/ti.distro.cc23xx/openocd-program.cjs')

function run(first, last = first) {
    const data = Buffer.alloc((last - first + 1) * SECTOR_SIZE, 0xff)
    if (data.length) data[0] = 0x42
    return { first, last, offset: first * SECTOR_SIZE, data }
}

test('erase/write boundary accepts only non-overlapping full application sector runs', () => {
    assert.doesNotThrow(() => validateRuns([run(0, 2), run(7), run(APP_END / SECTOR_SIZE - 1)]))
    for (const bad of [[], [run(-1)], [run(0, APP_END / SECTOR_SIZE)], [run(APP_END / SECTOR_SIZE)],
        [run(2, 3), run(3, 4)], [run(2), run(1)],
        [{ ...run(0), first: 0.5 }], [{ ...run(0), offset: 1 }],
        [{ ...run(0), data: Buffer.alloc(SECTOR_SIZE - 1) }], [{ ...run(0), data: 'not a buffer' }]]) {
        assert.throws(() => programmingCommands(bad), /Invalid|Empty/)
    }
})

test('programming Tcl checks target and protected bytes before erasing and before reset run', () => {
    const [init, command, shutdown] = programmingCommands([run(0, 2), run(7)])
    assert.equal(init, 'init')
    assert.equal(shutdown, 'shutdown')
    const terms = [
        'reset halt', 'flash probe 0', targetGuard(), 'flash probe 1',
        'flash verify_bank 1 target-ccfg.bin 0x0',
        'flash verify_bank 0 target-radio.bin 0x7c000',
        'echo {' + PROTECTED_OK + '}',
        'flash erase_sector 0 0 2', 'flash write_bank 0 write-0.bin 0x0',
        'flash erase_sector 0 7 7', 'flash write_bank 0 write-1.bin 0x3800',
        'flash verify_bank 0 app-0.bin 0x0', 'flash verify_bank 0 app-1.bin 0x3800',
        'flash verify_bank 1 target-ccfg.bin 0x0',
        'flash verify_bank 0 target-radio.bin 0x7c000',
        'echo {' + PROTECTED_OK + '}', 'reset run', 'echo {' + PROGRAM_OK + '}', 'shutdown error',
    ]
    let pos = 0
    for (const term of terms) {
        const i = command.indexOf(term, pos)
        assert.ok(i >= pos, 'Missing or incorrectly ordered: ' + term)
        pos = i + term.length
    }
    assert.equal((command.match(/flash erase_sector/g) || []).length, 2)
    assert.equal((command.match(/flash write_bank/g) || []).length, 2)
    assert.ok(!/flash (?:erase_sector|write_bank) 1\b|mass_erase|write_image/.test(command))
    assert.match(command, /read 2048 bytes from file target-ccfg.bin/)
    assert.match(command, /read 16384 bytes from file target-radio.bin/)
})

test('trailing erased-fill bytes are omitted from writes but full sectors are verified', () => {
    assert.equal(writeLength(Buffer.from([1, 2, 0xff, 0xff])), 2)
    assert.equal(writeLength(Buffer.from([1, 0xff, 2])), 3)
    assert.equal(writeLength(Buffer.alloc(SECTOR_SIZE, 0xff)), 0)
    const [_, command] = programmingCommands([{ ...run(0), data: Buffer.alloc(SECTOR_SIZE, 0xff) }])
    assert.match(command, /flash erase_sector 0 0 0/)
    assert.doesNotMatch(command, /flash write_bank/)
    assert.match(command, /flash verify_bank 0 app-0.bin 0x0/)
})

test('success requires both protected checks and the final programming marker in order', () => {
    assert.doesNotThrow(() => validateProgrammingResult([PROTECTED_OK, PROTECTED_OK, PROGRAM_OK].join('\n')))
    for (const markers of [[PROGRAM_OK], [PROTECTED_OK, PROGRAM_OK], [PROTECTED_OK, PROTECTED_OK],
        [PROTECTED_OK, PROGRAM_OK, PROTECTED_OK], [PROTECTED_OK, PROTECTED_OK, PROGRAM_OK, PROGRAM_OK]]) {
        assert.throws(() => validateProgrammingResult(markers.join('\n')), /did not confirm/)
    }
})

// Optional Tcl syntax/control-flow simulation. Hardware/Jim Tcl qualification
// still requires the real Pi and probe; no OpenOCD or USB is used here.
const tcl = spawnSync('tclsh', [], { input: 'puts OK\n', encoding: 'utf8' })
test('Tcl sequence aborts on identity, protected read, erase, write or verify failure',
    { skip: tcl.status !== 0 || tcl.stdout.trim() !== 'OK' }, () => {
    const script = String.raw`
proc reset {mode} { puts "RESET $mode" }
proc flash {verb args} {
    switch -- $verb {
        probe { return }
        info { return "#0 : cc23xx at 0x00000000, size 0x00080000, buswidth 0, chipwidth 0\n#  0: 0x00000000 (0x800 2kB)\n#255: 0x0007f800 (0x800 2kB)\nCC23x0R5 DEVICEID 0x1bb8402f PARTID $::part (variant 0x3b)" }
        verify_bank {
            set name [lindex $args 1]
            if {[string match target-* $name]} {
                incr ::checks
                if {$::mode eq "protected-before" && $::checks == 1} { error "unreadable" }
                if {$::mode eq "protected-after" && $::checks == 3} { error "mismatch" }
                set n 2048
                if {$name eq "target-radio.bin"} {set n 16384}
                if {$::mode eq "short-read"} {set n 1}
                return "read $n bytes from file $name and flash bank [lindex $args 0]\ncontents match"
            }
            puts "VERIFY $name"
            if {$::mode eq "verify"} {error "verify failed"}
        }
        erase_sector {
            puts "ERASE $args"
            if {$::mode eq "erase"} {error "erase failed"}
        }
        write_bank {
            puts "WRITE $args"
            if {$::mode eq "write"} {error "write failed"}
        }
    }
}
proc capture {cmd} { uplevel 1 $cmd }
proc echo {value} { puts $value }
proc shutdown {args} { puts "SHUTDOWN $args"; if {[llength $args]} {exit 1}; exit 0 }
set checks 0
set part 0x803b2dda
if {$mode eq "identity"} {set part 0x803b2ddb}
`
    const command = programmingCommands([run(0, 2)])[1]
    for (const mode of ['success', 'identity', 'protected-before', 'short-read', 'erase', 'write', 'verify', 'protected-after']) {
        const r = spawnSync('tclsh', [], { input: 'set mode ' + mode + '\n' + script + '\n' + command + '\nshutdown\n', encoding: 'utf8' })
        assert.equal(r.stderr, '', mode)
        assert.equal(r.status, mode === 'success' ? 0 : 1, mode + ': ' + r.stdout)
        if (mode === 'success') {
            assert.match(r.stdout, /RESET run/)
            validateProgrammingResult(r.stdout)
        } else {
            assert.ok(!r.stdout.includes('RESET run'), mode)
            assert.ok(!r.stdout.includes(PROGRAM_OK), mode)
            if (['identity', 'protected-before', 'short-read'].includes(mode)) assert.ok(!r.stdout.includes('ERASE '), mode)
            if (mode === 'erase') assert.ok(!r.stdout.includes('WRITE '), mode)
        }
    }
})
