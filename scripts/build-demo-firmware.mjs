import {writeFileSync,mkdirSync} from 'node:fs';
const dir=new URL('../dist/simulator/examples/',import.meta.url);mkdirSync(dir,{recursive:true});
class Assembler{
 constructor(){this.words=[];this.labels=new Map();this.fix=[];this.list=[]}
 label(name){this.labels.set(name,this.words.length*2);this.list.push(`\n${name}:`)}
 emit(op,comment=''){this.list.push(`    ; ${this.words.length*2}  ${comment}`);this.list.push(`    DW 0x${op.toString(16).padStart(4,'0')}`);this.words.push(op)}
 mov(value,reg){this.emit(0x0e00|value,`MOVLW 0x${value.toString(16)}`);this.emit(0x6e00|(reg&255),`MOVWF 0x${reg.toString(16)},ACCESS`)}
 clrf(reg){this.emit(0x6a00|(reg&255),`CLRF 0x${reg.toString(16)}`)}
 bsf(reg,bit){this.emit(0x8000|(bit<<9)|(reg&255),`BSF 0x${reg.toString(16)},${bit}`)}
 bcf(reg,bit){this.emit(0x9000|(bit<<9)|(reg&255),`BCF 0x${reg.toString(16)},${bit}`)}
 bt(reg,bit,set=true){this.emit((set?0xa000:0xb000)|(bit<<9)|(reg&255),`${set?'BTFSS':'BTFSC'} 0x${reg.toString(16)},${bit}`)}
 jump(label){this.fix.push([this.words.length,label,'bra']);this.emit(0xd000,`BRA ${label}`)}
 call(label){this.fix.push([this.words.length,label,'call']);this.emit(0xec00,`CALL ${label}`);this.emit(0xf000)}
 init(){this.mov(15,0xfc1);this.mov(7,0xfb4);this.mov(0x48,0xfd5)}
 finish(){for(const [i,label,type] of this.fix){const a=this.labels.get(label);if(a===undefined)throw Error(label);if(type==='bra'){const off=(a-(i*2+2))/2;if(off< -1024||off>1023)throw Error('branch too far');this.words[i]=0xd000|(off&2047)}else{this.words[i]=0xec00|((a/2)&255);this.words[i+1]=0xf000|((a/2)>>8)}}return this.words}
}
function record(type,address,bytes){const a=[bytes.length,address>>8,address&255,type,...bytes];const sum=a.reduce((s,v)=>s+v,0);a.push((-sum)&255);return ':'+a.map(v=>v.toString(16).padStart(2,'0').toUpperCase()).join('')}
function save(name,a){const words=a.finish(),bytes=words.flatMap(w=>[w&255,w>>8]);let lines=[];for(let i=0;i<bytes.length;i+=16)lines.push(record(0,i,bytes.slice(i,i+16)));
 lines.push(record(4,0,[0,0x30]),record(0,0,[0x24,0x0c,0x3e,0x1e,0,0x81,0x81,0,0x0f,0xc0,0x0f,0xe0,0x0f,0x40]),record(1,0,[]));
 writeFileSync(new URL(name+'.hex',dir),lines.join('\n')+'\n');let index=0;a.list=a.list.map(line=>line.startsWith('    DW ')?'    DW 0x'+words[index++].toString(16).padStart(4,'0'):line);
 writeFileSync(new URL(name+'.asm',dir),'LIST P=18F4550\n#include <p18f4550.inc>\nORG 0\n'+a.list.join('\n')+'\nEND\n');}
