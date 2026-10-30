import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutDipTargets} from '../dist/simulator/pcb-controls.js';

test('DIP hit areas map each rocker to one disjoint on-board click region',()=>{
 const rect={x:10,y:20,w:80,h:12};
 const points=Array.from({length:8},(_,bit)=>({bit,x:15+bit*10,y:26}));
 const targets=layoutDipTargets(points,rect);
 assert.equal(targets.length,8);
 assert.deepEqual(targets.map(t=>t.bit),[0,1,2,3,4,5,6,7]);
 assert.equal(targets[0].left,0);assert.equal(targets.at(-1).left+targets.at(-1).width,80);
 for(let i=1;i<targets.length;i++)assert.equal(targets[i-1].left+targets[i-1].width,targets[i].left);
});

test('DIP hit areas also work when a component bank is vertical',()=>{
 const rect={x:30,y:5,w:12,h:50};
 const targets=layoutDipTargets([{bit:2,x:36,y:45},{bit:0,x:36,y:15},{bit:1,x:36,y:30}],rect);
 assert.deepEqual(targets.map(t=>t.bit),[0,1,2]);
 assert.deepEqual(targets.map(t=>t.top),[0,17.5,32.5]);
 assert.deepEqual(targets.map(t=>t.height),[17.5,15,17.5]);
});
