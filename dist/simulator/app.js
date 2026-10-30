import {TopBoard} from './topboard.js?v=14';
import {experimentMap} from './pcb-map.js?v=13';
import {Schematic,segmentPaths} from './schematic.js?v=8';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hex=(n,len=2)=>Number(n??0).toString(16).toUpperCase().padStart(len,'0');
const worker=new Worker(new URL('worker.js?v=14',import.meta.url),{type:'module'});let latest=null,netlist,schematic,topboard,toastTimer,audioCtx,oscillator,gain,selectedId=null;
const send=(type,data={})=>worker.postMessage({type,...data}),input=(kind,value)=>send('input',{kind,value});
document.addEventListener('click',e=>{const b=e.target.closest('[data-ir]');if(b)send('ir',{address:0,command:Number(b.dataset.ir)})});
const presets={'miniproject':'lcd','buttons-leds':'buttons','led-blink':'led','lcd-hello':'lcd','adc-pot':'adc','pwm-10khz':'pwm','uart-echo':'pwm','i2c-stepper':'i2c','i2c-relays':'i2c','keypad-row-scan':'keypad'};
function toast(message){$('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,4200)}
function error(message){$('#errorBanner').hidden=false;$('#errorText').textContent=message;}
function clearError(){$('#errorBanner').hidden=true;$('#errorText').textContent='';}
function dips(host,ref,labels){$(host).innerHTML=labels.map((label,i)=>`<button class="dip" data-dip="${ref}" data-bit="${i}" aria-pressed="false" aria-label="${ref} switch ${i+1}: ${html(label)}"><i></i>${html(label)}</button>`).join('');}
function build(){
 $('#ledBank').innerHTML=Array.from({length:8},(_,i)=>`<div class="ledunit"><i class="ledlight" id="led${i}" role="img" aria-label="RB${i} LED off"></i><span>RB${i}</span></div>`).join('');
 dips('#ledDips','DSW1',Array.from({length:8},(_,i)=>i+1));dips('#lcdDips','DSW2',Array.from({length:8},(_,i)=>'D'+i));dips('#controlDips','DSW3',['CON','RS','R/W','E','—']);
 $('#segments').innerHTML=[0,1].map(i=>`<svg class="segdisplay" viewBox="-2 -1 24 36" aria-label="Seven segment ${i+1}" role="img">${segmentPaths.map((d,j)=>`<path d="${d}" id="seg${i}-${j}"/>`).join('')}<circle cx="21" cy="31" r="1.5" id="seg${i}-7"/></svg>`).join('');
 const ids=[18,21,24,31],pins=['RC0','RC1','RC2','RE2'];$('#pushbuttons').innerHTML=ids.map((id,i)=>`<button class="momentary pushkey" data-button="${id}" aria-pressed="false" aria-label="Press ${pins[i]} button"><i></i>${pins[i]}</button>`).join('');
 const keys=netlist.components.filter(c=>c.symbol==='BUTTON'&&c.pins.every(p=>p.net?.startsWith('DIP.'))).sort((a,b)=>b.y-a.y||a.x-b.x),labels=['1','2','3','A','4','5','6','B','7','8','9','C'];
 $('#keypad').innerHTML=keys.map((c,i)=>`<button class="momentary" data-button="${c.id}" data-key="${labels[i]}" aria-pressed="false" aria-label="Keypad ${labels[i]}">${labels[i]}</button>`).join('');
 $('#coils').innerHTML=Array.from({length:4},(_,i)=>`<i id="coil${i}" title="ST${i+1}"></i>`).join('');$('#expanderBits').innerHTML=Array.from({length:8},(_,i)=>`<i id="pcf${i}" title="PCF P${i}">P${i}</i>`).join('');
 $('#portRows').innerHTML=[...'ABCDE'].map(n=>`<tr><td>P${n}</td><td id="port${n}">00</td><td id="lat${n}">00</td><td id="tris${n}">FF</td></tr>`).join('');
 schematic=new Schematic($('#schematic'),netlist,inspect,input);
 topboard=new TopBoard($('#pcbHost'),netlist,input);
}
function renderLCD(lcd){const key=JSON.stringify([lcd.rows,lcd.cgram,lcd.cursor,lcd.address]);if($('#lcdScreen').dataset.key===key)return;$('#lcdScreen').dataset.key=key;
 $('#lcdScreen').innerHTML=lcd.rows.map((row,r)=>`<div class="lcdrow">${row.map((v,i)=>{const cursor=lcd.cursor&&lcd.address===(r*64+i);return `<span class="lcdcell"${cursor?' style="border-bottom:2px solid currentColor"':''}>${v<8?`<span class="customglyph">${Array.from({length:40},(_,j)=>`<i class="${lcd.cgram[v*8+Math.floor(j/5)]&(16>>(j%5))?'on':''}"></i>`).join('')}</span>`:html(String.fromCharCode(v))}</span>`}).join('')}</div>`).join('');
 $('#lcdScreen').setAttribute('aria-label','LCD output: '+lcd.rows.map(row=>String.fromCharCode(...row)).join(' / '));
}
function apply(state){latest=state;const {board:b,cpu:c,running,filename}=state;
 $('.inspectorhero p').textContent=c?`Inspecting ${filename}`:'Upload your HEX to inspect execution.';
 $('#run').disabled=!c||running||!!state.error||!b.inputs.power;$('#pause').disabled=!running;$('#reset').disabled=!c;$('#step').disabled=!c||running||!!state.error||!b.inputs.power||b.inputs.pressed.includes(38);
 $('#simStatus').textContent=running?'RUNNING':state.error?'HALTED':c?'PAUSED':'READY';$('#simStatus').classList.toggle('running',running);$('#runningDot').classList.toggle('running',running);
 $('#runState').textContent=running?(b.inputs.pressed.includes(38)?'Held in reset':c.sleeping?'Running · SLEEP':'Executing HEX'):state.error?'Execution stopped':c?'Paused':'Waiting for HEX';
 $('#simTime').textContent=(c?.time??0).toFixed(3)+' s';$('#simRate').textContent=running?state.rate.toFixed(2)+'×':'—';
 $('#firmwareInfo').innerHTML=c?`<b>${html(filename)}</b><br>PC @ ${hex(c.pc,4)} · XINST ${c.xinst?'ON':'OFF'}`:'No firmware loaded';
 if(state.error)error(state.error);
 for(let i=0;i<8;i++){$('#led'+i).classList.toggle('on',b.leds[i]);$('#led'+i).setAttribute('aria-label',`RB${i} LED ${b.leds[i]?'on':'off'}`);$('#pcf'+i).classList.toggle('on',!!(b.i2c.pcf&(1<<i)));}
 $$('[data-dip]').forEach(n=>n.setAttribute('aria-pressed',String(!!(b.inputs.dips[n.dataset.dip]&(1<<Number(n.dataset.bit))))));
 $$('[data-dip-all]').forEach(n=>n.textContent=b.inputs.dips[n.dataset.dipAll]===(n.dataset.dipAll==='DSW3'?31:255)?'All off':'All on');
 $$('input[data-jumper]').forEach(n=>n.checked=!!b.inputs.jumpers[n.dataset.jumper]);
 $$('[data-button]').forEach(n=>{const pressed=b.inputs.pressed.includes(Number(n.dataset.button));n.classList.toggle('pressed',pressed);n.setAttribute('aria-pressed',String(pressed));});
 for(let i=0;i<2;i++)for(let j=0;j<8;j++)$('#seg'+i+'-'+j).classList.toggle('lit',!!(b.digits[i]&(1<<j)));
 renderLCD(b.lcd);$('#lcdMode').textContent=b.lcd.four?'4 BIT':'8 BIT';$('#lcdScreen').style.color=`rgba(27,52,32,${Math.max(.12,b.inputs.contrast)})`;
 for(const kind of ['pot','temperature','contrast'])$('#'+kind).value=String(b.inputs[kind]);
 $('#potValue').textContent=(b.inputs.pot*5).toFixed(2)+' V';$('#tempValue').textContent=b.inputs.temperature+' °C';$('#adcResult').textContent=c?.adc??'—';
 $('#motorRotor').setAttribute('transform',`rotate(${b.motor.angle} 55 55)`);$('#motorAngle').textContent=((b.motor.angle%360+360)%360).toFixed(0)+'°';$('#motorSteps').textContent=b.motor.steps.toFixed(0)+' half-step equivalents';
 for(let i=0;i<4;i++)$('#coil'+i).classList.toggle('on',!!(b.motor.pattern&(1<<i)));
 for(let i=0;i<2;i++){$('#relay'+i).classList.toggle('on',b.relays[i]);$('#relay'+i+' b').textContent=b.relays[i]?'NO':'NC';}
 $('#buzzerIndicator').classList.toggle('on',b.buzzer);$('#buzzerState').textContent=b.buzzer?'ON':'OFF';buzz(b,c?.time,running&&$('#sound').checked);
 const unbcd=v=>(v>>4)*10+(v&15),rtc=b.i2c.rtc,h=rtc[2]&64?`${unbcd(rtc[2]&31)}:${String(unbcd(rtc[1])).padStart(2,'0')}:${String(unbcd(rtc[0]&127)).padStart(2,'0')} ${rtc[2]&32?'PM':'AM'}`:[rtc[2]&63,rtc[1],rtc[0]&127].map(v=>String(unbcd(v)).padStart(2,'0')).join(':');
 $('#rtcTime').textContent=h;$('#rtcDate').textContent=`${unbcd(rtc[4])}/${unbcd(rtc[5])}/20${String(unbcd(rtc[6])).padStart(2,'0')} · ${rtc[0]&128?'Halted':'Simulated clock'}`;
 $('#eepromPreview').textContent=b.i2c.memory.slice(0,16).map(v=>hex(v)).join(' ');$('#i2cLog').textContent=b.i2c.log.slice(-8).join('\n')||'Waiting for firmware I²C activity…';$('#i2cLog').scrollTop=$('#i2cLog').scrollHeight;
 if($('#terminal').dataset.value!==b.uart){$('#terminal').textContent=b.uart||'Waiting for UART transmission…';$('#terminal').dataset.value=b.uart;$('#terminal').scrollTop=$('#terminal').scrollHeight;}$('#espLog').hidden=!b.esp;if(b.esp&&$('#espLog').dataset.value!==b.esp){$('#espLog').textContent=b.esp;$('#espLog').dataset.value=b.esp;$('#espLog').scrollTop=$('#espLog').scrollHeight}
 $('#pcfAddress').value=b.inputs.pcfAddress;$('#mux').value=b.inputs.mux;$('#power').checked=b.inputs.power;
 if(c){$('#regPC').textContent=hex(c.pc,4);$('#regW').textContent=hex(c.w);$('#regStatus').textContent=hex(c.status);$('#regStack').textContent=c.bsr+' / '+c.stack;
   for(const p of c.ports){$('#port'+p.name).textContent=hex(p.port);$('#lat'+p.name).textContent=hex(p.lat);$('#tris'+p.name).textContent=hex(p.tris)}
   $('#instructionCount').textContent=c.instructions.toLocaleString();$('#cycleCount').textContent=c.cycles.toLocaleString();$('#timer0').textContent=hex(c.timers.t0,4);$('#timer1').textContent=hex(c.timers.t1,4);$('#uartBaud').textContent=c.baud.toLocaleString();$('#xinst').textContent=c.xinst?'ON':'OFF';
 }
 $('#warnings').hidden=!b.warnings.length;$('#warnings').textContent=b.warnings.slice(-3).join(' ');
 schematic?.update(b);topboard?.update(state);drawScope(b,c);if(selectedId!==null&&$('#componentInspector input[type=range]')){};
}
function drawScope(b,c){const canvas=$('#scope'),r=canvas.getBoundingClientRect();if(!r.width)return;const ratio=Math.min(devicePixelRatio,2),w=Math.round(r.width*ratio),h=Math.round(r.height*ratio);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 const ctx=canvas.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);const width=r.width,height=r.height,left=24,right=12,top=18,bottom=27,xw=width-left-right,yh=height-top-bottom;
 ctx.clearRect(0,0,width,height);ctx.strokeStyle='#dce5d1';ctx.lineWidth=.5;for(let i=0;i<=10;i++){const x=left+i*xw/10;ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,top+yh);ctx.stroke()}for(let i=0;i<3;i++){const y=top+i*yh/2;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(left+xw,y);ctx.stroke()}
 ctx.fillStyle='#8a9d7e';ctx.font='8px monospace';ctx.fillText('5 V',1,top+3);ctx.fillText('0 V',1,top+yh+3);
 ctx.strokeStyle='#579749';ctx.lineWidth=1.7;ctx.beginPath();
 if(b.pwm){const period=1/b.pwm.frequency,total=period*8;for(let i=0;i<8;i++){const x=left+i*xw/8,x2=x+xw/8*b.pwm.duty;ctx.lineTo(x,top+yh);ctx.lineTo(x,top);ctx.lineTo(x2,top);ctx.lineTo(x2,top+yh);ctx.lineTo(x+xw/8,top+yh)}
   $('#pwmInfo').textContent=`${(b.pwm.frequency/1000).toFixed(2)} kHz · ${(b.pwm.duty*100).toFixed(1)}%`;$('#traceInfo').textContent=`8 periods · ${(total*1000).toFixed(3)} ms`;
 }else{const now=c?.time??0,start=now-.1,events=b.trace,visible=events.filter(e=>e.t>=start),prior=events.filter(e=>e.t<start).at(-1),initial=prior?.v??visible[0]?.v??0;let level=initial;ctx.moveTo(left,top+(level?0:yh));
   for(const e of visible){const x=left+Math.max(0,Math.min(1,(e.t-start)/.1))*xw;ctx.lineTo(x,top+(level?0:yh));level=e.v;ctx.lineTo(x,top+(level?0:yh))}ctx.lineTo(left+xw,top+(level?0:yh));$('#pwmInfo').textContent='Digital GPIO';$('#traceInfo').textContent=`${visible.length} edges · 100 ms`;
 }ctx.stroke();ctx.fillStyle='#879c7a';ctx.fillText(b.pwm?'Calculated Timer2 / CCP1 waveform':'Instruction-timed GPIO transitions',left,height-8);
}
function ensureAudio(){if(audioCtx)return;try{audioCtx=new(window.AudioContext||window.webkitAudioContext)();oscillator=audioCtx.createOscillator();oscillator.type='square';oscillator.frequency.value=2400;gain=audioCtx.createGain();gain.gain.value=0;oscillator.connect(gain);gain.connect(audioCtx.destination);oscillator.start()}catch{audioCtx=null}}
// BUZ2 is an active buzzer switched by Q2 from RE0: steady RE0 high sounds its ~2.4 kHz tone; if the firmware toggles RE0 faster than ~60 Hz the pitch follows that toggle rate.
function buzz(b,now,enabled){if(!audioCtx)return;if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});let freq=2400,on=enabled&&b.buzzer;const ev=b.buzzTrace||[],recent=ev.filter(e=>now-e.t<.06).slice(-8);if(enabled&&recent.length>=4){const span=recent.at(-1).t-recent[0].t,f=span>0?(recent.length-1)/(2*span):0;if(f>=60&&f<=12000){freq=f;on=true}}oscillator.frequency.setTargetAtTime(freq,audioCtx.currentTime,.005);gain.gain.setTargetAtTime(on?.05:0,audioCtx.currentTime,.01);}
function inspect(id){const c=netlist.components.find(c=>c.id===id);if(!c)return;selectedId=id;const host=$('#componentInspector');host.hidden=false;host.innerHTML=`<button class="plain small" id="closeComponent">Close component ↑</button><h3>${html(c.ref||'SW'+c.id)} · ${html(c.value||c.symbol)}</h3><p>Connections recovered from your Proteus project.</p><table class="porttable"><thead><tr><th>PIN</th><th>SIGNAL</th></tr></thead><tbody>${c.pins.map(p=>`<tr><td>${html(p.name)}</td><td>${html(p.net||'Hidden / unconnected')}</td></tr>`).join('')}</tbody></table><button class="plain small" id="focusComponent">Focus on schematic ↗</button>`;
 if(c.symbol==='POT-HG'||c.symbol==='LM35'){const kind=c.ref==='RV1'?'contrast':c.symbol==='LM35'?'temperature':'pot',value=latest?.board.inputs[kind]??0,max=kind==='temperature'?150:1;const label=document.createElement('label');label.className='analoglabel';label.textContent='Adjust '+kind;const range=document.createElement('input');range.type='range';range.min='0';range.max=String(max);range.step=kind==='temperature'?'1':'.001';range.value=value;range.addEventListener('input',()=>input(kind,Number(range.value)));label.append(range);host.append(label);}
 $('#closeComponent').onclick=()=>{host.hidden=true;selectedId=null};$('#focusComponent').onclick=()=>{setView('schematic');schematic.focus(id)};
}
function setView(view){
 for(const [name,id]of [['pcb','pcbHost'],['bench','bench'],['schematic','schematicHost']]){$('#'+id).hidden=view!==name;$('#'+(name==='schematic'?'schematic':name)+'View').classList.toggle('active',view===name)}
 $('#fitSchematic').hidden=view!=='schematic';
 if(view==='schematic'){schematic.fit();if(latest)schematic.update(latest.board)}
 if(view==='pcb')topboard?.resize();
 if(view==='bench'&&latest)drawScope(latest.board,latest.cpu);
}
async function load(file){if(file.size>6*1024*1024){error('HEX file is too large. Choose an Intel HEX for the 32 KB PIC18F4550.');return}try{const text=await file.text();clearError();send('load',{text,name:file.name,autoRun:$('#autoRun').checked});}catch(e){error(e.message)}}
$('#hexFile').addEventListener('change',e=>{if(e.target.files[0])load(e.target.files[0]);e.target.value=''});
for(const type of ['dragenter','dragover'])$('#dropzone').addEventListener(type,e=>{e.preventDefault();$('#dropzone').classList.add('dragover')});for(const type of ['dragleave','drop'])$('#dropzone').addEventListener(type,e=>{e.preventDefault();$('#dropzone').classList.remove('dragover');if(type==='drop'&&e.dataTransfer.files[0])load(e.dataTransfer.files[0])});
$('#example').onchange=()=>topboard?.setExperiment($('#example').value);
$('#loadExample').onclick=async()=>{const name=$('#example').value;if(!name){toast('Choose an example HEX first.');return}try{const r=await fetch(new URL('examples/'+name+'.hex',import.meta.url));if(!r.ok)throw Error('Example HEX could not load.');clearError();send('load',{text:await r.text(),name:name+'.hex',autoRun:true,preset:presets[name]});$('#preset').value=presets[name]==='buttons'?'led':presets[name]==='keypad'?'lcd':presets[name];topboard?.setExperiment(name);setView('pcb');toast('Example HEX loaded. Connection switches set for this experiment.');}catch(e){error(e.message)}};
for(const type of ['run','pause','reset','step'])$('#'+type).onclick=()=>{clearError();send(type)};
$('#clock').onchange=e=>{clearError();send('clock',{value:Number(e.target.value)});toast('Oscillator frequency updated. MCU reset.');};$('#speed').onchange=e=>send('speed',{value:Number(e.target.value)});
$('#preset').onchange=e=>send('preset',{value:e.target.value});$('#power').onchange=e=>input('power',e.target.checked);
document.addEventListener('click',e=>{const dip=e.target.closest('button[data-dip]');if(dip){const ref=dip.dataset.dip,bit=Number(dip.dataset.bit);input('dip',{ref,bit,on:!(latest?.board.inputs.dips[ref]&(1<<bit))});}
 const all=e.target.closest('[data-dip-all]');if(all){const ref=all.dataset.dipAll,n=ref==='DSW3'?5:8,on=latest?.board.inputs.dips[ref]!==((1<<n)-1);for(let bit=0;bit<n;bit++)input('dip',{ref,bit,on});}});
