'use strict'

const Fs = require('node:fs')
const Path = require('node:path')
const Crypto = require('node:crypto')
const { spawnSync } = require('node:child_process')

const PINS = Object.freeze({
    version: '0.12.0-dev.2761.cc2340.1',
    installerUrl: 'https://github.com/em-foundation/npm-packages/releases/download/resources/openocd-0.12.0-dev.2761.cc2340.1.tgz',
    installerSha256: '16cc4f16500f1032eb6c474bd036980c8eeed82cb2f428f58d634f632590fa61',
    manifestSha256: '049854b9205aba8ad161d152867d6b1d45a5038cda0f3d612e8d41e124297d41',
})

const ROOT = Path.resolve(__dirname, '..')

function supportedHost(platform = process.platform, arch = process.arch) {
    return platform === 'linux' && arch === 'arm64'
}

function sha256(bytes) {
    return Crypto.createHash('sha256').update(bytes).digest('hex')
}

function exists(path) {
    try {
        Fs.lstatSync(path)
        return true
    } catch (err) {
        if (err.code === 'ENOENT') return false
        throw err
    }
}

function run(command, args, cwd) {
    const result = spawnSync(command, args, { cwd, stdio: 'inherit' })
    if (result.error) throw result.error
    if (result.status !== 0) {
        throw new Error(`${command} failed (${result.signal || result.status})`)
    }
}

// The manifest hash is pinned independently of the ZIP's internal checksums.
// This also checks all regular files after npm extraction, not just a version marker.
function verifyPayload(dir, pins = PINS) {
    const manifest = Path.join(dir, 'SHA256SUMS')
    if (sha256(Fs.readFileSync(manifest)) !== pins.manifestSha256) {
        throw new Error('OpenOCD manifest does not match the qualified Linux ARM64 payload')
    }
    if (!Fs.statSync(Path.join(dir, 'VERSION-' + pins.version)).isFile()) {
        throw new Error('Missing OpenOCD version marker')
    }
    for (const name of ['bin/openocd', 'bin/openocd.real']) {
        const file = Path.join(dir, name)
        if (!Fs.statSync(file).isFile()) throw new Error(`Not a file: ${file}`)
        Fs.accessSync(file, Fs.constants.X_OK)
    }
    run('sha256sum', ['--check', '--strict', '--quiet', 'SHA256SUMS'], dir)
}

function installNpm(stage, installer) {
    // Under npm postinstall, use the same npm executable as the parent.
    const npm = process.env.npm_execpath
    const args = [
        'install', '--prefix', stage, '--foreground-scripts',
        '--no-save', '--package-lock=false', '--no-audit', '--no-fund', installer,
    ]
    if (npm) run(process.execPath, [npm, ...args], stage)
    else run('npm', args, stage)
}

async function provision({
    root = ROOT,
    platform = process.platform,
    arch = process.arch,
    fetchImpl = globalThis.fetch,
    pins = PINS,
} = {}) {
    // Gate before checking directories or performing any IO.
    if (!supportedHost(platform, arch)) return 'skipped'

    const tools = Path.join(root, 'tools')
    const target = Path.join(tools, 'openocd')
    if (exists(target)) {
        try {
            verifyPayload(target, pins)
        } catch (err) {
            throw new Error(`Existing ${target} is not the verified package; move it aside before retrying: ${err.message}`)
        }
        console.log(`OpenOCD ${pins.version} (linux-arm64): already verified`)
        return 'existing'
    }

    Fs.mkdirSync(tools, { recursive: true })
    // Keep the npm project and its lock/cache state separate from Emporium.
    // The published installer writes tools/openocd inside this staging project.
    const stage = Fs.mkdtempSync(Path.join(tools, '.openocd-provision-'))
    try {
        Fs.writeFileSync(Path.join(stage, 'package.json'), JSON.stringify({
            name: 'emporium-openocd-stage', version: '0.0.0', private: true,
        }) + '\n', { flag: 'wx' })
        const installer = Path.join(stage, `openocd-${pins.version}.tgz`)
        console.log(`Provisioning OpenOCD ${pins.version} (linux-arm64)`)
        const response = await fetchImpl(pins.installerUrl, { signal: AbortSignal.timeout(120000) })
        if (!response.ok) throw new Error(`OpenOCD installer download failed: HTTP ${response.status}`)
        const bytes = Buffer.from(await response.arrayBuffer())
        if (sha256(bytes) !== pins.installerSha256) {
            throw new Error('OpenOCD installer SHA-256 mismatch')
        }
        Fs.writeFileSync(installer, bytes, { flag: 'wx' })
        installNpm(stage, installer)
        const staged = Path.join(stage, 'tools', 'openocd')
        verifyPayload(staged, pins)

        // Never silently replace an existing (possibly manually installed) tool.
        // Both paths are on the same filesystem. GNU mv -n may report success
        // for a skipped move, so confirm that the staged directory moved.
        if (exists(target)) throw new Error(`OpenOCD destination appeared during provisioning: ${target}`)
        run('mv', ['-T', '--no-clobber', staged, target], tools)
        if (exists(staged)) throw new Error(`OpenOCD destination already exists: ${target}`)
        console.log(`OpenOCD ${pins.version} (linux-arm64): installed and verified`)
        return 'installed'
    } finally {
        Fs.rmSync(stage, { recursive: true, force: true })
    }
}

async function main() {
    const args = process.argv.slice(2)
    const optional = args.length === 1 && args[0] === '--optional'
    if (args.length && !optional) {
        console.error('Usage: node scripts/provision-openocd.cjs [--optional]')
        process.exitCode = 2
        return
    }
    try {
        await provision()
    } catch (err) {
        console.error(`OpenOCD ARM64 provisioning ${optional ? 'warning' : 'failed'}: ${err.message}`)
        if (optional) {
            console.error('Other Emporium tools are unaffected; CC2340 ARM64 loading requires a verified OpenOCD installation.')
            console.error('Retry with: node scripts/provision-openocd.cjs')
        } else process.exitCode = 1
    }
}

if (require.main === module) main()

module.exports = { PINS, supportedHost, verifyPayload, provision }
