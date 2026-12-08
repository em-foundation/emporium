import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as CompilerC from '@em.target.compiler/CompilerC.em'

export function generate(lm20 = false) {
    const tools = $property('em.build.ToolsHome', '')
    const suffix = process.platform === 'win32' ? '.exe' : ''
    const family = '../nordic.nrf54/nordic.distro.nrf54'
    const legacy = '../nordic.nrf54.riscv/nordic.distro.nrf54.riscv'
    const launcher = lm20 ? family + '/vpr-launcher-lm20.hex' : family + '/vpr-launcher.hex'
    const packageAddr = lm20 ? '0x001E5000' : '0x00008000'
    CompilerC.genScript({ arch: 'riscv', cpu: 'flpr' }, `
SREC="$TOOLS_HOME/srecord/bin/srec_cat${suffix}"
"$SREC" "$OUT/main.out.hex" -Intel -offset - -minimum-addr "$OUT/main.out.hex" -Intel -o "$OUT/main.out.bin" -Binary
"$SREC" ${launcher} -Intel "$OUT/main.out.bin" -Binary -offset ${packageAddr} -o "$OUT/merged.hex" -Intel`)

    let out = $outfile('nordic.distro.nrf54.riscv/startup.cpp')
    out.addFile('../nordic.nrf54.riscv/nordic.distro.nrf54.riscv/startup.cpp')
    out.close()
    //
    out = $outfile('nordic.distro.nrf54.riscv/REGS.hpp')
    out.addFile(lm20 ? family + '/REGS-LM20-FLPR.hpp.txt' : legacy + '/REGS.hpp.txt')
    out.close()
    //
    // Shared L15 drivers import the family register wrapper.
    out = $outfile('nordic.distro.nrf54/REGS.hpp')
    out.addText('#include "../nordic.distro.nrf54.riscv/REGS.hpp"' + "\n")
    out.close()
    //
    out = $outfile('linkcmd.ld')
    out.addFile(lm20 ? family + '/linkcmd-flpr-lm20.ld' : legacy + '/linkcmd.ld')
    out.close()
    //
    const ext = (process.platform === 'win32') ? '.exe' : 'Exe'
    out = $outfile('load.sh', 0o755)
    const exec = `${tools}/segger-jlink/JLink${ext}`
    if (lm20) {
        const jlink = $property('em.build.JLinkPath', exec)
        out.addText(`"${jlink}" -CommandFile ${family}/jlink-cmds-flpr-lm20`)
    } else {
        out.addText(`${exec} -CommandFile ${legacy}/jlink-cmds`)
    }
    out.close()
}