$$('input[data-jumper]').forEach(n=>n.onchange=()=>input('jumper',{ref:n.dataset.jumper,on:n.checked}));
for(const kind of ['pot','temperature','contrast'])$('#'+kind).oninput=e=>input(kind,Number(e.target.value));$('#pcfAddress').onchange=e=>input('pcfAddress',Number(e.target.value));$('#mux').onchange=e=>input('mux',e.target.value);
const heldPointers=new Map(),heldKeys=new Map();
document.addEventListener('pointerdown',e=>{const n=e.target.closest('[data-button]');if(!n||e.button!==0)return;e.preventDefault();const id=Number(n.dataset.button);if($('#latchButtons').checked){input('button',{id,down:!latest?.board.inputs.pressed.includes(id)});return}
 heldPointers.set(e.pointerId,id);n.setPointerCapture?.(e.pointerId);input('button',{id,down:true});});
const release=e=>{const id=heldPointers.get(e.pointerId);if(id!==undefined){input('button',{id,down:false});heldPointers.delete(e.pointerId)}};
document.addEventListener('pointerup',release);document.addEventListener('pointercancel',release);
document.addEventListener('keydown',e=>{if(e.repeat||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||$('#helpDialog').open)return;
 const n=e.target.closest('[data-button]');if(n&&(e.key===' '||e.key==='Enter')){e.preventDefault();heldKeys.set(e.code,Number(n.dataset.button));input('button',{id:Number(n.dataset.button),down:true});return}
 const key=$$('[data-key]').find(n=>n.dataset.key.toLowerCase()===e.key.toLowerCase());if(key){e.preventDefault();heldKeys.set(e.code,Number(key.dataset.button));input('button',{id:Number(key.dataset.button),down:true})}});
