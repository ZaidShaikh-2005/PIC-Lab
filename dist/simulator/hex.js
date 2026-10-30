// Intel HEX loader. Program addresses are byte addresses, including PIC18 config/EEPROM.
export function parseHex(text) {
  const flash = new Uint8Array(32768).fill(255), present = new Uint8Array(32768);
  const extra = new Map(); let base = 0, eof = false, bytes = 0, records = 0;
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim(); if (!line) continue;
    const fail = message => { throw Error(`HEX line ${i + 1}: ${message}`); };
    if (eof) fail('data appears after the end-of-file record.');
    if (!/^:[0-9a-f]+$/i.test(line) || line.length % 2 !== 1) fail('expected an Intel HEX record.');
    const raw = Uint8Array.from(line.slice(1).match(/../g), v => parseInt(v, 16));
    if (raw.length < 5 || raw.length !== raw[0] + 5) fail('record length does not match its byte count.');
    if ([...raw].reduce((s, b) => s + b, 0) % 256) fail('checksum is incorrect.');
    const count = raw[0], offset = raw[1] * 256 + raw[2], type = raw[3], data = raw.slice(4, -1);
    records++;
    if (type === 0) {
      for (let j = 0; j < count; j++) {
        const address = base + offset + j, value = data[j];
        if (address < 32768) {
          if (present[address] && flash[address] !== value) fail('conflicting data records.');
          if (!present[address]) bytes++;
          present[address] = 1; flash[address] = value;
        } else if ((address >= 0x200000 && address < 0x200008) ||
          (address >= 0x300000 && address < 0x30000e) || (address >= 0xf00000 && address < 0xf00100)) {
          if (extra.has(address) && extra.get(address) !== value) fail('conflicting configuration records.');
          extra.set(address, value);
        } else fail(`address 0x${address.toString(16)} is outside PIC18F4550 memory.`);
      }
    } else if (type === 1) { if (count || offset) fail('invalid end-of-file record.'); eof = true; }
    else if (type === 2 || type === 4) {
      if (count !== 2 || offset) fail('invalid extended-address record.');
      base = (data[0] * 256 + data[1]) * (type === 2 ? 16 : 65536);
    } else if (type === 3 || type === 5) {
      if (count !== 4 || offset) fail('invalid start-address record.'); // PIC reset vector remains 0.
    } else fail(`unsupported Intel HEX record type ${type}.`);
  }
  if (!eof) throw Error('HEX has no end-of-file record.');
  if (!bytes) throw Error('HEX has no PIC18 program bytes.');
  if (!present[0] || !present[1]) {
    if (present[0x0800]) {
      // Auto-insert dummy bootloader
      const jumps = [[0x0000, 0x0800], [0x0008, 0x0808], [0x0018, 0x0818]];
      for (const [addr, target] of jumps) {
        const k = target / 2;
        flash[addr] = k & 0xFF;
        flash[addr+1] = 0xEF;
        flash[addr+2] = (k >> 8) & 0xFF;
        flash[addr+3] = 0xF0;
        for(let i=0;i<4;i++) present[addr+i] = 1;
      }
      bytes += 12;
    } else {
      throw Error('HEX does not contain the reset vector at 0x0000. Use a complete device HEX, including a bootloader if required.');
    }
  }
  const config = Object.fromEntries([...extra].filter(([a]) => a >= 0x300000 && a < 0x30000e));
  return {flash, present, extra, bytes, records, config, xinst: !!((extra.get(0x300006) ?? 0) & 0x40)};
}
