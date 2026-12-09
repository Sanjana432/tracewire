import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {crc16} from './receiver.js';
import {run} from './scenario.js';

test('reference CRC-16/CCITT-FALSE check value',()=>{
  assert.equal(crc16(Buffer.from('123456789')),0x29b1);
});

test('every chunk boundary yields the same decisions after CRC, framing, and length failures',async()=>{
  const expected = await run({mode:'noise',chunk:'1'});
  assert.deepEqual(expected.table.rows.map(row=>row[3]),['Accepted','CRC mismatch','Malformed frame','Frame too long','Accepted after gap']);
  assert.equal(expected.table.rows.at(-1)[2],-28);
  assert.equal(expected.metrics[2][1],1);
  for (let size=2;size<=30;size++) {
    const actual = await run({mode:'noise',chunk:String(size)});
    assert.deepEqual(actual.table.rows,expected.table.rows);
  }
});

test('16-bit wrap, duplicates, and late frames preserve sequence continuity',async()=>{
  const actual = await run({mode:'wrap',chunk:'9'});
  assert.deepEqual(actual.table.rows.map(row=>row[3]),['Accepted','Accepted','Duplicate','Late sequence','Accepted']);
  assert.equal(actual.metrics[2][1],0);
});
