import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHex} from '../dist/simulator/hex.js';
import {PIC18,SFR as R} from '../dist/simulator/pic18.js';
import {DevBoard} from '../dist/simulator/board.js';
const netlist=JSON.parse(readFileSync(new URL('../dist/simulator/assets/proteus-netlist.json',import.meta.url)));
function record(type,address,data){const a=[data.length,address>>8,address&255,type,...data];a.push((-a.reduce((s,b)=>s+b,0))&255);return ':'+a.map(v=>v.toString(16).padStart(2,'0')).join('')}
function image(words,xinst=false){const bytes=words.flatMap(w=>[w&255,w>>8]);let lines=[];for(let i=0;i<bytes.length;i+=16)lines.push(record(0,i,bytes.slice(i,i+16)));lines.push(record(4,0,[0,0x30]),record(0,6,[xinst?0x40:0]),record(1,0,[]));return parseHex(lines.join('\n'))}
function machine(words=[0xd7ff],xinst=false){const board=new DevBoard(structuredClone(netlist));board.inputs.pcfAddress=0x38;const cpu=new PIC18(image(words,xinst),board);cpu.ram[R.ADCON1]=15;return {cpu,board}}
function example(name,preset){const board=new DevBoard(structuredClone(netlist));if(name.startsWith('i2c-'))board.inputs.pcfAddress=0x38;const cpu=new PIC18(parseHex(readFileSync(new URL('../dist/simulator/examples/'+name+'.hex',import.meta.url),'utf8')),board);
 if(preset==='led'){board.inputs.dips={DSW1:255,DSW2:0,DSW3:0};board.invalidate()}
 if(preset==='adc'){board.inputs.dips={DSW1:255,DSW2:0,DSW3:0};board.inputs.jumpers.JP2=true;board.invalidate()}
 return {cpu,board};}
