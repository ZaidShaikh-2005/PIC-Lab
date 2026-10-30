export class LCD1602 {
 constructor(){this.reset()}
 reset(){this.ddram=new Uint8Array(128).fill(32);this.cgram=new Uint8Array(64);this.address=0;this.cg=false;this.four=false;this.high=null;this.readLow=false;this.display=false;this.cursor=false;this.blink=false;this.increment=true;this.entryShift=false;this.shift=0;this.lastE=0;this.busyUntil=0;this.commands=0;}
 output(time){const value=this.rs?(this.cg?this.cgram[this.address&63]:this.ddram[this.address&127]):((time<this.busyUntil?128:0)|(this.address&127));return this.four?(this.readLow?(value<<4)&240:value&240):value;}
 edge(e,rw,rs,data,time){this.rs=rs;
   if(this.lastE&&!e){
     if(rw){if(this.four)this.readLow=!this.readLow;if(rs&&(!this.four||!this.readLow))this.advance();}
     else{
       if(this.four){if(this.high===null)this.high=data&240;else{this.accept(this.high|((data>>4)&15),rs,time);this.high=null}}
       else this.accept(data,rs,time);
     }
   }this.lastE=e;
 }
 advance(){this.address=(this.address+(this.increment?1:-1))&(this.cg?63:127)}
 accept(value,rs,time){this.commands++;this.busyUntil=time+(rs?.000037:(value<=2?.00152:.000037));
   if(rs){if(this.cg)this.cgram[this.address&63]=value&31;else this.ddram[this.address&127]=value;this.advance();if(this.entryShift)this.shift+=(this.increment?1:-1);return}
   if(value===1){this.ddram.fill(32);this.address=0;this.cg=false;this.shift=0;this.high=null}
   else if(value===2){this.address=0;this.cg=false;this.shift=0}
   else if(value&128){this.address=value&127;this.cg=false}
   else if(value&64){this.address=value&63;this.cg=true}
   else if(value&32){this.four=!(value&16);this.high=null;this.readLow=false}
   else if(value&16){const right=!!(value&4);if(value&8)this.shift+=right?-1:1;else this.address=(this.address+(right?1:-1))&127}
   else if(value&8){this.display=!!(value&4);this.cursor=!!(value&2);this.blink=!!(value&1)}
   else if(value&4){this.increment=!!(value&2);this.entryShift=!!(value&1)}
 }
 snapshot(){const rows=[0,64].map(start=>Array.from({length:16},(_,i)=>this.display?this.ddram[(start+((i+this.shift+40)%40))&127]:32));return {rows,display:this.display,cursor:this.cursor,blink:this.blink,address:this.address,four:this.four,cgram:[...this.cgram],commands:this.commands};}
}

