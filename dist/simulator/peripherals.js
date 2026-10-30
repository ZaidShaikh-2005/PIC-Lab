// Cycle-based PIC18F4550 peripherals. Register numbers follow Microchip DS39632E.
const R={PIE1:0xf9d,PIR1:0xf9e,PIR2:0xfa1,EECON1:0xfa6,EECON2:0xfa7,EEDATA:0xfa8,EEADR:0xfa9,
 RCSTA:0xfab,TXSTA:0xfac,TXREG:0xfad,RCREG:0xfae,SPBRG:0xfaf,SPBRGH:0xfb0,T3CON:0xfb1,TMR3L:0xfb2,TMR3H:0xfb3,BAUDCON:0xfb8,
 CCP1CON:0xfbd,CCPR1L:0xfbe,ADCON2:0xfc0,ADCON1:0xfc1,ADCON0:0xfc2,ADRESL:0xfc3,ADRESH:0xfc4,
 SSPCON2:0xfc5,SSPCON1:0xfc6,SSPSTAT:0xfc7,SSPADD:0xfc8,SSPBUF:0xfc9,T2CON:0xfca,PR2:0xfcb,TMR2:0xfcc,
 T1CON:0xfcd,TMR1L:0xfce,TMR1H:0xfcf,T0CON:0xfd5,TMR0L:0xfd6,TMR0H:0xfd7,INTCON:0xff2};
