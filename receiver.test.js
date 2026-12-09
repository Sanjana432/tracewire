import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {crc16,frame} from './receiver.js';
import {execFile} from 'node:child_process';
import {mkdtemp,rmdir,unlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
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

test('the public CLI streams a binary capture and preserves frame boundaries',async(t)=>{
  const location=await mkdtemp(join(tmpdir(),'tracewire-'));
  const path=join(location,'sensor.bin');
  t.after(async()=>{
    await unlink(path).catch(error=>{if (error.code!=='ENOENT') throw error;});
    await rmdir(location);
  });
  await writeFile(path,Buffer.from([...frame(3,12),...frame(4,13,{corrupt:true}),...frame(5,-90)]));
  const {stdout}=await promisify(execFile)(process.execPath,['cli.js',path,'2']);
  const {rows,gaps}=JSON.parse(stdout);
  assert.equal(gaps,1);
  assert.deepEqual(rows.map(row=>[row.sequence,row.measurement,row.state]),[
    [3,12,'Accepted'],[null,null,'CRC mismatch'],[5,-90,'Accepted after gap'],
  ]);
});
