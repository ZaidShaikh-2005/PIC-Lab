import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buttonMap,keypadMap,unmappedButtons,setups} from '../dist/simulator/pcb-map.js';
import {DevBoard} from '../dist/simulator/board.js';
import {PIC18} from '../dist/simulator/pic18.js';
import {parseHex} from '../dist/simulator/hex.js';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const pcb=read('../dist/assets/board.json'),netlist=read('../dist/simulator/assets/proteus-netlist.json');
const component=ref=>pcb.components.find(c=>c.ref===ref);

test('Physical keypad mapping matches both actual exported pad nets for all twelve keys',()=>{
 const mapping=keypadMap(pcb,netlist);assert.equal(Object.keys(mapping).length,12);assert.equal(new Set(Object.values(mapping)).size,12);
 for(const [ref,id]of Object.entries(mapping)){
  const actual=component(ref).pads.map(p=>p.net.replace(/^\//,'')).sort();
  const model=netlist.components.find(c=>c.id===id).pins.map(p=>p.net).sort();assert.deepEqual(model,actual,ref);
 }
});
test('Physical RC0/RC1/RC2 buttons execute uploaded firmware and drive the corresponding PCB LEDs',()=>{
 const board=new DevBoard(structuredClone(netlist));
 const cpu=new PIC18(parseHex(readFileSync(new URL('../dist/simulator/examples/buttons-leds.hex',import.meta.url),'utf8')),board);
 board.inputs.dips={DSW1:255,DSW2:0,DSW3:0};board.invalidate();
 for(const [index,ref]of ['SW16','SW17','SW18'].entries()){
  const resistor=component('R'+(28+index));assert.equal(resistor.pads[0].net,'/RC'+index);
  assert.equal(component(ref).pads[1].net,resistor.pads[1].net);
  board.setInput('button',{id:buttonMap[ref],down:true});cpu.run(5000);assert.equal(board.snapshot().leds[index],true,ref);
  board.setInput('button',{id:buttonMap[ref],down:false});cpu.run(5000);assert.equal(board.snapshot().leds[index],false,ref);
 }
});
test('Known SW19 export mismatch remains explicit instead of silently mapping RC3 to RE2',()=>{
 assert.equal(component('R31').pads[0].net,'/RC3');assert.ok(!component('U2').pads.some(p=>p.net==='/RC3'));
 assert.equal(buttonMap.SW19,undefined);assert.match(unmappedButtons.SW19,/RE2/);
});
test('Every experiment references components actually present on the supplied PCB',()=>{
 for(const setup of Object.values(setups))for(const ref of setup.refs)assert.ok(component(ref),ref);
 const nets=component('J21').pads.map(p=>p.net);assert.deepEqual(nets.slice(0,4),['/O1','/O2','/O3','/O4']);
 assert.equal(component('J7').pads.find(p=>p.number==='5').net,'/RC2');
 assert.equal(component('J19').pads.find(p=>p.number==='3').net,'GND');
});
