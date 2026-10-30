import {parseHex} from './hex.js?v=8';
import {PIC18} from './pic18.js?v=14';
import {DevBoard} from './board.js?v=14';
let board,cpu=null,running=false,speed=1,clock=20e6,filename='',lastWall=0,lastState=0,budget=0,timer=null,breakpoint=null;
let rateStart=0,rateCycles=0,rate=0,skipBreakpoint=false;
const ready=fetch(new URL('assets/proteus-netlist.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Circuit data could not load.');return r.json()}).then(data=>board=new DevBoard(data));
function sendState(error){if(!board)return;postMessage({type:'state',running,filename,clock,speed,rate,cpu:cpu?.snapshot()??null,board:board.snapshot(),error:error??cpu?.error??null});lastState=performance.now()}
function stop(){running=false;if(timer!==null)clearTimeout(timer);timer=null;budget=0}
function run(){if(!cpu)throw Error('Upload a PIC18F4550 HEX file first.');if(cpu.error)throw Error('Reset or load firmware before running again.');if(!board.inputs.power)throw Error('Turn board power on first.');if(running)return;
 running=true;skipBreakpoint=cpu.pc===breakpoint;lastWall=performance.now();rateStart=lastWall;rateCycles=cpu.cycles;budget=0;pump();}
function pump(){if(!running)return;try{
 const now=performance.now();budget=Math.min(clock/4*.2,budget+Math.max(0,now-lastWall)*clock/4/1000*speed);lastWall=now;
 if(board.inputs.pressed.includes(38)){budget=0;if(now-lastState>=50)sendState();timer=setTimeout(pump,20);return}
 const deadline=now+9;let n=0;
 while(budget>0&&performance.now()<deadline){if(skipBreakpoint)skipBreakpoint=false;else if(breakpoint!==null&&cpu.pc===breakpoint){stop();sendState();postMessage({type:'notice',message:`Paused at breakpoint 0x${breakpoint.toString(16)}.`});return}
   budget-=cpu.step();if(++n%2048===0&&performance.now()>=deadline)break;}
 if(now-rateStart>500){rate=(cpu.cycles-rateCycles)*4/clock/((now-rateStart)/1000);rateStart=now;rateCycles=cpu.cycles;}
 if(now-lastState>=50)sendState();timer=setTimeout(pump,budget>0?0:3);
 }catch(e){stop();sendState(e.message)}
}
self.onmessage=async({data})=>{try{await ready;
 switch(data.type){
   case 'init':sendState();break;
   case 'load':{
     const image=parseHex(data.text); // Validate before replacing a working firmware image.
     stop();filename=data.name;cpu=new PIC18(image,board,clock);if(data.preset)applyPreset(data.preset);
     sendState();if(data.autoRun)run();break;
   }
   case 'run':run();sendState();break;
   case 'pause':stop();sendState();break;
   case 'reset':stop();cpu?.reset();sendState();break;
   case 'step':stop();if(!cpu)throw Error('Upload firmware first.');if(!board.inputs.power)throw Error('Turn board power on first.');if(board.inputs.pressed.includes(38))throw Error('Release MCLR before stepping.');cpu.step();sendState();break;
   case 'speed':speed=Number(data.value);break;
   case 'clock':clock=Number(data.value);if(cpu){stop();cpu.frequency=clock;cpu.reset()}sendState();break;
   case 'input':board.setInput(data.kind,data.value);if(data.kind==='power'&&!data.value)stop();sendState();break;
   case 'preset':applyPreset(data.value);sendState();break;
   case 'serial':if(!cpu)throw Error('Load and run serial firmware first.');if(data.target!==board.inputs.mux)throw Error('Select the matching UART source with the RX selector.');cpu.peripherals.receive(data.text);sendState();break;
   case 'ir':if(!cpu)throw Error('Load and run firmware first.');board.sendIR(data.address,data.command);sendState();break;
   case 'clearSerial':board.uart='';sendState();break;
   case 'breakpoint':breakpoint=data.value;sendState();break;
   case 'dump':postMessage({type:'dump',internal:[...(cpu?.eeprom??[])],external:[...board.bus.memory],rtc:[...board.bus.rtc]});break;
 }
 }catch(e){if(cpu?.error)stop();postMessage({type:'error',message:e.message});sendState()}};
function applyPreset(name){
 if(name==='original'){board.inputs.pcfAddress=0x20;board.inputs.dips={DSW1:0,DSW2:255,DSW3:31};board.inputs.jumpers={JP1:false,JP2:false,JP3:false,JP4:false,JP5:false};}
 else if(name==='led'||name==='buttons'){board.inputs.dips={DSW1:255,DSW2:0,DSW3:0};}
 else if(name==='lcd'){board.inputs.dips={DSW1:0,DSW2:255,DSW3:31};}
 else if(name==='keypad'){board.inputs.dips={DSW1:0,DSW2:255,DSW3:31};}
 else if(name==='adc'){board.inputs.dips={DSW1:255,DSW2:0,DSW3:0};board.inputs.jumpers.JP2=true;}
 else if(name==='pwm'){board.inputs.dips={DSW1:0,DSW2:0,DSW3:0};}
 else if(name==='i2c'){board.inputs.pcfAddress=0x38;board.inputs.dips={DSW1:0,DSW2:0,DSW3:0};}
 board.invalidate();board.portsChanged();cpu?.pinInterrupts();
}