export class Peripherals {
 constructor(cpu,board){this.cpu=cpu;this.board=board;this.r=cpu.ram}
 reset(){this.div0=0;this.div1=0;this.div2=0;this.div3=0;this.post2=0;this.latch0=0;this.latch1=0;this.latch3=0;
   this.adcDue=0;this.adcValue=0;this.adcSample=0;this.ssp=null;this.tx=null;this.txHolding=null;this.rx=[];this.rxQueue=[];this.rxDue=0;
   this.unlock=0;this.eeDue=0;this.eePending=null;this.flashBuffer=new Map();this.lastRA4=0;this.lastRC0=0;
 }
 baud(){const r=this.r,b16=!!(r[R.BAUDCON]&8),brgh=!!(r[R.TXSTA]&4),v=r[R.SPBRG]+(b16?r[R.SPBRGH]*256:0);
   return Math.round(this.cpu.frequency/((b16?(brgh?4:16):(brgh?16:64))*(v+1)))}
 serialCycles(){return Math.max(10,Math.round(this.cpu.frequency/this.baud()/4*10))}
 receive(text){for(const b of new TextEncoder().encode(text))this.rxQueue.push(b);if(!this.rxDue)this.rxDue=this.cpu.cycles+this.serialCycles()}
 read(a,v){
   if(a===R.SSPBUF){this.r[R.SSPSTAT]&=~1;return v}
   if(a===R.RCREG){const b=this.rx.shift()??v;if(!this.rx.length)this.r[R.PIR1]&=~32;return b}
   if(a===R.TMR0L&&!(this.r[R.T0CON]&64))this.latch0=this.r[R.TMR0H];
   if(a===R.TMR0H&&!(this.r[R.T0CON]&64))return this.latch0;
   if(a===R.TMR1L&&this.r[R.T1CON]&128)this.latch1=this.r[R.TMR1H];
   if(a===R.TMR1H&&this.r[R.T1CON]&128)return this.latch1;
   if(a===R.TMR3L&&this.r[R.T3CON]&128)this.latch3=this.r[R.TMR3H];
   if(a===R.TMR3H&&this.r[R.T3CON]&128)return this.latch3;
   if(a===R.EECON2)return 0;
   return v;
 }
 write(a,v,old){const r=this.r,now=this.cpu.cycles;
   if(a===R.TMR0H&&!(r[R.T0CON]&64)){this.latch0=v;r[a]=old}
   if(a===R.TMR0L){if(!(r[R.T0CON]&64))r[R.TMR0H]=this.latch0;this.div0=-2}
   if(a===R.TMR1H&&r[R.T1CON]&128){this.latch1=v;r[a]=old}
   if(a===R.TMR1L){if(r[R.T1CON]&128)r[R.TMR1H]=this.latch1;this.div1=0}
   if(a===R.TMR3H&&r[R.T3CON]&128){this.latch3=v;r[a]=old}
   if(a===R.TMR3L){if(r[R.T3CON]&128)r[R.TMR3H]=this.latch3;this.div3=0}
   if(a===R.T2CON||a===R.TMR2){this.div2=0;this.post2=0}
   if(a===R.ADCON0&&v&3&&v&2&&!this.adcDue){
     const channel=(v>>2)&15,enabled=[13,13,13,12,11,10,9,8,7,6,5,4,3,2,1,0][r[R.ADCON1]&15],voltage=channel<enabled?this.board.analog(channel):0,neg=r[R.ADCON1]&16?this.board.analog(2):0,pos=r[R.ADCON1]&32?this.board.analog(3):5;
     this.adcSample=Math.max(0,Math.min(1023,Math.round((voltage-neg)/Math.max(.001,pos-neg)*1023)));
     const tad=[2,8,32,16,4,16,64,16][r[R.ADCON2]&7],acq=[0,2,4,6,8,12,16,20][(r[R.ADCON2]>>3)&7];
     this.adcDue=now+Math.max(2,Math.ceil((12+acq)*tad/4));
   }
   if(a===R.ADCON0&&(!(v&1)||!(v&2)))this.adcDue=0;
   if(a===R.SSPCON1){if(v&32&&(v&15)!==8)this.cpu.fail('MSSP is configured for SPI or an I²C slave mode. This board simulator supports I²C master mode (SSPM=8) and software I²C.');this.board.invalidate()}
   if(a===R.SSPCON2&&v&31){
     if(!(r[R.SSPCON1]&32))return;
     if(this.ssp){r[R.SSPCON1]|=128;return}
     const bit=[1,2,4,8,16].find(mask=>v&mask);
     this.ssp={kind:bit,due:now+(r[R.SSPADD]+1)*(bit===8?8:1)};
   }
   if(a===R.SSPBUF&&r[R.SSPCON1]&32){
     if(this.ssp){r[R.SSPCON1]|=128;return}
     r[R.SSPSTAT]|=5;this.ssp={kind:'write',value:v,due:now+9*(r[R.SSPADD]+1)};
   }
   if(a===R.TXSTA){r[R.TXSTA]=(v&~2)|(this.tx?0:2);if(v&16)this.cpu.fail('Synchronous EUSART mode is not implemented. Use asynchronous serial firmware.');this.startTx()}
   if(a===R.RCSTA){if(!(v&16)){this.rx=[];r[R.RCSTA]&=~2;r[R.PIR1]&=~32}this.startTx()}
   if(a===R.TXREG){if(this.txHolding!==null){this.board.warn('UART TXREG was overwritten before TXIF became ready.');}this.txHolding=v;r[R.PIR1]&=~16;this.startTx()}
   if(a===R.EECON2){this.unlock=v===0x55?1:v===0xaa&&this.unlock===1?2:0;return}
   if(a===R.EECON1&&v&1){if(v&128){const ptr=r[0xff6]|(r[0xff7]<<8)|(r[0xff8]<<16);r[R.EEDATA]=this.cpu.image.flash[ptr]??255}
     else r[R.EEDATA]=this.cpu.eeprom[r[R.EEADR]];r[a]&=~1;}
   if(a===R.EECON1&&v&2&&v&4){
     if(this.unlock!==2){r[a]&=~2;this.board.warn('EEPROM write ignored: missing 0x55 / 0xAA unlock.');return}
     if(v&0xc0)this.cpu.fail('Flash/configuration programming through EECON1 is outside the supported peripheral model.');
     this.eeDue=now+this.cpu.frequency/4*.005;this.eePending=[r[R.EEADR],r[R.EEDATA]];
   }
   if(a!==R.EECON2&&a!==R.EECON1)this.unlock=0;
 }
 startTx(){const r=this.r;if(!this.tx&&this.txHolding!==null&&r[R.TXSTA]&32&&r[R.RCSTA]&128){
   this.tx={value:this.txHolding,start:this.cpu.cycles,due:this.cpu.cycles+this.serialCycles()};this.txHolding=null;
   r[R.PIR1]|=16;r[R.TXSTA]&=~2;}}
 timer16(lo,hi,count,flag,pir){if(!count)return;let v=this.r[lo]+this.r[hi]*256+count;if(v>65535)this.r[pir]|=flag;v&=65535;this.r[lo]=v&255;this.r[hi]=v>>8;}
 pinEdges(){const ra4=this.board.readPort(0)>>4&1,rc0=this.board.readPort(2)&1;
   if((this.r[R.T0CON]&0xa0)===0xa0&&ra4!==this.lastRA4&&!!ra4!==!!(this.r[R.T0CON]&16))this.increment0(1);
   if(rc0&&!this.lastRC0){if((this.r[R.T1CON]&3)===3)this.increment13(1,1);if((this.r[R.T3CON]&3)===3)this.increment13(3,1)}
   this.lastRA4=ra4;this.lastRC0=rc0;
 }
 increment0(c){const r=this.r,pre=r[R.T0CON]&8?1:2<<(r[R.T0CON]&7);this.div0+=c;const n=Math.max(0,Math.floor(this.div0/pre));if(!n)return;this.div0-=n*pre;
   if(r[R.T0CON]&64){const v=r[R.TMR0L]+n;if(v>255)r[R.INTCON]|=4;r[R.TMR0L]=v&255}else this.timer16(R.TMR0L,R.TMR0H,n,4,R.INTCON);}
 increment13(i,c){const ctrl=i===1?R.T1CON:R.T3CON,pre=1<<((this.r[ctrl]>>4)&3),key=i===1?'div1':'div3';this[key]+=c;const n=Math.floor(this[key]/pre);this[key]-=n*pre;
   this.timer16(i===1?R.TMR1L:R.TMR3L,i===1?R.TMR1H:R.TMR3H,n,i===1?1:2,i===1?R.PIR1:R.PIR2);}
 pwm(){const r=this.r;if((r[R.CCP1CON]&12)!==12||!(r[R.T2CON]&4))return null;
   const duty=r[R.CCPR1L]*4+((r[R.CCP1CON]>>4)&3);return r[R.TMR2]*4+Math.floor(this.div2*4/([1,4,16,16][r[R.T2CON]&3]))<duty?1:0;}
 tick(cycles){const r=this.r,now=this.cpu.cycles+cycles,awake=!this.cpu.sleeping;
   if(awake){if(r[R.T0CON]&128&&!(r[R.T0CON]&32))this.increment0(cycles);
     if(r[R.T1CON]&1&&!(r[R.T1CON]&2))this.increment13(1,cycles);
     if(r[R.T3CON]&1&&!(r[R.T3CON]&2))this.increment13(3,cycles);
     if(r[R.T2CON]&4){const pre=[1,4,16,16][r[R.T2CON]&3];this.div2+=cycles;const n=Math.floor(this.div2/pre);this.div2-=n*pre;
       if(n){let value=r[R.TMR2]+n,period=r[R.PR2]+1,wrap=Math.floor(value/period);r[R.TMR2]=value%period;this.post2+=wrap;
         const post=((r[R.T2CON]>>3)&15)+1;if(this.post2>=post){r[R.PIR1]|=2;this.post2%=post}}}
   }
   if(this.adcDue&&now>=this.adcDue){const v=this.adcSample;this.adcValue=v;if(r[R.ADCON2]&128){r[R.ADRESL]=v&255;r[R.ADRESH]=v>>8}else{r[R.ADRESL]=(v<<6)&255;r[R.ADRESH]=v>>2}
     r[R.ADCON0]&=~2;r[R.PIR1]|=64;this.adcDue=0;}
   if(this.ssp&&now>=this.ssp.due){const event=this.ssp;this.ssp=null;const bus=this.board.bus;
     if(event.kind===1||event.kind===2){bus.start();r[R.SSPCON2]&=~event.kind;r[R.SSPSTAT]=(r[R.SSPSTAT]|8)&~16}
     else if(event.kind===4){bus.stop();r[R.SSPCON2]&=~4;r[R.SSPSTAT]=(r[R.SSPSTAT]|16)&~8}
     else if(event.kind===8){r[R.SSPBUF]=bus.readByte();r[R.SSPSTAT]|=1;r[R.SSPCON2]&=~8}
     else if(event.kind===16){bus.ack(!!(r[R.SSPCON2]&32));r[R.SSPCON2]&=~16}
     else{const ack=bus.writeByte(event.value);r[R.SSPCON2]=(r[R.SSPCON2]&~64)|(ack?0:64);r[R.SSPSTAT]&=~5}
     r[R.PIR1]|=8;
   }
   if(this.tx&&now>=this.tx.due){this.board.serialOut(this.tx.value);this.tx=null;r[R.TXSTA]|=2;this.startTx()}
   if(this.txHolding===null)r[R.PIR1]|=16;else r[R.PIR1]&=~16;
   if(this.rxQueue.length&&now>=this.rxDue){const byte=this.rxQueue.shift();this.rxDue=now+this.serialCycles();
     if(r[R.RCSTA]&128&&r[R.RCSTA]&16&&!(r[R.RCSTA]&2)){
       if(this.rx.length<2)this.rx.push(byte);else r[R.RCSTA]|=2;
     }
   }
   if(this.rx.length)r[R.PIR1]|=32;else r[R.PIR1]&=~32;
   if(this.eeDue&&now>=this.eeDue){this.cpu.eeprom[this.eePending[0]]=this.eePending[1];r[R.EECON1]&=~2;r[R.PIR2]|=16;this.eeDue=0;this.eePending=null}
   // WDT uses its nominal RC period. Clock, analog and instruction-cycle timing
   // are idealized; production timing must be validated with the real device.
   if((this.cpu.image.extra.get(0x300003)??0)&1||r[0xfd1]&1){this.cpu.watchdog+=cycles;const scale=1<<(((this.cpu.image.extra.get(0x300003)??0)>>1)&15);
     if(this.cpu.watchdog>this.cpu.frequency/4*.018*scale){if(this.cpu.sleeping){this.cpu.sleeping=false;this.cpu.watchdog=0;r[0xfd0]&=~8}else{this.cpu.reset();this.cpu.resetReason='Watchdog reset'}}}
 }
}
