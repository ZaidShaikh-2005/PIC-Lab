import {Peripherals} from './peripherals.js?v=8';

export const SFR = Object.freeze({PORTA:0xf80,PORTB:0xf81,PORTC:0xf82,PORTD:0xf83,PORTE:0xf84,
  LATA:0xf89,LATB:0xf8a,LATC:0xf8b,LATD:0xf8c,LATE:0xf8d,TRISA:0xf92,TRISB:0xf93,TRISC:0xf94,TRISD:0xf95,TRISE:0xf96,
  PIE1:0xf9d,PIR1:0xf9e,IPR1:0xf9f,PIE2:0xfa0,PIR2:0xfa1,IPR2:0xfa2,EECON1:0xfa6,EECON2:0xfa7,EEDATA:0xfa8,EEADR:0xfa9,
  RCSTA:0xfab,TXSTA:0xfac,TXREG:0xfad,RCREG:0xfae,SPBRG:0xfaf,SPBRGH:0xfb0,T3CON:0xfb1,TMR3L:0xfb2,TMR3H:0xfb3,CMCON:0xfb4,
  BAUDCON:0xfb8,CCP2CON:0xfba,CCPR2L:0xfbb,CCPR2H:0xfbc,CCP1CON:0xfbd,CCPR1L:0xfbe,CCPR1H:0xfbf,
  ADCON2:0xfc0,ADCON1:0xfc1,ADCON0:0xfc2,ADRESL:0xfc3,ADRESH:0xfc4,SSPCON2:0xfc5,SSPCON1:0xfc6,SSPSTAT:0xfc7,SSPADD:0xfc8,SSPBUF:0xfc9,
  T2CON:0xfca,PR2:0xfcb,TMR2:0xfcc,T1CON:0xfcd,TMR1L:0xfce,TMR1H:0xfcf,RCON:0xfd0,WDTCON:0xfd1,OSCCON:0xfd3,T0CON:0xfd5,TMR0L:0xfd6,TMR0H:0xfd7,
  STATUS:0xfd8,FSR2L:0xfd9,FSR2H:0xfda,BSR:0xfe0,FSR1L:0xfe1,FSR1H:0xfe2,WREG:0xfe8,FSR0L:0xfe9,FSR0H:0xfea,
  INTCON3:0xff0,INTCON2:0xff1,INTCON:0xff2,PRODL:0xff3,PRODH:0xff4,TABLAT:0xff5,TBLPTRL:0xff6,TBLPTRH:0xff7,TBLPTRU:0xff8,
  PCL:0xff9,PCLATH:0xffa,PCLATU:0xffb,STKPTR:0xffc,TOSL:0xffd,TOSH:0xffe,TOSU:0xfff});
const signed = (n,bits) => (n << (32-bits)) >> (32-bits);
const fsrBases=[0xfe9,0xfe1,0xfd9], indirect=new Map();
for(let i=0;i<3;i++) for(let j=0;j<5;j++) indirect.set(fsrBases[i]+2+j,[i,j]);

