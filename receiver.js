import { readFile } from 'node:fs/promises';

export function crc16(bytes) {
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit=0;bit<8;bit++) crc = (((crc & 0x8000) ? (crc << 1)^0x1021 : crc << 1) & 0xffff);
  }
  return crc;
}

function encodeCobs(raw) {
  const output = [0];
  let codeAt = 0;
  for (const byte of raw) {
    if (!byte) {
      output[codeAt] = output.length - codeAt;
      codeAt = output.length;
      output.push(0);
    } else output.push(byte);
  }
  output[codeAt] = output.length - codeAt;
  output.push(0);
  return output;
}

export function frame(sequence,value,{corrupt=false}={}) {
  const raw = [1,sequence&255,sequence>>>8,value&255,(value>>8)&255];
  const crc = crc16(raw);
  raw.push(crc>>>8,crc&255);
  if (corrupt) raw[3] ^= 1;
  return encodeCobs(raw);
}

let compiled;
async function module() {
  if (!compiled) {
    compiled = readFile(new URL('./build/receiver.wasm', import.meta.url)).then(WebAssembly.compile)
      .catch((error)=>{ compiled=undefined; throw error; });
  }
  return compiled;
}

export async function readChunks(chunks) {
  const { exports:decoder } = await WebAssembly.instantiate(await module());
  const rows = [];
  let previous;
  let gaps = 0;
  let offset = 0;
  for await (const chunk of chunks) {
    for (const byte of chunk) {
      offset++;
      const result = decoder.push(byte);
      if (!result) continue;
      if (result<0) {
        rows.push({offset,sequence:null,measurement:null,state:({[-1]:'Malformed frame',[-2]:'CRC mismatch',[-3]:'Frame too long'})[result]});
        continue;
      }
      const sequence = decoder.sequence();
      const measurement = decoder.measurement();
      const delta = previous === undefined ? 1 : (sequence-previous)&65535;
      let state;
      if (!delta) state='Duplicate';
      else if (delta>=32768) state='Late sequence';
      else {
        state = delta===1 ? 'Accepted' : 'Accepted after gap';
        previous = sequence;
        gaps += delta-1;
      }
      rows.push({offset,sequence,measurement,state});
    }
  }
  return {rows,gaps};
}
