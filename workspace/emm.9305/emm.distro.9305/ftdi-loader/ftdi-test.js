const koffi = require('koffi');

const dll = koffi.load('C:/Windows/System32/ftd2xx.dll');

const FT_CreateDeviceInfoList = dll.func(
    'uint32_t __stdcall FT_CreateDeviceInfoList(_Out_ uint32_t *count)'
);

const FT_GetDeviceInfoDetail = dll.func(
    'uint32_t __stdcall FT_GetDeviceInfoDetail(' +
    'uint32_t index, ' +
    '_Out_ uint32_t *flags, ' +
    '_Out_ uint32_t *type, ' +
    '_Out_ uint32_t *id, ' +
    '_Out_ uint32_t *locId, ' +
    'char *serial, ' +
    'char *description, ' +
    '_Out_ void **handle)'
);

const count = [0];
let status = FT_CreateDeviceInfoList(count);

if (status !== 0) {
    throw new Error(`D2XX error: ${status}`);
}

console.log(`FTDI devices: ${count[0]}`);

for (let i = 0; i < count[0]; i++) {
    const flags = [0];
    const type = [0];
    const id = [0];
    const locId = [0];
    const serial = Buffer.alloc(16);
    const description = Buffer.alloc(64);
    const handle = [null];

    status = FT_GetDeviceInfoDetail(
        i, flags, type, id, locId,
        serial, description, handle
    );

    if (status !== 0) {
        throw new Error(`D2XX error: ${status}`);
    }

    console.log({
        index: i,
        serial: serial.toString().split('\0')[0],
        description: description.toString().split('\0')[0],
        type: type[0],
        locId: locId[0]
    });
}