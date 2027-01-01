'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const Fs = require('node:fs')
const Os = require('node:os')
const Path = require('node:path')
const Crypto = require('node:crypto')
const { spawnSync } = require('node:child_process')
const { PINS, supportedHost, provision } = require('../../scripts/provision-openocd.cjs')

const sha256 = bytes => Crypto.createHash('sha256').update(bytes).digest('hex')
const target = root => Path.join(root, 'tools', 'openocd')
const payload = {
    'bin/openocd': '#!/bin/sh\necho mock\n',
    'bin/openocd.real': '#!/bin/sh\necho mock-real\n',
    ['VERSION-' + PINS.version]: '',
}
const manifest = Object.entries(payload).map(([p, data]) => sha256(data) + '  ./' + p + '\n').join('')
const pins = { ...PINS, manifestSha256: sha256(manifest) }
const linuxOnly = { skip: process.platform !== 'linux' }

function rootFor(t) {
    const dir = Fs.mkdtempSync(Path.join(Os.tmpdir(), 'openocd-provision-test-'))
    t.after(() => Fs.rmSync(dir, { recursive: true, force: true }))
    return dir
}

function writePayload(dir) {
    Fs.mkdirSync(Path.join(dir, 'bin'), { recursive: true })
    for (const [p, bytes] of Object.entries(payload)) {
        Fs.writeFileSync(Path.join(dir, p), bytes, { mode: p.startsWith('bin/') ? 0o755 : 0o644 })
    }
    Fs.writeFileSync(Path.join(dir, 'SHA256SUMS'), manifest)
}

function noFetch() { throw new Error('unexpected download') }

test('non-Linux-ARM64 hosts are a complete no-op', async t => {
    const root = rootFor(t)
    const hosts = [['linux', 'x64'], ['linux', 'arm'], ['darwin', 'arm64'], ['darwin', 'x64'], ['win32', 'x64'], ['win32', 'arm64']]
    for (const [platform, arch] of hosts) {
        assert.equal(supportedHost(platform, arch), false)
        assert.equal(await provision({ root, platform, arch, fetchImpl: noFetch }), 'skipped')
    }
    assert.deepEqual(Fs.readdirSync(root), [])
    assert.equal(supportedHost('linux', 'arm64'), true)
})

test('valid existing installation is verified and reused without downloading', linuxOnly, async t => {
    const root = rootFor(t)
    writePayload(target(root))
    assert.equal(await provision({ root, platform: 'linux', arch: 'arm64', fetchImpl: noFetch, pins }), 'existing')
})

test('invalid existing installation is never overwritten', linuxOnly, async t => {
    const root = rootFor(t)
    writePayload(target(root))
    const file = Path.join(target(root), 'bin/openocd.real')
    Fs.appendFileSync(file, 'corruption')
    await assert.rejects(provision({ root, platform: 'linux', arch: 'arm64', fetchImpl: noFetch, pins }), /move it aside/)
    assert.match(Fs.readFileSync(file, 'utf8'), /corruption/)
})

test('wrong installer checksum fails before npm and cleans staging', linuxOnly, async t => {
    const root = rootFor(t)
    const fetchImpl = async () => new Response(Buffer.from('wrong installer'))
    await assert.rejects(provision({ root, platform: 'linux', arch: 'arm64', fetchImpl, pins }), /installer SHA-256 mismatch/)
    assert.deepEqual(Fs.readdirSync(Path.join(root, 'tools')), [])
})

test('npm extraction into isolated staging, manifest check and promotion', linuxOnly, async t => {
    const root = rootFor(t)
    const mock = Path.join(root, 'mock')
    Fs.mkdirSync(Path.join(mock, 'scripts'), { recursive: true })
    Fs.writeFileSync(Path.join(mock, 'package.json'), JSON.stringify({
        name: 'openocd', version: PINS.version, scripts: { install: 'node scripts/install.js' },
        files: ['scripts'],
    }))
    // Exercise the real npm lifecycle and the same relative tools directory
    // calculation as the published installer, without network or hardware.
    const script = `const Fs = require('node:fs'), Path = require('node:path')
const dir = Path.resolve(__dirname, '../../../tools/openocd')
Fs.mkdirSync(Path.join(dir, 'bin'), { recursive: true })
for (const [p, data] of Object.entries(${JSON.stringify(payload)})) {
    Fs.writeFileSync(Path.join(dir, p), data, { mode: p.startsWith('bin/') ? 0o755 : 0o644 })
}
Fs.writeFileSync(Path.join(dir, 'SHA256SUMS'), ${JSON.stringify(manifest)})\n`
    Fs.writeFileSync(Path.join(mock, 'scripts/install.js'), script)
    const pack = spawnSync('npm', ['pack', '--offline', '--ignore-scripts', '--quiet'], { cwd: mock, stdio: 'inherit' })
    assert.equal(pack.status, 0)
    const bytes = Fs.readFileSync(Path.join(mock, `openocd-${PINS.version}.tgz`))
    const fakeFetch = async () => new Response(bytes)
    const testPins = { ...pins, installerSha256: sha256(bytes) }
    const installRoot = Path.join(root, 'install')
    Fs.mkdirSync(installRoot)
    assert.equal(await provision({ root: installRoot, platform: 'linux', arch: 'arm64', fetchImpl: fakeFetch, pins: testPins }), 'installed')
    assert.deepEqual(Fs.readdirSync(Path.join(installRoot, 'tools')), ['openocd'])
    assert.equal(await provision({ root: installRoot, platform: 'linux', arch: 'arm64', fetchImpl: noFetch, pins: testPins }), 'existing')
    const invalidRoot = Path.join(root, 'invalid')
    Fs.mkdirSync(invalidRoot)
    await assert.rejects(provision({ root: invalidRoot, platform: 'linux', arch: 'arm64', fetchImpl: fakeFetch, pins: { ...testPins, manifestSha256: '0'.repeat(64) } }), /manifest does not match/)
    assert.deepEqual(Fs.readdirSync(Path.join(invalidRoot, 'tools')), [])
})
