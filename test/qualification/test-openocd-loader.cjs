'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const Fs = require('node:fs')
const Os = require('node:os')
const Path = require('node:path')
const Vm = require('node:vm')
const { spawnSync } = require('node:child_process')

const source = Fs.readFileSync(Path.join(__dirname,
    '../../workspace/ti.cc23xx/ti.distro.cc23xx/BuildC.em.ts'), 'utf8')
const generator = source.match(/^function genLoadScript\(\) \{[\s\S]*?^\}/m)?.[0]
assert.ok(generator, 'Could not locate BuildC load-script generator')
assert.match(source, /export function em\$generate\(\) \{[\s\S]*?\n    genLoadScript\(\)\n\}/)

const BOARD = 'ti.cc23xx://LP_EM_CC2340R5'
const TOOLS = '/opt/emporium/tools'
function generate(platform, arch, changes = {}) {
    const props = {
        'em.build.ToolsHome': TOOLS,
        'em.lang.BoardKind': BOARD,
        'em.build.Compiler': 'llvm',
        'em.build.BootFlash': false,
        ...changes,
    }
    let text = '', closed = false, opened = false
    const context = {
        process: { platform, arch },
        $property: (key, fallback) => props[key] ?? fallback,
        $outfile: (name, mode) => {
            assert.equal(opened, false)
            assert.equal(name, 'load.sh')
            assert.equal(mode, 0o755)
            opened = true
            return {
                addText(value) { assert.equal(closed, false); text += value },
                close() { closed = true },
            }
        },
    }
    Vm.runInNewContext(generator + '\ngenLoadScript()', context)
    assert.ok(opened && closed)
    return text
}

function legacy(platform) {
    const dslite = platform === 'win32' ? 'dslite.bat' :
        platform === 'linux' ? 'dslite-Cortex_M0P.sh' : 'dslite.sh'
    return TOOLS + '/ti-uniflash/' + dslite +
        ' -c ../ti.cc23xx/ti.distro.cc23xx/CC2340R5.ccxml .out/main.out\n'
}

test('qualified Linux ARM64 flash board selects the same OpenOCD helper for LLVM and GCC', () => {
    const script = generate('linux', 'arm64')
    assert.equal(generate('linux', 'arm64', { 'em.build.Compiler': 'gcc' }), script)
    assert.match(script, /^#!\/bin\/sh\nset -e\n/)
    assert.match(script, /exec node \.\.\/ti\.cc23xx\/ti\.distro\.cc23xx\/openocd-program\.cjs \.out\/main\.out --tools-home '\/opt\/emporium\/tools'/)
    assert.doesNotMatch(script, /dslite|ti-uniflash/)
    assert.doesNotMatch(script, /--serial/) // helper selects unique probe or environment serial
})

test('qualified Linux ARM64 SRAM LLVM setup selects the same guarded OpenOCD helper', () => {
    assert.equal(generate('linux', 'arm64', {
        'em.build.Compiler': 'llvm', 'em.build.BootFlash': true,
    }), generate('linux', 'arm64'))
})

test('unqualified hosts, boards and SRAM compilers retain the exact legacy loader', () => {
    for (const compiler of ['llvm', 'gcc']) {
        for (const bootFlash of [false, true]) {
            const setup = { 'em.build.Compiler': compiler, 'em.build.BootFlash': bootFlash }
            for (const [platform, arch] of [['linux', 'x64'], ['linux', 'arm'], ['win32', 'x64'],
                ['win32', 'arm64'], ['darwin', 'arm64'], ['darwin', 'x64']]) {
                assert.equal(generate(platform, arch, setup), legacy(platform))
            }
            for (const props of [
                { 'em.lang.BoardKind': 'LP_EM_CC2340R5' },
                { 'em.lang.BoardKind': 'ti.cc23xx://other-board' },
                { 'em.lang.BoardKind': '' },
            ]) assert.equal(generate('linux', 'arm64', { ...setup, ...props }), legacy('linux'))
        }
    }
    for (const compiler of ['gcc', '']) {
        assert.equal(generate('linux', 'arm64', {
            'em.build.Compiler': compiler, 'em.build.BootFlash': true,
        }), legacy('linux'))
    }
})

const sh = spawnSync('sh', ['-c', ':'])
test('generated script preserves paths with spaces/apostrophes and propagates helper failure',
    { skip: sh.status !== 0 }, () => {
    const root = Fs.mkdtempSync(Path.join(Os.tmpdir(), 'em-loader-'))
    try {
        const generated = Path.join(root, '.emscript')
        const bin = Path.join(root, 'bin')
        Fs.mkdirSync(generated)
        Fs.mkdirSync(bin)
        const tools = root + "/tools with space's $(not-a-command)"
        const file = Path.join(generated, 'load.sh')
        Fs.writeFileSync(file, generate('linux', 'arm64', { 'em.build.ToolsHome': tools }), { mode: 0o755 })
        Fs.writeFileSync(Path.join(bin, 'node'),
            '#!/bin/sh\nprintf "%s\\n" "$PWD" "$@"\nexit "${FAKE_STATUS:-0}"\n', { mode: 0o755 })
        const env = { ...process.env, PATH: bin + Path.delimiter + process.env.PATH, FAKE_STATUS: '37' }
        const r = spawnSync('sh', [file], { cwd: root, env, encoding: 'utf8' })
        assert.equal(r.status, 37, r.stderr)
        assert.deepEqual(r.stdout.trimEnd().split('\n'), [
            Fs.realpathSync(generated),
            '../ti.cc23xx/ti.distro.cc23xx/openocd-program.cjs',
            '.out/main.out', '--tools-home', tools,
        ])
    } finally { Fs.rmSync(root, { recursive: true, force: true }) }
})
