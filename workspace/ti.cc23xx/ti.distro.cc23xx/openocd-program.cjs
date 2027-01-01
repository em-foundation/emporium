'use strict'

// Qualified LP-EM-CC2340R5 / XDS110 Linux ARM64 programming path.
// The existing Emporium loader does not call this module yet.
const Fs = require('node:fs')
const Os = require('node:os')
const Path = require('node:path')
const { FLASH_END, APP_END, SECTOR_SIZE, CCFG_SIZE } = require('./openocd-image.cjs')
const { preflight, parseArgs, scanXds110, selectProbe, targetGuard, runOpenOcd,
    CCFG_FILE, RADIO_FILE } = require('./openocd-preflight.cjs')

const PROGRAM_OK = 'EM_CC2340_PROGRAM_OK'
const PROTECTED_OK = 'EM_CC2340_PROTECTED_OK'
const hex = n => '0x' + n.toString(16)

function check(condition, message) {
    if (!condition) throw new Error(message)
}

// Defend the erase/write command boundary independently of ELF parsing.
// Only complete application sectors may become a programming run.
function validateRuns(runs) {
    check(Array.isArray(runs) && runs.length > 0, 'Empty application programming plan')
    let previous = -1
    for (const run of runs) {
        check(Number.isInteger(run.first) && Number.isInteger(run.last) &&
            run.first > previous && run.last >= run.first &&
            run.last < APP_END / SECTOR_SIZE, 'Invalid or protected application sector range')
        check(run.offset === run.first * SECTOR_SIZE && Buffer.isBuffer(run.data) &&
            run.data.length === (run.last - run.first + 1) * SECTOR_SIZE,
            'Invalid application programming run length or offset')
        previous = run.last
    }
}

const runFile = i => 'app-' + i + '.bin'
const writeFile = i => 'write-' + i + '.bin'

// Erase establishes 0xff. Avoid programming the trailing erased-fill bytes;
// still verify the complete sector run. OpenOCD handles write-end alignment.
function writeLength(data) {
    let n = data.length
    while (n > 0 && data[n - 1] === 0xff) n--
    return n
}

// flash verify_bank uses a direct read and memcmp in the pinned OpenOCD,
// including the device user record. Do not print protected-region differences.
// Require the full expected byte count, not merely a success return.
function verifyProtectedCommand(bank, file, offset, size, label) {
    return 'if {[catch {set em_verify [capture {flash verify_bank ' +
        bank + ' ' + file + ' ' + hex(offset) +
        '}]}] || ![string match {*read ' + size + ' bytes from file ' + file +
        ' and flash bank ' + bank + '*} $em_verify] || ![string match {*contents match*} $em_verify]} ' +
        '{error {' + label + ' changed or could not be verified; refusing to continue}}'
}

function protectedCommands() {
    return [
        verifyProtectedCommand(1, CCFG_FILE, 0, CCFG_SIZE, 'CCFG'),
        verifyProtectedCommand(0, RADIO_FILE, APP_END, FLASH_END - APP_END, 'Reserved radio flash'),
        'echo {' + PROTECTED_OK + '}',
    ]
}

function programmingCommands(runs) {
    validateRuns(runs)
    const sequence = [
        'reset halt',
        'flash probe 0',
        targetGuard(),
        'flash probe 1',
        ...protectedCommands(),
    ]
    for (const [i, run] of runs.entries()) {
        sequence.push('flash erase_sector 0 ' + run.first + ' ' + run.last)
        if (writeLength(run.data)) sequence.push('flash write_bank 0 ' + writeFile(i) + ' ' + hex(run.offset))
    }
    // Verify all runs after all writes, including erased-fill bytes.
    for (const [i, run] of runs.entries()) {
        sequence.push('flash verify_bank 0 ' + runFile(i) + ' ' + hex(run.offset))
    }
    sequence.push(...protectedCommands(), 'reset run', 'echo {' + PROGRAM_OK + '}')
    // One Tcl sequence: a failed reset, guard, erase, write, or verification
    // cannot fall through to another command or reset run.
    return [
        'init',
        'if {[catch {' + sequence.join(';\n') + '} em_error]} ' +
            '{echo {CC2340 programming sequence failed}; echo $em_error; shutdown error}',
        'shutdown',
    ]
}

function validateProgrammingResult(log) {
    const lines = log.split(/\r?\n/).map(line => line.trim())
    const markers = lines.filter(line => line === PROTECTED_OK || line === PROGRAM_OK)
    check(markers.join(' ') === [PROTECTED_OK, PROTECTED_OK, PROGRAM_OK].join(' '),
        'OpenOCD did not confirm both protected-region checks and successful programming')
}

function program(elf, options = {}) {
    // First session is read-only and checks the actual target's configuration.
    const { plan, probe, toolDir, ccfg, radio } = preflight(elf, options)
    validateRuns(plan.program)
    check(ccfg.length === CCFG_SIZE && radio.length === FLASH_END - APP_END,
        'Incomplete protected-region snapshot')

    const dir = Fs.mkdtempSync(Path.join(Os.tmpdir(), 'em-cc2340-program-'))
    try {
        const save = (name, data) => Fs.writeFileSync(Path.join(dir, name), data, { mode: 0o600, flag: 'wx' })
        save(CCFG_FILE, ccfg)
        save(RADIO_FILE, radio)
        plan.program.forEach((r, i) => {
            save(runFile(i), r.data)
            const n = writeLength(r.data)
            if (n) save(writeFile(i), r.data.subarray(0, n))
        })
        // Select the same physical USB probe again immediately before opening
        // it. The OpenOCD script also rechecks silicon and protected bytes
        // after reset halt, before any erase or write.
        const current = selectProbe(scanXds110(options.usbRoot), probe.serial)
        check(current.location === probe.location, 'Selected XDS110 USB location changed during preflight')
        console.log('Programming ' + plan.appBytes + ' application bytes via XDS110 ' + probe.serial)
        const log = runOpenOcd(toolDir, current, programmingCommands(plan.program), dir, 180000)
        validateProgrammingResult(log)
        console.log('CC2340 application programmed, verified and running; CCFG and reserved radio flash preserved')
        return plan
    } finally {
        Fs.rmSync(dir, { recursive: true, force: true })
    }
}

if (require.main === module) {
    try {
        const { image, options } = parseArgs(process.argv.slice(2))
        program(Fs.readFileSync(image), options)
    } catch (err) {
        console.error('CC2340 OpenOCD load failed: ' + err.message)
        console.error('No automatic retry or recovery. Inspect the log and target before attempting another load.')
        process.exitCode = 1
    }
}

module.exports = { PROGRAM_OK, PROTECTED_OK, validateRuns, writeLength, programmingCommands, validateProgrammingResult, program }