export class PIC18 {
  constructor(image, board, frequency=20e6) {
    this.image=image; this.board=board; this.frequency=frequency; this.ram=new Uint8Array(4096);
    this.stack=new Uint32Array(32); this.eeprom=new Uint8Array(256).fill(255);
    for (const [a,v] of image.extra) if(a>=0xf00000&&a<0xf00100) this.eeprom[a-0xf00000]=v;
    this.peripherals=new Peripherals(this,board); board.attach(this); this.reset();
  }
  reset() {
    this.ram.fill(0); this.stack.fill(0); this.pc=0; this.cycles=0; this.instructions=0; this.sleeping=false; this.error=null;
    this.shadow=[0,0,0]; this.indirectCache=new Map(); this.level=0; this.irqLevels=[]; this.portBRead=0;
    this.ram[SFR.TRISA]=0x3f;this.ram[SFR.TRISB]=255;this.ram[SFR.TRISC]=0xc7;this.ram[SFR.TRISD]=255;this.ram[SFR.TRISE]=7;
    this.ram[SFR.INTCON2]=0xf5;this.ram[SFR.INTCON3]=0xc0;this.ram[SFR.IPR1]=255;this.ram[SFR.IPR2]=255;
    this.ram[SFR.RCON]=0x1c;this.ram[SFR.T0CON]=255;this.ram[SFR.PR2]=255;this.ram[SFR.CMCON]=7;
    this.ram[SFR.TXSTA]=2;this.ram[SFR.BAUDCON]=0x40;this.ram[SFR.PIR1]=0x10;this.ram[SFR.OSCCON]=0x40;
    this.ram[SFR.ADCON1]=(this.image.extra.get(0x300005)??0x83)&2?0:7;
    this.peripherals.reset();this.board.resetOutputs();this.portBRead=this.board.readPort(1);
    this.lastPinsB=this.portBRead; this.watchdog=0; this.resetReason='Reset vector';
  }
  get w(){return this.ram[SFR.WREG]} set w(v){this.ram[SFR.WREG]=v&255}
  get status(){return this.ram[SFR.STATUS]} set status(v){this.ram[SFR.STATUS]=v&31}
  get carry(){return this.status&1}
  fsr(i){const a=fsrBases[i];return this.ram[a]|((this.ram[a+1]&15)<<8)}
  setFsr(i,v){const a=fsrBases[i];v&=4095;this.ram[a]=v&255;this.ram[a+1]=v>>8}
  address(op){const f=op&255;if(op&0x100)return (this.ram[SFR.BSR]&15)*256+f;
    return f<0x60?(this.image.xinst?(this.fsr(2)+f)&4095:f):0xf00+f;}
  resolve(a){
    a&=4095; const entry=indirect.get(a); if(!entry)return a;
    if(this.indirectCache.has(a))return this.indirectCache.get(a);
    const [i,mode]=entry;let target=this.fsr(i);
    if(mode===0)target=(target+signed(this.w,8))&4095;
    if(mode===1){target=(target+1)&4095;this.setFsr(i,target)}
    if(mode===2)this.setFsr(i,target-1);
    if(mode===3)this.setFsr(i,target+1);
    if(indirect.has(target))target=-1;
    this.indirectCache.set(a,target); return target;
  }
  read(a){
    a=this.resolve(a); if(a<0 || a>=0x800&&a<0xf60)return 0;
    if(a>=SFR.PORTA&&a<=SFR.PORTE){const i=a-SFR.PORTA;let v=this.board.readPort(i);
      if(i===1)this.portBRead=v;
      const pcfg=this.ram[SFR.ADCON1]&15;
      const counts=[13,13,13,12,11,10,9,8,7,6,5,4,3,2,1,0];
      const channels=[[[0,0],[1,1],[2,2],[3,3],[5,4]],[[2,8],[3,9],[1,10],[4,11],[0,12]],[],[],[[0,5],[1,6],[2,7]]][i];
      for(const [bit,ch] of channels)if(ch<counts[pcfg])v&=~(1<<bit);
      return v;
    }
    if(a===SFR.PCL){this.ram[SFR.PCLATH]=(this.pc>>8)&255;this.ram[SFR.PCLATU]=(this.pc>>16)&31;return this.pc&255}
    if(a>=SFR.TOSL)return (this.stack[this.ram[SFR.STKPTR]&31]>>((a-SFR.TOSL)*8))&255;
    return this.peripherals.read(a,this.ram[a]);
  }
  write(a,v){
    a=this.resolve(a);v&=255; if(a<0||a>=0x800&&a<0xf60)return;
    if(a>=SFR.PORTA&&a<=SFR.PORTE)a=SFR.LATA+(a-SFR.PORTA);
    if(a===SFR.PCL){this.pc=((this.ram[SFR.PCLATU]&31)<<16)|(this.ram[SFR.PCLATH]<<8)|(v&254);this.extraCycles++;return}
    if(a>=SFR.TOSL){const sp=this.ram[SFR.STKPTR]&31,shift=(a-SFR.TOSL)*8;this.stack[sp]=(this.stack[sp]&~(255<<shift))|(v<<shift);return}
    if(a===SFR.STATUS)v&=31;if(a===SFR.BSR||a===SFR.FSR0H||a===SFR.FSR1H||a===SFR.FSR2H)v&=15;
    const previous=this.ram[a]; this.ram[a]=v; this.peripherals.write(a,v,previous);
    if(previous!==v&&(a>=SFR.LATA&&a<=SFR.LATE||a>=SFR.TRISA&&a<=SFR.TRISE||a===SFR.INTCON2)){
      this.board.portsChanged();this.pinInterrupts();
    }
    if(a===0xf6d&&v&8)this.fail('USB firmware is outside this simulator’s supported peripheral set. Use Proteus for USB host/device simulation.');
    if(a===0xfb4&&(v&7)!==7)this.fail('Analog comparator modes are not implemented. Set CMCON=0x07 for digital GPIO experiments.');
    if((a===0xfbd&&(v&15)>0&&(v&15)<12)||a===0xfba&&(v&15))this.fail('Capture/compare and CCP2 modes are outside the supported peripheral set. CCP1 PWM is supported.');
    if(a===0xf65&&v&1)this.fail('Streaming Parallel Port is not implemented.');
  }
  fail(message){this.error=message;throw Error(message)}
  push(address){const sp=this.ram[SFR.STKPTR]&31;if(sp===31)this.fail('PIC hardware return stack overflow (31 levels).');
    this.ram[SFR.STKPTR]=sp+1;this.stack[sp+1]=address&0x1ffffe;}
  pop(){const sp=this.ram[SFR.STKPTR]&31;if(!sp)this.fail('PIC hardware return stack underflow.');this.ram[SFR.STKPTR]=sp-1;return this.stack[sp]}
  saveFast(){this.shadow=[this.w,this.status,this.ram[SFR.BSR]]}
  restoreFast(){[this.w,this.status,this.ram[SFR.BSR]]=this.shadow}
  zn(v){v&=255;this.status=(this.status&~20)|(v===0?4:0)|(v&128?16:0);return v}
  arithmetic(a,b,borrow=false,subtract=false){
    const raw=subtract?a-b-(borrow?1-this.carry:0):a+b+(borrow?this.carry:0),v=raw&255;
    const dc=subtract?(a&15)>=(b&15)+(borrow?1-this.carry:0):(a&15)+(b&15)+(borrow?this.carry:0)>15;
    const ov=subtract?((a^b)&(a^v)&128):(~(a^b)&(a^v)&128);
    this.status=(raw>=0&&raw<256?1:0)|(dc?2:0)|(v===0?4:0)|(ov?8:0)|(v&128?16:0);
    // Addition carry is set on overflow; subtraction carry means no borrow.
    if(!subtract)this.status=(this.status&~1)|(raw>255?1:0);
    return v;
  }
  word(address){if(address<0||address+1>=32768)this.fail(`Program counter outside flash: 0x${address.toString(16)}.`);
    if(!this.image.present[address]||!this.image.present[address+1])this.fail(`No firmware instruction at 0x${address.toString(16).padStart(4,'0')}. Check the complete HEX and reset/startup code.`);
    return this.image.flash[address]|(this.image.flash[address+1]<<8);}
  isTwo(op){return (op&0xf000)===0xc000||(op&0xfe00)===0xec00||(op&0xff00)===0xef00||(op&0xffc0)===0xee00||this.image.xinst&&(op&0xff00)===0xeb00}
  skip(){const op=this.word(this.pc);const n=this.isTwo(op)?4:2;this.pc+=n;this.extraCycles+=n/2}
  pinInterrupts(){
    const b=this.board.readPort(1),changed=(b^this.lastPinsB)&this.ram[SFR.TRISB];
    for(let i=0;i<3;i++)if(changed&(1<<i)){
      const rise=!!(b&(1<<i)),edge=!!(this.ram[SFR.INTCON2]&(0x40>>i));
      if(rise===edge){if(i===0)this.ram[SFR.INTCON]|=2;else this.ram[SFR.INTCON3]|=1<<(i-1)}
    }
    if((b^this.portBRead)&0xf0&this.ram[SFR.TRISB])this.ram[SFR.INTCON]|=1;
    this.lastPinsB=b;
  }
  interrupt(){
    const r=this.ram,priority=!!(r[SFR.RCON]&128);let hi=0,lo=0;
    if(r[SFR.INTCON]&2&&r[SFR.INTCON]&16)hi=1;
    if(r[SFR.INTCON]&4&&r[SFR.INTCON]&32){if(!priority||r[SFR.INTCON2]&4)hi=1;else lo=1}
    if(r[SFR.INTCON]&1&&r[SFR.INTCON]&8){if(!priority||r[SFR.INTCON2]&1)hi=1;else lo=1}
    for(let i=0;i<2;i++)if(r[SFR.INTCON3]&(1<<i)&&r[SFR.INTCON3]&(8<<i)){
      if(!priority||r[SFR.INTCON3]&(64<<i))hi=1;else lo=1;
    }
    for(const [pir,pie,ipr] of [[SFR.PIR1,SFR.PIE1,SFR.IPR1],[SFR.PIR2,SFR.PIE2,SFR.IPR2]]){
      const pending=r[pir]&r[pie];
      if(priority){hi|=pending&r[ipr];lo|=pending&~r[ipr]}
      else if(r[SFR.INTCON]&64)hi|=pending;
    }
    if(hi||lo)this.sleeping=false;
    let level=hi&&r[SFR.INTCON]&128?2:priority&&lo&&r[SFR.INTCON]&64&&this.level<1?1:0;
    if(!level||this.level>=level)return 0;
    this.push(this.pc);this.irqLevels.push(this.level);this.level=level;this.saveFast();
    r[SFR.INTCON]&=~(level===2?128:64);this.pc=level===2?8:24;return 2;
  }
  step(){
    if(this.error)throw Error(this.error);
    this.indirectCache.clear();this.extraCycles=0;
    const interruptCycles=this.interrupt();
    if(this.sleeping){this.peripherals.tick(32);this.cycles+=32;return 32}
    const at=this.pc,op=this.word(at);this.pc=(at+2)&0x1ffffe;let cycles=1;const lit=op&255;
    const dest=(v,a)=>{if(op&512)this.write(a,v);else this.w=v};
    if(op===0||op>=0xf000){} // The second word of a skipped two-word instruction is a NOP.
    else if((op&0xfc00)>=0x0400&&(op&0xfc00)<=0x5c00&&((op&0xfc00)!==0x0800&&(op&0xfc00)!==0x0c00)){
      const type=op&0xfc00,a=this.address(op),f=this.read(a),w=this.w;let v;
      switch(type){
        case 0x0400:v=this.arithmetic(f,1,false,true);break;
        case 0x1000:v=this.zn(f|w);break;
        case 0x1400:v=this.zn(f&w);break;
        case 0x1800:v=this.zn(f^w);break;
        case 0x1c00:v=this.zn(~f);break;
        case 0x2000:v=this.arithmetic(f,w,true);break;
        case 0x2400:v=this.arithmetic(f,w);break;
        case 0x2800:v=this.arithmetic(f,1);break;
        case 0x2c00:v=(f-1)&255;dest(v,a);if(!v)this.skip();v=undefined;break;
        case 0x3000:v=(f>>1)|(this.carry<<7);this.status=(this.status&~1)|(f&1);v=this.zn(v);break;
        case 0x3400:v=(f<<1)|this.carry;this.status=(this.status&~1)|((f>>7)&1);v=this.zn(v);break;
        case 0x3800:v=((f<<4)|(f>>4))&255;break;
        case 0x3c00:v=(f+1)&255;dest(v,a);if(!v)this.skip();v=undefined;break;
        case 0x4000:v=this.zn((f>>1)|(f<<7));break;
        case 0x4400:v=this.zn((f<<1)|(f>>7));break;
        case 0x4800:v=(f+1)&255;dest(v,a);if(v)this.skip();v=undefined;break;
        case 0x4c00:v=(f-1)&255;dest(v,a);if(v)this.skip();v=undefined;break;
        case 0x5000:v=this.zn(f);break;
        case 0x5400:v=this.arithmetic(w,f,true,true);break;
        case 0x5800:v=this.arithmetic(f,w,true,true);break;
        case 0x5c00:v=this.arithmetic(f,w,false,true);break;
        default:this.fail(`Unknown instruction 0x${op.toString(16)} at 0x${at.toString(16)}.`);
      }
      if(v!==undefined)dest(v,a);
    } else if((op&0xff00)===0x0e00)this.w=lit;
    else if((op&0xff00)===0x0f00)this.w=this.arithmetic(this.w,lit);
    else if((op&0xff00)===0x0800)this.w=this.arithmetic(lit,this.w,false,true);
    else if((op&0xff00)===0x0900)this.w=this.zn(this.w|lit);
    else if((op&0xff00)===0x0a00)this.w=this.zn(this.w^lit);
    else if((op&0xff00)===0x0b00)this.w=this.zn(this.w&lit);
    else if((op&0xff00)===0x0c00){this.pc=this.pop();this.w=lit;cycles=2}
    else if((op&0xff00)===0x0d00){const v=this.w*lit;this.ram[SFR.PRODL]=v&255;this.ram[SFR.PRODH]=v>>8}
    else if((op&0xfe00)===0x0200){const v=this.w*this.read(this.address(op));this.ram[SFR.PRODL]=v&255;this.ram[SFR.PRODH]=v>>8}
    else if((op&0xfff0)===0x0100)this.ram[SFR.BSR]=op&15;
    else if((op&0xfe00)>=0x6000&&(op&0xfe00)<=0x6e00){
      const type=op&0xfe00,a=this.address(op);let f;
      if(type<=0x6600)f=this.read(a);
      if(type===0x6000&&f<this.w||type===0x6200&&f===this.w||type===0x6400&&f>this.w||type===0x6600&&f===0)this.skip();
      else if(type===0x6800)this.write(a,255);
      else if(type===0x6a00){this.write(a,0);this.status|=4}
      else if(type===0x6c00)this.write(a,this.arithmetic(0,this.read(a),false,true));
      else if(type===0x6e00)this.write(a,this.w);
    } else if(op>=0x7000&&op<0xc000){
      const a=this.address(op),mask=1<<((op>>9)&7),f=this.read(a),type=op&0xf000;
      if(type===0x7000)this.write(a,f^mask);else if(type===0x8000)this.write(a,f|mask);else if(type===0x9000)this.write(a,f&~mask);
      else if(type===0xa000&&f&mask||type===0xb000&&!(f&mask))this.skip();
    } else if((op&0xf000)===0xc000){const word2=this.word(this.pc);if((word2&0xf000)!==0xf000)this.fail('Invalid MOVFF second word.');
      const v=this.read(op&4095);this.indirectCache.clear();this.write(word2&4095,v);this.pc+=2;cycles=2;
    } else if((op&0xf800)===0xd000)this.pc=(this.pc+signed(op&2047,11)*2)&0x1ffffe,cycles=2;
    else if((op&0xf800)===0xd800){this.push(this.pc);this.pc=(this.pc+signed(op&2047,11)*2)&0x1ffffe;cycles=2}
    else if((op&0xf800)===0xe000){const b=(op>>8)&7,flag=[4,4,1,1,8,8,16,16][b];if(!!(this.status&flag)===(b%2===0)){this.pc=(this.pc+signed(lit,8)*2)&0x1ffffe;cycles=2}}
    else if((op&0xfe00)===0xec00||(op&0xff00)===0xef00){const w2=this.word(this.pc);if((w2&0xf000)!==0xf000)this.fail('Invalid CALL/GOTO second word.');
      if((op&0xfe00)===0xec00){if(op&0x100)this.saveFast();this.push(this.pc+2)}this.pc=(((w2&4095)<<8)|lit)*2;cycles=2;
    } else if((op&0xffc0)===0xee00){const i=(op>>4)&3;if(i===3)this.fail('Invalid LFSR pointer.');const w2=this.word(this.pc);
      if((w2&0xff00)!==0xf000)this.fail('Invalid LFSR second word.');this.setFsr(i,((op&15)<<8)|(w2&255));this.pc+=2;cycles=2;
    } else if(op>=8&&op<=15){let ptr=this.ram[SFR.TBLPTRL]|(this.ram[SFR.TBLPTRH]<<8)|(this.ram[SFR.TBLPTRU]<<16);const mode=op&3;
      if(mode===3)ptr=(ptr+1)&0x3fffff;
      if(op&4)this.peripherals.flashBuffer.set(ptr,this.ram[SFR.TABLAT]);
      else this.ram[SFR.TABLAT]=ptr<32768?this.image.flash[ptr]:(this.image.extra.get(ptr)??255);
      if(mode===1)ptr=(ptr+1)&0x3fffff;if(mode===2)ptr=(ptr-1)&0x3fffff;
      this.ram[SFR.TBLPTRL]=ptr&255;this.ram[SFR.TBLPTRH]=(ptr>>8)&255;this.ram[SFR.TBLPTRU]=(ptr>>16)&63;cycles=2;
    } else if(op===0x0012||op===0x0013){this.pc=this.pop();if(op&1)this.restoreFast();cycles=2}
    else if(op===0x0010||op===0x0011){this.pc=this.pop();if(op&1)this.restoreFast();this.ram[SFR.INTCON]|=this.level===1?64:128;this.level=this.irqLevels.pop()??0;cycles=2}
    else if(op===0x0003){this.sleeping=true;this.ram[SFR.RCON]&=~4;this.ram[SFR.RCON]|=8;this.watchdog=0}
    else if(op===0x0004){this.watchdog=0;this.ram[SFR.RCON]|=12}
    else if(op===0x0005){this.push(this.pc)}else if(op===0x0006)this.pop();
    else if(op===0x0007){let w=this.w,c=this.carry,dc=!!(this.status&2);if((w&15)>9||dc)w+=6;if(this.w>0x99||c){w+=0x60;c=1}this.w=w;this.status=(this.status&~1)|c}
    else if(op===0x00ff){this.reset();this.resetReason='RESET instruction';return 1}
    else if(this.image.xinst&&op===0x0014){this.push(this.pc);this.pc=(this.ram[SFR.PCLATU]<<16)|(this.ram[SFR.PCLATH]<<8)|(this.w&254);cycles=2}
    else if(this.image.xinst&&(op&0xfe00)===0xe800){const i=(op>>6)&3,k=op&63,sub=!!(op&256);
      this.setFsr(i===3?2:i,this.fsr(i===3?2:i)+(sub?-k:k));if(i===3){this.pc=this.pop();cycles=2}
    } else if(this.image.xinst&&(op&0xff00)===0xea00){this.write(this.fsr(2),lit);this.setFsr(2,this.fsr(2)-1)}
    else if(this.image.xinst&&(op&0xff00)===0xeb00){const w2=this.word(this.pc);if((w2&0xf000)!==0xf000)this.fail('Invalid extended move second word.');
      const src=(this.fsr(2)+(op&127))&4095,dst=op&128?(this.fsr(2)+(w2&127))&4095:w2&4095;
      const v=this.read(src);this.indirectCache.clear();this.write(dst,v);this.pc+=2;cycles=2;
    } else this.fail(`Unsupported instruction 0x${op.toString(16).padStart(4,'0')} at 0x${at.toString(16).padStart(4,'0')}. Check the MCU target and XINST configuration.`);
    cycles+=this.extraCycles+interruptCycles;this.instructions++;this.peripherals.tick(cycles);this.cycles+=cycles;if(this.board.events?.length)this.board.pump();
    return cycles;
  }
  run(cycleBudget=100000,instructionLimit=250000){const target=this.cycles+cycleBudget;let n=0;while(this.cycles<target&&n++<instructionLimit)this.step();return n}
  snapshot(){return {pc:this.pc,w:this.w,status:this.status,bsr:this.ram[SFR.BSR],stack:this.ram[SFR.STKPTR]&31,cycles:this.cycles,instructions:this.instructions,
    time:this.cycles*4/this.frequency,sleeping:this.sleeping,ports:Array.from({length:5},(_,i)=>({name:'ABCDE'[i],port:this.board.readPort(i),lat:this.ram[SFR.LATA+i],tris:this.ram[SFR.TRISA+i]})),
    timers:{t0:this.ram[SFR.TMR0L]|(this.ram[SFR.TMR0H]<<8),t1:this.ram[SFR.TMR1L]|(this.ram[SFR.TMR1H]<<8),t2:this.ram[SFR.TMR2]},
    adc:this.peripherals.adcValue,baud:this.peripherals.baud(),config:this.image.config,xinst:this.image.xinst};}
}