const bcd=n=>(Math.floor(n/10)<<4)|(n%10),unbcd=n=>(n>>4)*10+(n&15);
export class I2CBus {
 constructor(board){this.board=board;this.memory=new Uint8Array(4096).fill(255);this.rtc=new Uint8Array(64);this.rtcEpoch=Date.now();this.rtcBase=0;this.pointerRTC=0;this.pointerEE=0;this.busyEE=0;this.reset()}
 reset(){this.active=false;this.expectAddress=true;this.device=null;this.reading=false;this.count=0;this.log=[];this.transactions=0;this.pcf=255;this.events=0;this.bit={scl:1,sda:1,phase:'idle',value:0,n:0,drive:false};this.syncRTC()}
 time(){return this.board.cpu?this.board.cpu.cycles*4/this.board.cpu.frequency:0}
 start(){this.active=true;this.expectAddress=true;this.device=null;this.count=0;this.transactions++;this.trace('START')}
 stop(){if(this.device==='ee'&&this.count>2)this.busyEE=this.time()+.005;this.trace('STOP');this.active=false;this.device=null;this.bit.drive=false;}
 trace(text){this.log.push(text);if(this.log.length>80)this.log.shift();this.events++}
 writeByte(byte){let ack=false;
   if(this.expectAddress){const address=byte>>1;this.reading=!!(byte&1);this.device=address===this.board.inputs.pcfAddress?'pcf':address===0x68?'rtc':address===0x50&&this.time()>=this.busyEE?'ee':null;
     ack=!!this.device;this.expectAddress=false;this.count=0;this.trace(`${this.reading?'READ':'WRITE'} 0x${address.toString(16).padStart(2,'0')} · ${ack?'ACK':'NACK'}`);
   }else if(this.device&&!this.reading){ack=true;
     if(this.device==='pcf'){this.pcf=byte;this.board.invalidate();this.board.expanderChanged()}
     else if(this.device==='rtc'){if(this.count===0)this.pointerRTC=byte&63;else{this.syncRTC();this.rtc[this.pointerRTC]=byte;this.rtcWritten(this.pointerRTC);this.pointerRTC=(this.pointerRTC+1)&63}}
     else if(this.device==='ee'){if(this.count===0){this.eeHigh=byte&15}
       else if(this.count===1){this.pointerEE=((this.eeHigh<<8)|byte)&4095;this.pageEE=this.pointerEE&~31}
       else{this.memory[this.pointerEE]=byte;this.pointerEE=this.pageEE|((this.pointerEE+1)&31)}}
     this.count++;this.trace(`TX 0x${byte.toString(16).padStart(2,'0')} · ACK`);
   }else this.trace(`TX 0x${byte.toString(16).padStart(2,'0')} · NACK`);
   return ack;
 }
 readByte(){let value=255;if(this.device==='pcf')value=this.pcf;
   if(this.device==='rtc'){this.syncRTC();value=this.rtc[this.pointerRTC];this.pointerRTC=(this.pointerRTC+1)&63}
   if(this.device==='ee'){value=this.memory[this.pointerEE];this.pointerEE=(this.pointerEE+1)&4095}
   this.trace(`RX 0x${value.toString(16).padStart(2,'0')}`);return value;}
 ack(nack){this.trace(nack?'NACK':'ACK')}
 syncRTC(){if(this.rtc[0]&128)return;const d=new Date(this.rtcEpoch+(this.time()-this.rtcBase)*1000);
   this.rtc[0]=bcd(d.getSeconds());this.rtc[1]=bcd(d.getMinutes());
   const h=d.getHours();this.rtc[2]=this.rtc[2]&64?64|(h>=12?32:0)|bcd(h%12||12):bcd(h);
   this.rtc[3]=d.getDay()+1;this.rtc[4]=bcd(d.getDate());this.rtc[5]=bcd(d.getMonth()+1);this.rtc[6]=bcd(d.getFullYear()%100);}
 rtcWritten(index){if(index>6)return;const h=this.rtc[2]&64?(unbcd(this.rtc[2]&31)%12)+(this.rtc[2]&32?12:0):unbcd(this.rtc[2]&63);
   const d=new Date(2000+unbcd(this.rtc[6]),Math.max(0,unbcd(this.rtc[5])-1),Math.max(1,unbcd(this.rtc[4])),h,unbcd(this.rtc[1]),unbcd(this.rtc[0]&127));
   if(Number.isFinite(d.getTime())){this.rtcEpoch=d.getTime();this.rtcBase=this.time()}}
 // Software I²C: observe master GPIO edges; a slave pulls SDA down only during
 // ACK and read bits. Actual bytes feed the same devices as the MSSP master.
 edges(scl,sda){const q=this.bit;
   if(q.scl&&scl&&sda!==q.sda&&(q.phase==='idle'||q.phase==='byte'||q.phase==='wait')){
     if(!sda){this.start();q.phase='byte';q.value=0;q.n=0;q.drive=false}
     else{this.stop();q.phase='idle'}
   }
   if(!q.scl&&scl){
     if(q.phase==='byte'){q.value=(q.value<<1)|sda;q.n++;if(q.n===8){q.ack=this.writeByte(q.value);q.phase='ackReady'}}
     else if(q.phase==='ack')q.phase='ackDone';
     else if(q.phase==='read'){q.n++;if(q.n===8)q.phase='hostReady'}
     else if(q.phase==='hostAck'){this.ack(!!sda);q.ack=!sda;q.phase='hostDone'}
   }
   if(q.scl&&!scl){
     if(q.phase==='ackReady'){q.drive=q.ack;q.phase='ack'}
     else if(q.phase==='ackDone'){q.drive=false;q.n=0;q.value=0;if(this.reading&&this.device){q.value=this.readByte();q.drive=!(q.value&128);q.phase='read'}else q.phase='byte'}
     else if(q.phase==='read')q.drive=!(q.value&(128>>q.n));
     else if(q.phase==='hostReady'){q.drive=false;q.phase='hostAck'}
     else if(q.phase==='hostDone'){q.n=0;if(q.ack){q.value=this.readByte();q.drive=!(q.value&128);q.phase='read'}else{q.drive=false;q.phase='wait'}}
   }
   q.scl=scl;q.sda=sda;
 }
 snapshot(){this.syncRTC();return {pcf:this.pcf,address:this.board.inputs.pcfAddress,log:this.log,transactions:this.transactions,events:this.events,rtc:[...this.rtc.slice(0,8)],memory:[...this.memory.slice(0,64)]};}
}
