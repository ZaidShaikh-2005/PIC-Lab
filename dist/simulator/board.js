import {LCD1602,I2CBus} from './devices.js?v=8';
import {Esp8266} from './esp.js?v=14';
const rails=new Set(['GND','5V','VCC','VDD','VCC-WIFI']);
export class DevBoard {
 constructor(netlist){
   this.netlist=netlist;this.components=netlist.components;this.byId=new Map(this.components.map(c=>[c.id,c]));this.byRef=new Map(this.components.filter(c=>c.ref).map(c=>[c.ref,c]));
   // Power symbols are implicit pins in the saved Proteus records.
   this.byId.get(72).pins[0].net='5V';this.byId.get(187).pins[1].net='GND';
   this.names=[...new Set(this.components.flatMap(c=>c.pins.map(p=>p.net)).filter(Boolean))];this.index=new Map(this.names.map((n,i)=>[n,i]));this.base=Int16Array.from(this.names,(_,i)=>i);
   this.inputs={dips:{DSW1:0,DSW2:255,DSW3:31},jumpers:{JP1:false,JP2:false,JP3:false,JP4:false,JP5:false},pressed:[],pot:.5,temperature:26,contrast:.65,pcfAddress:0x20,power:true,mux:'rs232',digital:{},analog:{}};
   this.resistors=[];this.weak=[];this.warnings=[];this.warningSet=new Set();this.uart='';this.events=[];this.esp=new Esp8266(this);this.lcd=new LCD1602();this.bus=new I2CBus(this);this.motor={angle:0,steps:0,pattern:0,lastVector:null};this.dirty=true;this.ports=[0,0,0,0,0];
   for(const c of this.components)if(c.symbol==='RES'){
     const [a,b]=c.pins.map(p=>p.net);if(!a||!b)continue;
     const raw=c.value||'1000',ohms=parseFloat(raw)*(raw.includes('k')?1000:raw.includes('M')?1e6:1);
     this.resistors.push([a,b,1/Math.max(1,ohms||1000)]);
   }
   this.trace=[];this.traceLevel=null;this.buzzTrace=[];this.buzzLevel=0;this.digitHold=[0,0];this.digitTime=[-1,-1];
   this.mcu=this.byRef.get('U1');this.mcuPins=this.mcu.pins.filter(p=>/^R[ABCDE]\d/.test(p.name)).map(p=>({...p,port:'ABCDE'.indexOf(p.name[1]),bit:Number(p.name[2])}));
   this.keypad=this.components.filter(c=>c.symbol==='BUTTON'&&c.pins.every(p=>p.net?.startsWith('DIP.'))).sort((a,b)=>b.y-a.y||a.x-b.x);
   this.buttons=this.components.filter(c=>c.symbol==='BUTTON'&&!c.ref&&!this.keypad.includes(c)&&c.pins.some(p=>p.net==='GND')).sort((a,b)=>b.y-a.y);
 }
 attach(cpu){this.cpu=cpu}
 root(parent,n){while(parent[n]!==n)n=parent[n];return n}
 union(parent,a,b){if(a!==undefined&&b!==undefined)parent[this.root(parent,b)]=this.root(parent,a)}
 invalidate(){this.dirty=true}
 warn(message){if(!this.warningSet.has(message)){this.warningSet.add(message);this.warnings.push(message);if(this.warnings.length>20)this.warnings.shift()}}
 resetOutputs(){this.lcd.reset();this.bus.reset();this.motor={angle:0,steps:0,pattern:0,lastVector:null};this.trace=[];this.traceLevel=null;this.buzzTrace=[];this.buzzLevel=0;this.digitHold=[0,0];this.digitTime=[-1,-1];this.uart='';this.events=[];this.esp?.reset();this.warnings=[];this.warningSet.clear();this.invalidate();this.resolve()}
 setInput(kind,value){
   if(kind==='dip'){const {ref,bit,on}=value;this.inputs.dips[ref]=on?this.inputs.dips[ref]|(1<<bit):this.inputs.dips[ref]&~(1<<bit)}
   else if(kind==='button'){const set=new Set(this.inputs.pressed);value.down?set.add(value.id):set.delete(value.id);this.inputs.pressed=[...set];if(value.id===38&&value.down&&this.cpu)this.cpu.reset()}
   else if(kind==='jumper')this.inputs.jumpers[value.ref]=value.on;
   else if(kind==='digital')this.inputs.digital[value.pin]=value.value;
   else if(kind==='analog')this.inputs.analog[value.channel]=value.value;
   else if(kind in this.inputs)this.inputs[kind]=value;
   this.invalidate();this.portsChanged();if(this.cpu){this.cpu.pinInterrupts();this.cpu.peripherals.pinEdges()}
 }
 portsChanged(){this.invalidate();this.resolve();if(!this.cpu)return;
   if(!(this.cpu.ram[0xfc6]&32)){
     const r=this.cpu.ram,sda=r[0xf93]&1?1:r[0xf8a]&1,scl=r[0xf93]&2?1:(r[0xf8a]>>1)&1;
     this.bus.edges(scl,sda);this.invalidate();
   }
   const r=this.cpu.ram,c=r[0xf8b],tris=r[0xf94],gate=this.inputs.dips.DSW3;
   const out=bit=>!(tris&(1<<bit))?((c>>bit)&1):0;
   const e=gate&8?out(2):0,rw=gate&4?out(0):0,rs=gate&2?out(1):0;
   let data=0;for(let i=0;i<8;i++)if(this.inputs.dips.DSW2&(1<<i))data|=((this.ports[3]>>i)&1)<<i;
   this.lcd.edge(e,rw,rs,data,this.cpu.cycles*4/this.cpu.frequency);
   const time=this.cpu.cycles*4/this.cpu.frequency,d=this.ports[3],segment=[1,0,5,6,7,2,3,4].reduce((a,bit,i)=>a|((d>>bit&1)<<i),0);
   for(const [i,pin] of [[0,'RA1'],[1,'RA0']])if(this.level(pin)){this.digitHold[i]=segment;this.digitTime[i]=time;}
   const level=this.ports[2]>>2&1;if(level!==this.traceLevel){this.trace.push({t:time,v:level});if(this.trace.length>400)this.trace.shift();this.traceLevel=level;}
   const buzz=this.inputs.power&&!(r[0xf96]&1)?r[0xf8d]&1:0;if(buzz!==this.buzzLevel){this.buzzTrace.push({t:time,v:buzz});if(this.buzzTrace.length>64)this.buzzTrace.shift();this.buzzLevel=buzz;}
 }
 resolve(){if(!this.dirty)return;this.dirty=false;
   const parent=this.base.slice(),link=(a,b)=>this.union(parent,this.index.get(a),this.index.get(b));
   for(const ref of ['DSW1','DSW2','DSW3']){const c=this.byRef.get(ref),n=c.pins.length/2,mask=this.inputs.dips[ref];for(let i=0;i<n;i++)if(mask&(1<<i))link(c.pins[i].net,c.pins[i+n].net)}
   for(const [ref,on] of Object.entries(this.inputs.jumpers))if(on){const c=this.byRef.get(ref);if(c)link(c.pins[0].net,c.pins[1].net)}
   for(const id of this.inputs.pressed){const c=this.byId.get(id);if(c)link(c.pins[0].net,c.pins[1].net)}
   const mux=this.byRef.get('SW23');link(mux.pins[0].net,mux.pins[this.inputs.mux==='rs232'?2:1].net);
   const lows=new Uint8Array(parent.length),highs=new Uint8Array(parent.length),weakLow=new Uint8Array(parent.length),weakHigh=new Uint8Array(parent.length);
   const drive=(net,value,strong=true)=>{const n=this.index.get(net);if(n===undefined)return;const root=this.root(parent,n);(strong?(value?highs:lows):(value?weakHigh:weakLow))[root]=1};
   drive('GND',0);if(this.inputs.power)for(const n of ['5V','VCC','VDD','VCC-WIFI'])drive(n,1);
   for(const [net,value] of this.weak)if(!value||this.inputs.power)drive(net,value,false);
   if(this.cpu&&this.inputs.power){const r=this.cpu.ram;
     for(const p of this.mcuPins){if(!p.net)continue;
       const pin='R'+p.name.slice(1,3),override=this.inputs.digital[pin];
       if(override!==undefined&&override!==null)drive(p.net,Number(override));
       if(!(r[0xf92+p.port]&(1<<p.bit))){let v=(r[0xf89+p.port]>>p.bit)&1;
         if(p.port===2&&p.bit===2){const pwm=this.cpu.peripherals.pwm();if(pwm!==null)v=pwm}
         if(!(p.port===1&&p.bit<2&&r[0xfc6]&32))drive(p.net,v);
       }else if(p.port===1&&!(r[0xff1]&128))drive(p.net,1,false);
     }
     if(this.bus.bit.drive&&!(r[0xfc6]&32))drive('I2C_SDA',0);
     if(r[0xfc6]&32){drive('I2C_SCL',1,false);drive('I2C_SDA',1,false)}
     const exp=this.byRef.get('U2');for(let i=0;i<8;i++){const p=exp.pins.find(p=>p.name==='P'+i);drive(p.net,(this.bus.pcf>>i)&1,!(this.bus.pcf&(1<<i)))}
     // LCD drives PORTD only during read cycles. It releases the bus otherwise.
     if(this.lcd.lastE&&this.inputs.dips.DSW3&4&&r[0xf8b]&1){const byte=this.lcd.output(this.cpu.cycles*4/this.cpu.frequency);
       for(let i=0;i<8;i++)if(this.inputs.dips.DSW2&(1<<i))drive('D'+i,(byte>>i)&1);}
   }
   const roots=Int16Array.from(parent,(_,i)=>this.root(parent,i)),volts=Float64Array.from(parent,(_,i)=>this.voltages?.[i]??0),adj=Array.from(parent,()=>[]);
   for(const [a,b,g] of this.resistors){const x=roots[this.index.get(a)],y=roots[this.index.get(b)];if(x!==y){adj[x].push([y,g]);adj[y].push([x,g]);}}
   const nodes=[...new Set(roots)],unknown=[];this.conflicts=[];
   for(const i of nodes){if(lows[i]||highs[i]){volts[i]=lows[i]?0:5;if(lows[i]&&highs[i])this.conflicts.push(this.names[i]);}else unknown.push(i);}
   // A resistor carries current; it does not short two push-pull output pins.
   // Solve the ideal DC resistor network, fixing driven GPIO and supply nodes.
   for(let pass=0;pass<24;pass++){let delta=0;for(const i of unknown){let g=0,total=0;
     if(weakHigh[i]){g+=1/50000;total+=5/50000}if(weakLow[i])g+=1/50000;
     for(const [j,conductance] of adj[i]){g+=conductance;total+=volts[j]*conductance;}
     const value=g?total/g:0;delta=Math.max(delta,Math.abs(value-volts[i]));volts[i]=value;
   }if(delta<.002)break;}
   this.voltages=Float64Array.from(roots,i=>volts[i]);this.levels=Uint8Array.from(this.voltages,v=>v>=2.5?1:0);
   if(this.conflicts.length)this.warn('Pins are driving opposite levels on a connected net. Check DIP/jumper settings and the TRIS registers.');
   for(let i=0;i<5;i++)this.ports[i]=0;for(const p of this.mcuPins)if(p.net&&this.level(p.net))this.ports[p.port]|=1<<p.bit;
 }
 level(net){return this.levels?.[this.index.get(net)]??0}
 readPort(i){this.resolve();let v=this.ports[i];if(i===2&&this.cpu){const pwm=this.cpu.peripherals.pwm();if(pwm!==null&&!(this.cpu.ram[0xf94]&4))v=(v&~4)|(pwm<<2)}return v;}
 analog(channel){if(this.inputs.analog[channel]!==undefined)return this.inputs.analog[channel];
   if(channel===4&&this.inputs.jumpers.JP2)return this.inputs.pot*5;
   if(channel===6&&this.inputs.jumpers.JP3)return this.inputs.temperature*.01;
   return 0;}
 serialOut(byte){this.uart+=String.fromCharCode(byte);if(this.uart.length>12000)this.uart=this.uart.slice(-10000);this.esp.feed(byte)}
 now(){return this.cpu?this.cpu.cycles*4/this.cpu.frequency:0}
 schedule(seconds,fn){const t=this.now()+seconds,i=this.events.findIndex(e=>e.t>t);this.events.splice(i<0?this.events.length:i,0,{t,fn})}
 pump(){const t=this.now();while(this.events.length&&this.events[0].t<=t)this.events.shift().fn()}
 // IR remote (NEC protocol) as a TSOP receiver output on RB0/INT0: idle high, active-low pulse train.
 sendIR(address,command){const bits=[],push=v=>{for(let i=0;i<8;i++)bits.push((v>>i)&1)};push(address&255);push(~address&255);push(command&255);push(~command&255);
  const pulses=[[0,9000],[1,4500]];for(const b of bits)pulses.push([0,560],[1,b?1690:560]);pulses.push([0,560],[1,1000]);
  let t=0;for(const [value,us] of pulses){this.schedule(t/1e6,()=>this.setInput('digital',{pin:'RB0',value}));t+=us}
  this.schedule(t/1e6,()=>this.setInput('digital',{pin:'RB0',value:null}))}
 expanderChanged(){const pattern=(this.bus.pcf>>2)&15,a=(pattern&1?1:0)-(pattern&4?1:0),b=(pattern&2?1:0)-(pattern&8?1:0);
   if(this.inputs.power&&(a||b)){const angle=Math.atan2(b,a)*180/Math.PI;if(this.motor.lastVector!==null){let delta=((angle-this.motor.lastVector+540)%360)-180;
     if(Math.abs(delta)<=90){this.motor.angle+=delta;this.motor.steps+=delta/45}}
     this.motor.lastVector=angle;}this.motor.pattern=pattern;
 }
 snapshot(){this.invalidate();this.resolve();
   const active=this.inputs.power,leds=Array.from({length:8},(_,i)=>{const c=this.byRef.get('D'+(i+5));return !!(active&&this.level(c.pins[0].net)&&!this.level(c.pins[1].net))});
   const segMap=[1,0,5,6,7,2,3,4],d=this.readPort(3);const segment=segMap.reduce((a,bit,i)=>a|((d>>bit&1)<<i),0);
   const time=this.cpu?this.cpu.cycles*4/this.cpu.frequency:0;
   const digits=[this.level('RA1')?segment:time-this.digitTime[0]<.04?this.digitHold[0]:0,this.level('RA0')?segment:time-this.digitTime[1]<.04?this.digitHold[1]:0];
   const reg=this.cpu?.ram,ccp=reg&&this.cpu.peripherals.pwm()!==null,pre=reg?[1,4,16,16][reg[0xfca]&3]:1;
   const pwm=ccp?{frequency:this.cpu.frequency/(4*(reg[0xfcb]+1)*pre),duty:Math.min(1,(reg[0xfbe]*4+((reg[0xfbd]>>4)&3))/(4*(reg[0xfcb]+1)))}:null;
   const lcd=this.lcd.snapshot();if(!active){lcd.display=false;lcd.cursor=false;lcd.rows=[Array(16).fill(32),Array(16).fill(32)]}
   return {inputs:this.inputs,leds,digits:active?digits:[0,0],lcd,relays:active?[!!(this.bus.pcf&1),!!(this.bus.pcf&2)]:[false,false],
     buzzer:!!(active&&this.level('RE0')),buzzTrace:this.buzzTrace,esp:this.esp.log,pwmLed:!!(active&&this.readPort(2)&4),motor:{...this.motor,pattern:active?this.motor.pattern:0},pwm:active?pwm:null,uart:this.uart,i2c:this.bus.snapshot(),warnings:this.warnings,
     conflicts:[...new Set(this.conflicts)],trace:this.trace,nets:Object.fromEntries(this.names.map((n,i)=>[n,this.levels[i]]))};
 }
}
