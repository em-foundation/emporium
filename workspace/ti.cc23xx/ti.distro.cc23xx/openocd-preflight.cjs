'use strict'

// CC2340/XDS110 live read-only preflight. This module cannot erase or write flash.
const Fs = require('node:fs')
const Os = require('node:os')
const Path = require('node:path')
const { spawnSync } = require('node:child_process')
const { supportedHost, verifyPayload } = require('../../../scripts/provision-openocd.cjs')
const { planElf, validateCompatibility, FLASH_END, APP_END, CCFG_BASE, CCFG_SIZE } = require('./openocd-image.cjs')

const USB_ROOT = '/sys/bus/usb/devices'
const TOOLS_HOME = Path.resolve(__dirname, '../../../tools')
const VID = '0451'
const PID = 'bef3' // CMSIS-DAPv2 USB path qualified on the physical LP-EM-CC2340R5
const SERIAL_RE = /^[A-Za-z0-9]{8}$/
const DEVICEID = '0x1bb8402f'
const PARTID = '0x803b2dda'
const TARGET_OK = 'EM_CC2340_TARGET_OK'
const SERIAL_ENV = 'EM_OPENOCD_XDS110_SERIAL'
const CCFG_FILE = 'target-ccfg.bin'
const RADIO_FILE = 'target-radio.bin'
const hex = n => '0x' + n.toString(16)

function check(condition, message) {
    if (!condition) throw new Error(message)
}

function textFile(file) {
    try { return Fs.readFileSync(file, 'utf8').trim() }
    catch (err) {
        if (err.code === 'ENOENT') return null
        throw err
    }
}

// Enumerate physical USB devices (not tty interfaces). Include bef4 for
// ambiguity detection, though only bef3/CMSIS-DAPv2 has been qualified here.
function scanXds110(root = USB_ROOT) {
    const devices = []
    for (const location of Fs.readdirSync(root).sort()) {
        if (!/^\d+-\d+(?:\.\d+)*$/.test(location)) continue
        const dir = Path.join(root, location)
        const vendor = textFile(Path.join(dir, 'idVendor'))
        const product = textFile(Path.join(dir, 'idProduct'))
        if (vendor !== VID || !['bef3', 'bef4'].includes(product)) continue
        devices.push({ vendor, product, serial: textFile(Path.join(dir, 'serial')), location })
    }
    return devices
}

function selectProbe(devices, requested) {
    if (requested !== undefined) {
        check(typeof requested === 'string' && SERIAL_RE.test(requested),
            'XDS110 serial must be exactly eight alphanumeric characters')
    }
    check(devices.length > 0, 'No XDS110 runtime USB device found; check USB connection and udev permissions')
    if (requested === undefined) {
        check(devices.length === 1, `Multiple XDS110 probes detected; set ${SERIAL_ENV} to the intended serial`)
    }
    const matches = requested === undefined ? devices : devices.filter(d => d.serial === requested)
    check(matches.length === 1, 'Requested XDS110 serial was not found exactly once; refusing ambiguous selection')
    const probe = matches[0]
    check(probe.vendor === VID && probe.product === PID,
        'Only USB 0451:bef3 XDS110 CMSIS-DAPv2 is qualified for this loader')
    check(typeof probe.serial === 'string' && SERIAL_RE.test(probe.serial),
        'Missing or unqualified XDS110 serial; commission a unique eight-character serial first')
    return probe
}

// The pinned driver reports the exact qualified DEVICEID/PARTID and 512 KiB
// flash geometry. Do not assume every CC23xx or R5 variant is this target.
// Check within Tcl so this guard can also be used before *any* future erase.
function targetGuard() {
    const patterns = [
        '*#0 : cc23xx at 0x00000000, size 0x00080000,*',
        '*#  0: 0x00000000 (0x800 2kB)*',
        '*#255: 0x0007f800 (0x800 2kB)*',
        `*CC23x0R5 DEVICEID ${DEVICEID} PARTID ${PARTID} (variant 0x3b)*`,
    ]
    const conditions = patterns.map(p => `![string match {${p}} $em_info]`).join(' || ')
    return `set em_info [capture {flash info 0}]; if {${conditions}} {error {Unqualified CC2340R5 target identity or flash geometry}}; echo {${TARGET_OK}}`
}

function readOnlyCommands() {
    return [
        'init', 'flash probe 0', targetGuard(),
        `dump_image ${CCFG_FILE} ${hex(CCFG_BASE)} ${hex(CCFG_SIZE)}`,
        `dump_image ${RADIO_FILE} ${hex(APP_END)} ${hex(FLASH_END - APP_END)}`,
        'shutdown',
    ]
}

function openocdArgs(toolDir, probe, commands) {
    check(probe.vendor === VID && probe.product === PID && typeof probe.serial === 'string' && SERIAL_RE.test(probe.serial),
        'Invalid qualified XDS110 selector')
    return [
        '-f', Path.join(toolDir, 'share/openocd/scripts/board/ti_lp_em_cc2340r5.cfg'),
        '-c', `adapter usb vid_pid 0x${VID} 0x${PID}`,
        '-c', 'cmsis-dap backend usb_bulk',
        '-c', `adapter serial ${probe.serial}`,
        '-c', 'gdb port disabled', '-c', 'tcl port disabled', '-c', 'telnet port disabled',
        ...commands.flatMap(command => ['-c', command]),
    ]
}

