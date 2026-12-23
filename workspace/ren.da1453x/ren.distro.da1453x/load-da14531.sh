
image=.out/main.out.bin
if [ ! -s "$image" ]; then
    echo 'Missing DA14531 SRAM image. Build the program first.' >&2
    exit 1
fi
image_size=$(wc -c < "$image")
if [ "$image_size" -gt 16384 ]; then
    echo 'Expected a nonempty DA14531 image that fits in SysRAM1 (16 KiB).' >&2
    exit 1
fi

# BootROM expects 70 50, four zero bytes, then the big-endian payload size.
flash_image=.out/main.out.spi.bin
"$SREC_CAT" \
    -generate 0 1 -constant 0x70 -generate 1 2 -constant 0x50 \
    -generate 2 6 -constant 0 \
    -generate 6 7 -constant "$((image_size >> 8))" \
    -generate 7 8 -constant "$((image_size & 0xFF))" \
    "$image" -binary -offset 8 -o "$flash_image" -binary

run_jlink() {
    "$JLINK" -Device DA14531 -If SWD -Speed 1000 -NoGui 1 -ExitOnError 1 "$@"
}

cat > .out/da14531-read-control.jlink <<'EOF'
exec DisableAutoUpdateFW
exec InhibitConnectRetries = 1
connect
halt
mem16 0x50000012 1
exit
EOF

if ! probe_log=$(run_jlink -CommandFile .out/da14531-read-control.jlink 2>&1); then
    printf '%s\n' "$probe_log" >&2
    exit 1
fi
ctrl=$(printf '%s\n' "$probe_log" | sed -n 's/^50000012 = \([[:xdigit:]]\{4\}\)[[:space:]]*$/\1/p')
serial=$(printf '%s\n' "$probe_log" | sed -n 's/^S\/N: \([0-9][0-9]*\)[[:space:]]*$/\1/p')
if [ -z "$ctrl" ] || [ -z "$serial" ]; then
    printf '%s\n' "$probe_log" >&2
    echo 'Could not read the DA14531 system control register or J-Link serial number.' >&2
    exit 1
fi

# Keep the board's debug and boot settings, then reset into BootROM.
reset_ctrl=$(printf '0x%04X' "$(( (0x$ctrl & 0xFFFC) | 0x8000 ))")
# J-Link's flash loader verifies as part of LoadFile.
cat > .out/da14531-load.jlink <<EOF
exec DisableAutoUpdateFW
exec InhibitConnectRetries = 1
connect
halt
loadfile $flash_image 0x16000000 noreset
w2 0x50000012 $reset_ctrl
exit
EOF

run_jlink -USB "$serial" -CommandFile .out/da14531-load.jlink