document.addEventListener('keyup',e=>{const id=heldKeys.get(e.code);if(id!==undefined){input('button',{id,down:false});heldKeys.delete(e.code)}});window.addEventListener('blur',()=>{for(const id of [...heldKeys.values(),...heldPointers.values()])input('button',{id,down:false});heldKeys.clear();heldPointers.clear()});
$('#serialForm').onsubmit=e=>{e.preventDefault();const text=$('#serialInput').value+($('#newline').checked?'\r\n':'');send('serial',{text,target:$('#mux').value});$('#serialInput').value=''};$('#clearSerial').onclick=()=>send('clearSerial');
$('#sound').onchange=()=>{if($('#sound').checked)ensureAudio();if(latest)buzz(latest.board,latest.cpu?.time,latest.running&&$('#sound').checked);};for(const type of ['pointerdown','keydown'])addEventListener(type,ensureAudio,{once:true,capture:true});
$('#breakpointForm').onsubmit=e=>{e.preventDefault();const v=$('#breakpoint').value.trim().replace(/^0x/i,'');if(!/^[0-9a-f]{1,6}$/i.test(v)||parseInt(v,16)>=32768||parseInt(v,16)%2){toast('Use an even hexadecimal byte address between 0000 and 7FFE.');return}send('breakpoint',{value:parseInt(v,16)});toast('Breakpoint set at 0x'+v.toUpperCase());};$('#clearBreakpoint').onclick=()=>{send('breakpoint',{value:null});$('#breakpoint').value='';toast('Breakpoint cleared.')};
$('#pcbView').onclick=()=>setView('pcb');$('#benchView').onclick=()=>setView('bench');$('#schematicView').onclick=()=>setView('schematic');$('#fitSchematic').onclick=()=>schematic.fit();$('#fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('#simulationView').requestFullscreen()}catch{toast('Fullscreen is unavailable in this browser.')}};
for(const id of ['helpOpen','helpInline'])$('#'+id).onclick=()=>$('#helpDialog').showModal();$('#helpClose').onclick=()=>$('#helpDialog').close();$('#dismissError').onclick=clearError;
$('#dumpMemory').onclick=()=>send('dump');
worker.onmessage=({data})=>{if(data.type==='state')apply(data);else if(data.type==='error')error(data.message);else if(data.type==='notice')toast(data.message);else if(data.type==='dump'){const text=JSON.stringify({PIC18_EEPROM:data.internal,LC32_EEPROM:data.external,DS1307:data.rtc},null,2),url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='PIC18-simulation-memory.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),500);}};
worker.onerror=e=>error(`Simulator worker could not start: ${e.message}. Run the website through HTTP; use START-WEBSITE.bat or the README command.`);
new ResizeObserver(()=>{if(latest)drawScope(latest.board,latest.cpu)}).observe($('#scope'));
window.addEventListener('pagehide',()=>{worker.terminate();audioCtx?.close()},{once:true});
try{const r=await fetch(new URL('assets/proteus-netlist.json',import.meta.url));if(!r.ok)throw Error('Proteus circuit data unavailable.');netlist=await r.json();build();send('init');const requested=new URLSearchParams(location.search).get('experiment');const example=experimentMap[requested]||requested;if(example&&presets[example]){$('#example').value=example;topboard.setExperiment(example);$('#loadExample').click();}}catch(e){error(e.message)}