function validateConnection(log, probe) {
    const selected = [...log.matchAll(/Using CMSIS-DAPv2 interface with VID:PID=0x([0-9a-f]{4}):0x([0-9a-f]{4}), serial=([^\s]+)/g)]
    check(selected.length === 1 && selected[0][1] === VID && selected[0][2] === PID &&
        selected[0][3] === probe.serial, 'OpenOCD did not confirm the selected XDS110 CMSIS-DAPv2 serial')
    const identity = `cc23xx: CC23x0R5, DEVICEID ${DEVICEID}, PARTID ${PARTID}, main bank 0x00000000 512 kB`
    check(log.includes(identity) && log.split(/\r?\n/).some(line => line.trim() === TARGET_OK),
        'OpenOCD did not confirm the qualified CC2340R5 target and geometry')
}

function runOpenOcd(toolDir, probe, commands, cwd, timeout = 60000) {
    const env = { ...process.env }
    delete env.OPENOCD_SCRIPTS // use only the matching packaged scripts
    const r = spawnSync(Path.join(toolDir, 'bin/openocd'), openocdArgs(toolDir, probe, commands), {
        cwd, env, encoding: 'utf8', timeout, maxBuffer: 4 * 1024 * 1024,
    })
    const log = (r.stdout || '') + '\n' + (r.stderr || '')
    if (log.trim()) console.log(log.trim())
    if (r.error) throw r.error
    check(r.status === 0, `OpenOCD failed (${r.signal || r.status})`)
    validateConnection(log, probe)
    return log
}

function preflight(elf, { toolsHome = TOOLS_HOME, serial, usbRoot = USB_ROOT } = {}) {
    check(supportedHost(), 'CC2340 OpenOCD loading is enabled only on Linux ARM64')
    const plan = planElf(elf)
    const toolDir = Path.resolve(toolsHome, 'openocd')
    verifyPayload(toolDir)
    const probe = selectProbe(scanXds110(usbRoot), serial)
    console.log(`XDS110 ${probe.serial} at USB ${probe.location}; checking CC2340R5`)
    // Private temporary files; the preserved device user record is never logged.
    const dir = Fs.mkdtempSync(Path.join(Os.tmpdir(), 'em-cc2340-preflight-'))
    try {
        const log = runOpenOcd(toolDir, probe, readOnlyCommands(), dir)
        const ccfg = Fs.readFileSync(Path.join(dir, CCFG_FILE))
        const radio = Fs.readFileSync(Path.join(dir, RADIO_FILE))
        check(radio.length === FLASH_END - APP_END, 'Incomplete target radio flash readback')
        validateCompatibility(plan, ccfg, radio)
        console.log(`CCFG / required radio compatibility: PASS; application ${plan.appBytes} bytes`)
        for (const r of plan.program) console.log(`Planned sectors ${r.first}..${r.last}, offset ${hex(r.offset)}`)
        return { plan, probe, toolDir, ccfg, radio, log }
    } finally {
        Fs.rmSync(dir, { recursive: true, force: true })
    }
}

function parseArgs(args, env = process.env) {
    const options = {}
    let image
    for (let i = 0; i < args.length; i++) {
        const a = args[i]
        if (a === '--serial' || a === '--tools-home') {
            check(i + 1 < args.length && !args[i + 1].startsWith('--'), `Missing value for ${a}`)
            const key = a === '--serial' ? 'serial' : 'toolsHome'
            check(options[key] === undefined, `Duplicate ${a}`)
            options[key] = args[++i]
        } else {
            check(!a.startsWith('-') && image === undefined, `Unexpected argument: ${a}`)
            image = a
        }
    }
    check(image, 'Usage: node openocd-preflight.cjs IMAGE.elf [--serial SERIAL] [--tools-home DIR]')
    if (env[SERIAL_ENV] !== undefined) {
        check(options.serial === undefined || options.serial === env[SERIAL_ENV],
            `Explicit --serial conflicts with ${SERIAL_ENV}`)
        options.serial = env[SERIAL_ENV]
    }
    if (options.serial !== undefined) check(SERIAL_RE.test(options.serial), 'Invalid XDS110 serial')
    return { image, options }
}

if (require.main === module) {
    try {
        const { image, options } = parseArgs(process.argv.slice(2))
        preflight(Fs.readFileSync(image), options)
        console.log('Live preflight: PASS (read-only; no erase, write or reset)')
    } catch (err) {
        console.error(`CC2340 preflight rejected: ${err.message}`)
        process.exitCode = 1
    }
}

module.exports = { DEVICEID, PARTID, TARGET_OK, SERIAL_ENV, CCFG_FILE, RADIO_FILE,
    scanXds110, selectProbe, targetGuard, readOnlyCommands, openocdArgs,
    validateConnection, runOpenOcd, preflight, parseArgs }
