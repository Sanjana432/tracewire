import {mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
mkdirSync('build',{recursive:true});
const result = spawnSync(process.env.TRACEWIRE_RUSTC ?? 'rustc',[
  '--edition=2021','--target=wasm32-unknown-unknown','--crate-type=cdylib','-O',
  '-C','panic=abort','receiver.rs','-o','build/receiver.wasm'
],{stdio:'inherit'});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
