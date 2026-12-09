import {frame,readChunks} from './receiver.js';

export async function run({mode,chunk}) {
  if (!['clean','noise','wrap'].includes(mode)) throw new RangeError('Choose a serial trace.');
  if (!/^\d{1,2}$/.test(chunk ?? '') || Number(chunk)<1 || Number(chunk)>30) {
    throw new RangeError('Chunk size must be 1–30 bytes.');
  }
  const size = Number(chunk);
  const wire = mode==='wrap' ? [...frame(65535,-20),...frame(0,23),...frame(0,23),...frame(65534,21),...frame(1,24)] :
    [...frame(4,220),...(mode==='noise'
      ? [...frame(5,225,{corrupt:true}),5,1,0,...Array(26).fill(6),0]
      : frame(5,225)),...frame(6,-28)];
  const chunks = [];
  for (let index=0;index<wire.length;index+=size) chunks.push(wire.slice(index,index+size));
  const {rows,gaps} = await readChunks(chunks);
  const accepted = rows.filter(row=>row.state.startsWith('Accepted'));
  return {
    summary:'The Rust WebAssembly receiver keeps framing state across input chunks.',
    metrics:[['Accepted measurements',accepted.length],['Frames rejected',rows.filter(row=>row.sequence===null).length],['Sequence gaps',gaps],['Input chunks',chunks.length]],
    chart:{title:'Accepted sensor values (tenths of a unit)',points:accepted.map(row=>({label:'Sequence '+row.sequence,value:row.measurement,detail:'Byte '+row.offset+' · '+row.state}))},
    table:{title:'Receiver event log',columns:['Byte offset','Sequence','Measurement','Outcome'],rows:rows.map(row=>[row.offset,row.sequence,row.measurement,row.state])},
  };
}
