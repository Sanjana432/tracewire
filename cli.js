import {open} from 'node:fs/promises';
import {readChunks} from './receiver.js';

const raw = process.argv[2];
const sizeArg = process.argv[3] ?? '64';
const size = Number(sizeArg);
const limit = 64 * 1024;

async function* chunks(file) {
  const buffer = Buffer.alloc(size);
  let total = 0;
  while (true) {
    const {bytesRead} = await file.read(buffer);
    if (!bytesRead) return;
    total += bytesRead;
    if (total > limit) throw new RangeError('The raw capture exceeds 64 KiB.');
    yield buffer.subarray(0, bytesRead);
  }
}

try {
  if (!raw || process.argv.length>4 || !/^\d{1,3}$/.test(sizeArg) || size<1 || size>256) {
    throw new RangeError('Usage: node cli.js CAPTURE [CHUNK_BYTES from 1 to 256]');
  }
  const file = await open(raw, 'r');
  try {
    const meta = await file.stat();
    if (!meta.isFile() || meta.size>limit) throw new RangeError('Pass a raw local file of at most 64 KiB.');
    console.log(JSON.stringify(await readChunks(chunks(file)),null,2));
  } finally {
    await file.close();
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