function timerDelay(a,label){a.label(label);a.mov(0,0xfd6);a.bcf(0xff2,2);a.label(label+'Wait');a.bt(0xff2,2);a.jump(label+'Wait');a.emit(0x0012,'RETURN')}
// GPIO inputs really execute PORTC/PORTE reads; the released state is all LEDs off.
{
 const a=new Assembler();a.init();a.clrf(0xf93);a.mov(7,0xf94);a.mov(7,0xf96);a.label('loop');a.clrf(0x20);
 for(const [port,bit,led] of [[0xf82,0,0],[0xf82,1,1],[0xf82,2,2],[0xf84,2,3]]){a.bt(port,bit);a.jump('pressed'+led);a.jump('next'+led);a.label('pressed'+led);a.bsf(0x20,led);a.label('next'+led)}
 a.emit(0x5020,'MOVF result,W');a.emit(0x6e8a,'MOVWF LATB');a.jump('loop');save('buttons-leds',a);
}
{
 const a=new Assembler();a.init();a.clrf(0xf93);a.mov(0x88,0xfd5);a.label('blink');a.mov(255,0xf8a);a.mov(20,0x20);a.label('onDelay');a.call('delay');a.emit(0x2e20,'DECFSZ 0x20,F,ACCESS');a.jump('onDelay');a.clrf(0xf8a);a.mov(20,0x20);a.label('offDelay');a.call('delay');a.emit(0x2e20);a.jump('offDelay');a.jump('blink');timerDelay(a,'delay');save('led-blink',a);
}
{
 const a=new Assembler();a.init();a.clrf(0xf95);a.clrf(0xf94);a.clrf(0xf8b);
 const cmd=v=>{a.clrf(0xf8b);a.mov(v,0xf8c);a.bsf(0xf8b,2);a.bcf(0xf8b,2)},char=v=>{a.bsf(0xf8b,1);a.mov(v,0xf8c);a.bsf(0xf8b,2);a.bcf(0xf8b,2)};
 cmd(0x38);cmd(0x0c);cmd(0x06);cmd(1);cmd(0x80);for(const c of 'PIC18 BOARD LAB')char(c.charCodeAt());cmd(0xc0);for(const c of 'HEX IS RUNNING!')char(c.charCodeAt());a.label('done');a.jump('done');save('lcd-hello',a);
}
{
 const a=new Assembler();a.init();a.clrf(0xf93);a.mov(0x3f,0xf92);a.mov(10,0xfc1);a.mov(0x82,0xfc0);a.mov(17,0xfc2);a.label('sample');a.bsf(0xfc2,1);a.label('waitADC');a.bt(0xfc2,1,false);a.jump('waitADC');a.emit(0x50c3,'MOVF ADRESL,W');a.emit(0x6e8a,'MOVWF LATB');a.jump('sample');save('adc-pot',a);
}
{
 const a=new Assembler();a.init();a.mov(0xc3,0xf94);a.mov(124,0xfcb);a.mov(62,0xfbe);a.mov(0x0c,0xfbd);a.mov(5,0xfca);a.label('run');a.jump('run');save('pwm-10khz',a);
}
{
 const a=new Assembler();a.init();a.mov(0xc0,0xf94);a.mov(129,0xfaf);a.mov(0x24,0xfac);a.mov(0x90,0xfab);
 for(const c of 'PIC18F4550 HEX UART ready\r\n'){a.emit(0x0e00|c.charCodeAt());a.call('tx')}
 a.label('echo');a.bt(0xf9e,5);a.jump('echo');a.emit(0x50ae);a.call('tx');a.jump('echo');a.label('tx');a.bt(0xf9e,4);a.jump('tx');a.emit(0x6ead);a.emit(0x0012);save('uart-echo',a);
}
function busSubs(a){
 a.label('writePCF');a.bsf(0xfc5,0);a.call('waitSSP');a.emit(0x0e70);a.emit(0x6ec9);a.call('waitSSP');a.emit(0x5021);a.emit(0x6ec9);a.call('waitSSP');a.bsf(0xfc5,2);a.call('waitSSP');a.emit(0x0012);
 a.label('waitSSP');a.bt(0xf9e,3);a.jump('waitSSP');a.bcf(0xf9e,3);a.emit(0x0012);
}
{
 const a=new Assembler();a.init();a.mov(255,0xf93);a.mov(49,0xfc8);a.mov(0x28,0xfc6);a.mov(0x88,0xfd5);
 a.label('motor');for(const value of [4,8,16,32]){a.mov(value,0x21);a.call('writePCF');a.mov(3,0x20);a.label('delay'+value);a.call('delay');a.emit(0x2e20);a.jump('delay'+value)}a.jump('motor');busSubs(a);timerDelay(a,'delay');save('i2c-stepper',a);
}
{
 const a=new Assembler();a.init();a.mov(255,0xf93);a.mov(49,0xfc8);a.mov(0x28,0xfc6);a.mov(0x88,0xfd5);
 a.label('relays');for(const value of [1,2,3,0]){a.mov(value,0x21);a.call('writePCF');a.mov(25,0x20);a.label('rDelay'+value);a.call('delay');a.emit(0x2e20);a.jump('rDelay'+value)}a.jump('relays');busSubs(a);timerDelay(a,'delay');save('i2c-relays',a);
}
{
 const a=new Assembler();a.init();a.mov(0x1f,0xf93);a.mov(0xc0,0xf8a);a.clrf(0xf95);a.clrf(0xf94);a.clrf(0xf92);a.mov(0,0xff1);a.bsf(0xf89,1);a.label('scan');a.clrf(0x20);
 for(const [port,bit,out] of [[0xf81,1,1],[0xf81,2,0],[0xf81,3,5],[0xf81,4,6]]){a.bt(port,bit);a.bsf(0x20,out)}
 a.bsf(0x20,7);a.emit(0x5020);a.emit(0x6e8c);a.jump('scan');save('keypad-row-scan',a);
}
console.log('Built 9 executable PIC18 HEX examples and source listings.');
