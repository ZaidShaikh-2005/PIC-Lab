import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Worker} from 'node:worker_threads';

async function harness(t){
  const worker=new Worker(new URL('./helpers/node-worker.mjs',import.meta.url),{workerData:{entry:new URL('../dist/simulator/worker.js',import.meta.url).href}});
  t.after(()=>worker.terminate());
  let queued=[],pending=[];
  worker.on('message',m=>{const i=pending.findIndex(p=>p.matches(m));if(i>=0){const p=pending.splice(i,1)[0];queued=[];clearTimeout(p.timer);p.resolve(m)}else queued.push(m)});
  worker.on('error',e=>{for(const p of pending){clearTimeout(p.timer);p.reject(e)}pending=[]});
  const next=matches=>{const i=queued.findIndex(matches);if(i>=0){const m=queued[i];queued.splice(0,i+1);return Promise.resolve(m)}return new Promise((resolve,reject)=>{const p={matches,resolve,reject};p.timer=setTimeout(()=>{pending=pending.filter(q=>q!==p);reject(Error('Worker result timed out.'))},6000);pending.push(p)})};
  const send=(type,data={})=>worker.postMessage({type,...data});
  send('init');await next(m=>m.type==='state');
  return {send,next,load:async(name,preset)=>{send('load',{name:name+'.hex',text:await readFile(new URL('../dist/simulator/examples/'+name+'.hex',import.meta.url),'utf8'),autoRun:false,preset});return next(m=>m.type==='state'&&m.filename===name+'.hex')}};
}

test('Real simulation worker loads HEX, runs buttons, pauses, resets, and preserves firmware after a bad upload',{timeout:15000},async t=>{
  const h=await harness(t);const initial=await h.load('buttons-leds','buttons');assert.equal(initial.cpu.pc,0);assert.equal(initial.running,false);
  h.send('run');await h.next(m=>m.type==='state'&&m.running&&m.cpu.cycles>100);
  h.send('input',{kind:'button',value:{id:18,down:true}});
  const pressed=await h.next(m=>m.type==='state'&&m.board.leds[0]);assert.equal(pressed.board.inputs.pressed.includes(18),true);
  h.send('pause');const paused=await h.next(m=>m.type==='state'&&!m.running);assert.ok(paused.cpu.instructions>0);
  h.send('load',{name:'bad.hex',text:':02000000420E00\n:00000001FF',autoRun:true});const invalid=await h.next(m=>m.type==='error');assert.match(invalid.message,/checksum/i);
  const preserved=await h.next(m=>m.type==='state');assert.equal(preserved.filename,'buttons-leds.hex');assert.equal(preserved.cpu.pc,paused.cpu.pc);
  h.send('reset');const reset=await h.next(m=>m.type==='state'&&m.cpu.cycles===0);assert.equal(reset.running,false);assert.equal(reset.cpu.pc,0);
  h.send('input',{kind:'power',value:false});await h.next(m=>m.type==='state'&&!m.board.inputs.power);
  h.send('step');assert.match((await h.next(m=>m.type==='error')).message,/power on/i);
});

test('Breakpoints remain resumable and holding MCLR suspends execution until release',{timeout:15000},async t=>{
  const h=await harness(t);await h.load('buttons-leds','buttons');
  h.send('breakpoint',{value:2});await h.next(m=>m.type==='state');h.send('run');
  const at=await h.next(m=>m.type==='state'&&!m.running&&m.cpu.pc===2);assert.equal(at.error,null);await h.next(m=>m.type==='notice');
  h.send('step');const stepped=await h.next(m=>m.type==='state'&&m.cpu.pc===4);assert.equal(stepped.error,null);
  h.send('breakpoint',{value:null});await h.next(m=>m.type==='state');h.send('run');await h.next(m=>m.type==='state'&&m.running);
  h.send('input',{kind:'button',value:{id:38,down:true}});const held=await h.next(m=>m.type==='state'&&m.board.inputs.pressed.includes(38));assert.equal(held.cpu.pc,0);assert.equal(held.cpu.cycles,0);
  const stillHeld=await h.next(m=>m.type==='state'&&m.board.inputs.pressed.includes(38));assert.equal(stillHeld.cpu.cycles,0);
  h.send('input',{kind:'button',value:{id:38,down:false}});await h.next(m=>m.type==='state'&&!m.board.inputs.pressed.includes(38)&&m.cpu.cycles>100);
  h.send('pause');await h.next(m=>m.type==='state'&&!m.running);
});