test('Intel HEX checksums, address ranges, EOF and reset vector are validated',()=>{
 assert.equal(image([0x0e42,0xd7ff]).bytes,4);
 assert.throws(()=>parseHex(':02000000420E00\n:00000001FF'),/checksum/);
 assert.throws(()=>parseHex(record(0,0,[0,0])),/end-of-file/);
 assert.throws(()=>parseHex(record(0,4,[0,0])+'\n'+record(1,0,[])),/reset vector/);
 assert.throws(()=>parseHex(record(0,0x8000,[0,0])+'\n'+record(1,0,[])),/outside/);
 assert.throws(()=>parseHex(record(0,0,[0,0])+'\n'+record(1,0,[])+'\n'+record(0,0,[0,0])),/after/);
});
test('All 164 recovered components and the MCU, LCD, expander pin maps are present',()=>{
 assert.equal(netlist.components.length,164);assert.equal(netlist.wires.length,615);
 const byRef=ref=>netlist.components.find(c=>c.ref===ref);
 assert.equal(byRef('U1').pins[8].net,'I2C_SDA');assert.equal(byRef('U1').pins[9].net,'I2C_SCL');
 assert.equal(byRef('LCD1').pins.find(p=>p.name==='RS').net,'RS');assert.equal(byRef('U2').pins.find(p=>p.name==='P2').net,'ST1');
});
test('GPIO switches execute active-low PORT reads and enable only their corresponding LEDs',()=>{
 const {cpu,board}=example('buttons-leds','led');cpu.run(5000);assert.deepEqual(board.snapshot().leds,[false,false,false,false,false,false,false,false]);
 for(const [id,led] of [[18,0],[21,1],[24,2],[31,3]]){board.setInput('button',{id,down:true});cpu.run(5000);assert.equal(board.snapshot().leds[led],true);board.setInput('button',{id,down:false});cpu.run(5000);assert.equal(board.snapshot().leds[led],false);}
 board.setInput('button',{id:18,down:true});cpu.run(500);board.setInput('dip',{ref:'DSW1',bit:0,on:false});assert.equal(board.snapshot().leds[0],false);
});
test('Resistors do not short independent driven nets; LCD prints both rows from uploaded HEX',()=>{
 const {cpu,board}=example('lcd-hello');cpu.run(3000);const s=board.snapshot();assert.deepEqual(s.lcd.rows.map(r=>String.fromCharCode(...r)),['PIC18 BOARD LAB ','HEX IS RUNNING! ']);assert.equal(s.conflicts.length,0);
});
test('LCD 4-bit initialization, two-nibble writes, CGRAM, DDRAM read and busy flag',()=>{
 const {board}=machine(),lcd=board.lcd;
 lcd.accept(0x20,0,0);assert.equal(lcd.four,true);lcd.accept(0x0c,0,.002);
 lcd.edge(1,0,1,0x40,.003);lcd.edge(0,0,1,0x40,.003);lcd.edge(1,0,1,0x10,.004);lcd.edge(0,0,1,0x10,.004);
 assert.equal(lcd.ddram[0],65);lcd.accept(0x40,0,.005);lcd.accept(21,1,.006);assert.equal(lcd.cgram[0],21);
 lcd.accept(0x80,0,.007);lcd.rs=0;assert.equal(lcd.output(.007)&128,128);assert.equal(lcd.output(.010)&128,0);
 lcd.rs=1;assert.equal(lcd.output(.010),0x40);lcd.readLow=true;assert.equal(lcd.output(.010),0x10);
});
test('ADC samples the actual potentiometer through JP2, respects 10-bit result formatting',()=>{
 const {cpu,board}=example('adc-pot','adc');board.setInput('pot',.75);cpu.run(5000);assert.equal(cpu.peripherals.adcValue,767);assert.equal(cpu.ram[R.ADRESH],2);assert.equal(cpu.ram[R.ADRESL],255);
 board.setInput('jumper',{ref:'JP2',on:false});cpu.run(1000);assert.equal(cpu.peripherals.adcValue,0);
 board.inputs.jumpers.JP3=true;board.inputs.temperature=30;cpu.write(R.ADCON1,8);cpu.write(R.ADCON0,0);cpu.write(R.ADCON0,0x1b);cpu.peripherals.tick(200);assert.equal(cpu.peripherals.adcValue,61);
});
test('Timer0 polling changes the LED bank after a firmware delay',()=>{
 const {cpu,board}=example('led-blink','led');cpu.run(1000);assert.equal(board.snapshot().leds.every(Boolean),true);cpu.run(1400000,1600000);assert.equal(board.snapshot().leds.every(v=>!v),true);cpu.run(1400000,1600000);assert.equal(board.snapshot().leds.every(Boolean),true);
});
test('Timer1 and Timer3 overflow flags, Timer2 postscale and CCP1 PWM frequency',()=>{
 const {cpu}=machine();cpu.write(R.T1CON,1);cpu.ram[R.TMR1L]=254;cpu.ram[R.TMR1H]=255;cpu.peripherals.tick(2);assert.equal(cpu.ram[R.PIR1]&1,1);
 cpu.write(R.T3CON,1);cpu.ram[R.TMR3L]=255;cpu.ram[R.TMR3H]=255;cpu.peripherals.tick(1);assert.equal(cpu.ram[R.PIR2]&2,2);
 const x=example('pwm-10khz');x.cpu.run(1000);assert.equal(x.board.snapshot().pwm.frequency,10000);assert.equal(x.board.snapshot().pwm.duty,.496);
});
test('Asynchronous UART sends firmware text and receives/echoes host bytes',()=>{
 const {cpu,board}=example('uart-echo');cpu.run(180000,200000);assert.equal(board.uart,'PIC18F4550 HEX UART ready\r\n');
 cpu.peripherals.receive('OK');cpu.run(25000);assert.equal(board.uart.endsWith('OK'),true);
});
test('Hardware MSSP transactions drive the PCF8574A stepper and relays',()=>{
 const {cpu,board}=example('i2c-stepper');cpu.run(1600000,1700000);assert.equal(board.bus.log.some(s=>s.includes('0x38 · ACK')),true);assert.ok(Math.abs(board.motor.angle)>=270);assert.ok(board.motor.steps>=6);
 const y=example('i2c-relays');y.cpu.run(10000);assert.deepEqual(y.board.snapshot().relays,[true,false]);
});
test('I2C device addressing, EEPROM random read, busy cycle, and RTC seconds',()=>{
 const {cpu,board}=machine(),bus=board.bus;bus.start();assert.equal(bus.writeByte(0x70),true);assert.equal(bus.writeByte(0x13),true);bus.stop();assert.equal(bus.pcf,0x13);
 bus.start();assert.equal(bus.writeByte(0xa0),true);bus.writeByte(0);bus.writeByte(7);bus.writeByte(0x5a);bus.stop();bus.start();assert.equal(bus.writeByte(0xa0),false);bus.stop();
 cpu.cycles+=25001;bus.start();assert.equal(bus.writeByte(0xa0),true);bus.writeByte(0);bus.writeByte(7);bus.start();assert.equal(bus.writeByte(0xa1),true);assert.equal(bus.readByte(),0x5a);bus.stop();
 bus.rtc[0]=0;bus.rtcWritten(0);cpu.cycles+=5e6;bus.syncRTC();assert.equal(bus.rtc[0]&127,1);
 bus.start();assert.equal(bus.writeByte(0x40),false);bus.stop();
});
test('Software I2C GPIO edges receive a byte and return a real slave ACK',()=>{
 const {board}=machine(),bus=board.bus;let scl=1,sda=1;const edge=(c,d)=>{scl=c;sda=d;bus.edges(c,d)};
 edge(1,0); // START
 function byte(v){for(let bit=7;bit>=0;bit--){edge(0,v>>bit&1);edge(1,v>>bit&1)}edge(0,1);assert.equal(bus.bit.drive,true);edge(1,1);edge(0,1);}
 byte(0x70);byte(0x24);edge(0,0);edge(1,0);edge(1,1);assert.equal(bus.pcf,0x24);assert.equal(bus.active,false);
});
test('Indirect RMW increments FSR once, MOVFF increments each independent operand',()=>{
 const {cpu}=machine([0x2eee,0xcfee,0xffee,0xd7ff]);cpu.setFsr(0,0x100);cpu.ram[0x100]=0x12;cpu.step();assert.equal(cpu.fsr(0),0x101);assert.equal(cpu.ram[0x100],0x11);
 cpu.ram[0x101]=0x45;cpu.step();assert.equal(cpu.fsr(0),0x103);assert.equal(cpu.ram[0x102],0x45);
});
test('Access bank, BSR, extended indexed access, and extended FSR updates',()=>{
 const {cpu}=machine([0x0102,0x0e55,0x6f10,0xd7ff]);cpu.run(5);assert.equal(cpu.ram[0x210],0x55);
 const x=machine([0x0e42,0x6e10,0xe885,0xd7ff],true);x.cpu.setFsr(2,0x100);x.cpu.run(4);assert.equal(x.cpu.ram[0x110],0x42);assert.equal(x.cpu.fsr(2),0x105);
});
test('Arithmetic flags match add/subtract reference calculations',()=>{
 const {cpu}=machine();for(let a=0;a<256;a+=17)for(let b=0;b<256;b+=13){
   cpu.status=0;assert.equal(cpu.arithmetic(a,b),a+b&255);assert.equal(cpu.carry,Number(a+b>255));
   assert.equal(cpu.status&4,((a+b)&255)===0?4:0);assert.equal(cpu.status&8,(~(a^b)&(a^((a+b)&255))&128)?8:0);
   cpu.status=1;assert.equal(cpu.arithmetic(a,b,false,true),a-b&255);assert.equal(cpu.carry,Number(a>=b));
 }
 cpu.status=0;assert.equal(cpu.arithmetic(0,0,true,true),255);assert.equal(cpu.carry,0);
});
test('Two-word CALL/GOTO/MOVFF/LFSR and skip instruction cycle lengths',()=>{
 const {cpu}=machine([0x0e33,0xec05,0xf000,0xd7ff,0x0000,0xee02,0xf034,0x6e20,0x0012]);cpu.step();cpu.step();assert.equal(cpu.pc,10);assert.equal(cpu.ram[R.STKPTR],1);cpu.step();assert.equal(cpu.fsr(0),0x234);cpu.step();cpu.step();assert.equal(cpu.pc,6);assert.equal(cpu.ram[0x20],0x33);
 const x=machine([0x0e00,0x6220,0xc020,0xf021,0x0e88,0xd7ff]);x.cpu.step();const cycles=x.cpu.step();assert.equal(cycles,3);assert.equal(x.cpu.pc,8);x.cpu.step();assert.equal(x.cpu.w,0x88);
});
test('External INT0 enters vector 8 and RETFIE FAST restores the CPU context',()=>{
 const {cpu,board}=machine([0xd7ff,0,0,0,0x0e77,0x90f2,0x0011,0xd7ff]);cpu.w=0x42;cpu.write(R.INTCON2,0);cpu.write(R.INTCON,0x90);
 board.setInput('digital',{pin:'RB0',value:0});cpu.step();assert.equal(cpu.w,0x77);cpu.step();cpu.step();assert.equal(cpu.w,0x42);assert.equal(cpu.pc,0);assert.equal(cpu.ram[R.INTCON]&128,128);
});
test('Internal EEPROM read/write unlock and unsupported peripheral modes',()=>{
 const {cpu}=machine();cpu.write(R.EEADR,3);cpu.write(R.EEDATA,0x9a);cpu.write(R.EECON1,4);cpu.write(R.EECON2,0x55);cpu.write(R.EECON2,0xaa);cpu.write(R.EECON1,6);cpu.peripherals.tick(30000);assert.equal(cpu.eeprom[3],0x9a);cpu.write(R.EECON1,1);assert.equal(cpu.ram[R.EEDATA],0x9a);
 const x=machine();assert.throws(()=>x.cpu.write(R.SSPCON1,0x20),/SPI/);assert.ok(x.cpu.error);
});
test('Bootstrapped keypad scan reads the physical closed matrix switches',()=>{
 const {cpu,board}=example('keypad-row-scan');cpu.run(3000);assert.equal(cpu.ram[R.LATD]&0x63,0);const key=board.keypad[0];board.setInput('button',{id:key.id,down:true});cpu.run(3000);assert.equal(cpu.ram[R.LATD]&2,2);board.setInput('button',{id:key.id,down:false});cpu.run(3000);assert.equal(cpu.ram[R.LATD]&2,0);
});
test('MULLW (0x0D) multiplies into PROD without returning and RETLW (0x0C) returns with a literal',()=>{
 const m=machine([0x0e05,0x0d04,0xd7ff]).cpu;m.run(50);assert.equal(m.ram[R.PRODL],20);assert.equal(m.ram[R.PRODH],0);assert.equal(m.w,5);assert.equal(m.pc,4);
 const r=machine([0xd801,0xd7ff,0x0c07,0xd7ff]).cpu;r.run(50);assert.equal(r.w,7);assert.equal(r.pc,2);
});
test('MSSP master transmit holds SSPSTAT.R/W (bit 2) until the byte completes, so I2C_Wait-style polling works',()=>{
 const {cpu}=machine();cpu.write(R.SSPADD,49);cpu.write(R.SSPCON1,0x28);cpu.write(R.SSPBUF,0x40);
 assert.equal(cpu.read(R.SSPSTAT)&4,4);cpu.peripherals.tick(1000);assert.equal(cpu.read(R.SSPSTAT)&5,0);
});
test('Default board matches the physical PCF8574 at 0x20 used by the MINIPROJECT firmware',()=>{
 const board=new DevBoard(structuredClone(netlist));assert.equal(board.inputs.pcfAddress,0x20);
 board.bus.start();assert.equal(board.bus.writeByte(0x40),true);board.bus.stop();
});
test('RE0 buzzer drive is time-stamped so audio can follow steady tones and fast toggling',()=>{
 const {cpu,board}=machine([0x9ea0,0x8e8d,0x0e01,0x6e8d,0x6a8d,0xd7fd]);// TRISE0=0 then toggle LATE0
 board.inputs.power=true;cpu.write(R.TRISE,0);cpu.write(R.LATE,1);let s=board.snapshot();assert.equal(s.buzzTrace.at(-1).v,1);
 cpu.write(R.LATE,0);cpu.write(R.LATE,1);cpu.write(R.LATE,0);s=board.snapshot();assert.equal(s.buzzTrace.length>=3,true);
 board.inputs.power=false;cpu.write(R.LATE,1);s=board.snapshot();assert.equal(s.buzzer,false);
});
test('Virtual ESP8266 answers AT commands, joins Wi-Fi and reports a station IP over the UART',()=>{
 const {board}=machine();const esp=board.esp;let heard='';board.cpu.peripherals.receive=t=>{heard+=t};
 board.cpu.frequency=20e6;
 const send=t=>{for(const ch of t+'\r\n')board.serialOut(ch.charCodeAt(0))};
 send('hello');board.cpu.cycles=1e5;board.pump();assert.equal(heard,'');// ordinary text is ignored
 send('AT');board.cpu.cycles=2e6;board.pump();assert.equal(board.inputs.mux,'esp');assert.ok(heard.includes('OK'));
 heard='';send('AT+CWJAP="net","pw"');board.cpu.cycles=1e8;board.pump();assert.ok(heard.includes('WIFI GOT IP'));
 heard='';send('AT+CIFSR');board.cpu.cycles=2e8;board.pump();assert.ok(heard.includes('+CIFSR:STAIP,"192.168.1.105"'));
 heard='';send('AT+NOPE');board.cpu.cycles=3e8;board.pump();assert.ok(heard.includes('ERROR'));
});
test('IR remote injects a timed NEC frame as active-low pulses on RB0 and releases the pin',()=>{
 const {cpu,board}=machine();const levels=[];const orig=board.setInput.bind(board);
 board.setInput=(k,v)=>{if(k==='digital')levels.push(v.value);return orig(k,v)};
 board.sendIR(0x00,0x45);cpu.cycles=5e6;board.pump();// 1 s later
 assert.equal(levels[0],0);assert.equal(levels.at(-1),null);assert.equal(levels.length,2+32*2+2+1);// leader(2)+32 bits(2 each)+stop(2)+release
});
