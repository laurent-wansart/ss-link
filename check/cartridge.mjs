// Builds two free programs to try the app with, without any game: a 3DS cartridge around the machine code of sessions.s,
// and the smallest DS program that starts (the one the project's own tests use: `idleRom`, in test-rom.ts).
/** sessions.s, assembled with `clang --target=armv6k-none-eabi`. */
const CODE = Buffer.from(
  [
    '704f1dee804084e26c729fe58f1f8fe22d0000ef0150a0e160029fe5000084e52000a0e3040084e50500a0e1320000ef4c029fe5000084e5861f8fe2002091e5',
    '042084e5042091e5082084e50700a0e30c0084e50000a0e3100084e50500a0e1320000ef0c6094e518029fe5000084e52000a0e3040084e50600a0e1320000ef',
    '460000eb000050e30e00000af8019fe5000084e5020ca0e3040084e50800a0e3080084e50c0084e50b00a0e3100084e5140084e50000a0e3180084e50600a0e1',
    '320000ef350000eb088094e50c9094e5651f8fe2402087e2090c91e8090c82e80130a0e33c0000eb000050e30d00001a98019fe5000084e50000a0e3040084e5',
    '080084e51000a0e30c0084e5430fa0e3100084e5400087e2140084e50b00a0e1320000ef420000eb4a00d7e5010080e24a00c7e50630a0e3270000eb080087e5',
    '000050e30f00001a44019fe5000084e50000a0e3040084e5080084e51000a0e30c0084e50100a0e3100084e524019fe5140084e5400087e2180084e50b00a0e1',
    '320000ef2a0000eb0100a0e3000087e504019fe50010a0e30a0000effbffffeaf8009fe5000084e50400a0e3040084e50100a0e3080084e50c0084e5e0009fe5',
    '100084e59c008fe2140084e50600a0e1320000ef040094e51eff2fe1c4009fe5000084e50000a0e3040084e5088084e50c9084e50300a0e3100084e50600a0e3',
    '140084e5183084e50000a0e31c0084e594009fe5200084e540008fe2240084e50600a0e1320000ef040094e50cb094e51eff2fe174009fe5000084e50b00a0e1',
    '320000ef0b00a0e1230000ef1eff2fe17372763a000000a066733a55534552002f6d61696e000000000000a073657373696f6e733a2030202020202000201000',
    '02000100000105000200010880010f08c2000208020103080a0100000024f400c2000c0802400000c20102080288010000000808',
  ].join(''),
  'hex',
);
export const TITLE = ['00040000', '0ff3ff00'];
const ID = BigInt(`0x${TITLE.join('')}`);
const ascii = (to, text, at) => to.write(text, at, 'latin1');

export function sessionsCartridge() {
  const code = Buffer.concat([CODE, Buffer.alloc(0x3000 - CODE.length)]);
  const ex = Buffer.alloc(0x800); // extended header: where the program goes in memory and what it may do
  ascii(ex, 'sessions', 0);
  [[0x10, 0x00100000], [0x20, 0x00101000], [0x30, 0x00102000]].forEach(([at, address]) => [address, 1, 0x1000].forEach((v, i) => ex.writeUInt32LE(v, at + i * 4)));
  ex.writeUInt32LE(0x4000, 0x1c);
  ex.writeBigUInt64LE(0x40000n, 0x1c0);
  ex.writeBigUInt64LE(ID, 0x1c8);
  ex.writeBigUInt64LE(ID, 0x200);
  ex.writeUInt32LE(2, 0x208);
  ex[0x20f] = 0x30;
  const may = [0xf0ffffff, 0xf1ffffff, 0xf2ffffff, 0xf3ffffff, 0xf4ffffff, 0xf500ffff, 0xfe000200, 0xff000100];
  for (let i = 0; i < 28; i++) ex.writeUInt32LE(may[i] ?? 0xffffffff, 0x370 + i * 4);
  const exefs = Buffer.alloc(0x200);
  ascii(exefs, '.code', 0);
  exefs.writeUInt32LE(code.length, 12);
  const files = exefs.length + code.length;
  const ncch = Buffer.alloc(0x200);
  ascii(ncch, 'NCCH', 0x100);
  ncch.writeUInt32LE((0xa00 + files) / 0x200, 0x104);
  ncch.writeBigUInt64LE(ID, 0x108);
  ncch.writeBigUInt64LE(ID, 0x118);
  ascii(ncch, 'CTR-P-ZZZZ', 0x150);
  ncch.writeUInt32LE(0x400, 0x180);
  [ncch[0x18c], ncch[0x18d], ncch[0x18f]] = [1, 2, 6];
  ncch.writeUInt32LE(0xa00 / 0x200, 0x1a0);
  ncch.writeUInt32LE(files / 0x200, 0x1a4);
  const program = Buffer.concat([ncch, ex, exefs, code]);
  const cartridge = Buffer.alloc(0x4000);
  ascii(cartridge, 'NCSD', 0x100);
  cartridge.writeUInt32LE((cartridge.length + program.length) / 0x200, 0x104);
  cartridge.writeBigUInt64LE(ID, 0x108);
  cartridge.writeUInt32LE(cartridge.length / 0x200, 0x120);
  cartridge.writeUInt32LE(program.length / 0x200, 0x124);
  return Buffer.concat([cartridge, program]);
}

export function idleDs() {
  const rom = Buffer.alloc(0x20000);
  ascii(rom, 'QUIETA', 0);
  ascii(rom, 'AAAA00', 0x0c);
  for (const [header, at, address] of [[0x20, 0x200, 0x02000000], [0x30, 0x8000, 0x02380000]]) {
    [at, address, address, 0x200].forEach((v, i) => rom.writeUInt32LE(v, header + i * 4));
    rom.writeUInt32LE(0xeafffffe, at); // an endless loop
  }
  rom.writeUInt32LE(rom.length, 0x80);
  rom.writeUInt32LE(0x4000, 0x84);
  return rom;
}
