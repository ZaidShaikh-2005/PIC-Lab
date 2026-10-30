import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {dipMap,buttonMap,jumperMap,keypadMap,setups,unmappedButtons} from './dist/simulator/pcb-map.js';
import {segmentPaths} from './dist/simulator/schematic.js';
import {replaceDipSwitchModels} from './dist/simulator/dip-switch.js';
import {applyOriginalPCBFinish} from './dist/simulator/pcb-finish.js';
import {layoutDipTargets} from './dist/simulator/pcb-controls.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=(s,h=document)=>h.querySelector(s);

export class TopBoard {
 constructor(host,netlist,send) {
  this.host=host;this.netlist=netlist;this.send=send;this.widgets=[];this.objects=new Map();this.experiment='';
  host.innerHTML=`<div class="pcb-caption"><div><span class="eyebrow">YOUR BOARD · LIVE TOP VIEW</span><strong id="pcbTitle">PIC18F4550 development board</strong><span class="pcb-instructions">Hold pushbuttons · click individual switches · drag R6 / J8 to adjust</span><output id="pcbLiveStatus" aria-live="polite">Board controls are ready.</output></div><div class="pcb-tools"><button id="pcbZoomOut" aria-label="Zoom out">−</button><button id="pcbFit">Fit board</button><button id="pcbZoomIn" aria-label="Zoom in">+</button><label><input id="pcbLabels" type="checkbox" checked> Labels</label></div></div><div class="pcb-workspace"><div class="pcb-viewport"><div class="pcb-loading" role="status">Loading your board model…</div><div class="pcb-overlays"></div></div><svg class="pcb-wires" aria-label="External experiment connections"></svg><div class="pcb-external" hidden></div></div><div class="pcb-description">Interact with the visible board controls directly. Scroll to zoom; right-drag to pan.</div>`;
  this.viewport=$('.pcb-viewport',host);this.overlay=$('.pcb-overlays',host);this.dock=$('.pcb-external',host);this.wires=$('.pcb-wires',host);
  $('#pcbFit',host).onclick=()=>this.fit();
  for(const [id,factor] of [['pcbZoomIn',1.25],['pcbZoomOut',.8]])$('#'+id,host).onclick=()=>{if(this.camera){this.camera.zoom=Math.max(.7,Math.min(5,this.camera.zoom*factor));this.camera.updateProjectionMatrix();this.draw()}};
  $('#pcbLabels',host).onchange=e=>host.classList.toggle('hide-pcb-labels',!e.target.checked);
  this.ready=this.init().catch(e=>{$('.pcb-loading',host).textContent='Board view could not load: '+e.message+'. The instrument panel is still available.';console.error(e)});
 }
 async init() {
  const [pcb,response]=await Promise.all([fetch('assets/board.json').then(r=>r.json()),fetch('assets/board.glb.gz')]);
  if(!response.ok)throw Error('Board model unavailable');this.pcb=pcb;
  const buffer=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  this.model=(await new GLTFLoader().parseAsync(buffer,'')).scene;
  this.scene=new THREE.Scene();this.camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,10000);
  this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;
  this.renderer.domElement.setAttribute('aria-label','Your PCB in a fixed top view with live simulation controls');this.viewport.prepend(this.renderer.domElement);
  const pmrem=new THREE.PMREMGenerator(this.renderer),room=new RoomEnvironment();this.scene.environment=pmrem.fromScene(room,.04).texture;room.dispose();pmrem.dispose();
  this.scene.add(new THREE.HemisphereLight(0xffffff,0x97a6a1,2.2));const light=new THREE.DirectionalLight(0xffffff,2.4);light.position.set(-5,10,5);this.scene.add(light);
  applyOriginalPCBFinish(this.model);
  this.scene.add(this.model);this.model.updateMatrixWorld(true);
  const refs=new Set(pcb.components.map(c=>c.ref));this.model.traverse(o=>{if(refs.has(o.name)&&!this.objects.has(o.name))this.objects.set(o.name,o)});
  this.dipModels=replaceDipSwitchModels(this.scene,this.objects);
  this.bounds=new THREE.Box3().setFromObject(this.model);this.center=this.bounds.getCenter(new THREE.Vector3());
  this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enableRotate=false;this.controls.enableDamping=false;this.controls.minZoom=.7;this.controls.maxZoom=5;this.controls.screenSpacePanning=true;this.controls.addEventListener('change',()=>this.draw());
  this.makeWidgets();new ResizeObserver(()=>this.resize()).observe(this.viewport);this.fit();
  $('.pcb-loading',this.host).remove();this.setExperiment(this.experiment);if(this.state)this.update(this.state);
 }
 resize(){if(!this.renderer)return;const {width:w,height:h}=this.viewport.getBoundingClientRect();if(!w||!h)return;this.renderer.setSize(w,h);const size=this.bounds.getSize(new THREE.Vector3()),span=Math.max(size.z*1.15,size.x/(w/h)*1.12);this.camera.left=-span*w/h/2;this.camera.right=span*w/h/2;this.camera.top=span/2;this.camera.bottom=-span/2;this.camera.updateProjectionMatrix();this.draw()}
 fit(){if(!this.camera)return;const size=this.bounds.getSize(new THREE.Vector3());this.camera.position.copy(this.center).add(new THREE.Vector3(0,Math.max(size.x,size.z)*2,0));this.camera.up.set(0,0,-1);this.controls.target.copy(this.center);this.camera.zoom=1;this.camera.lookAt(this.center);this.controls.update();this.resize()}
 rectangle(ref){const object=this.objects.get(ref);if(!object)return null;const box=new THREE.Box3().setFromObject(object),a=new THREE.Vector3(box.min.x,box.max.y,box.min.z).project(this.camera),b=new THREE.Vector3(box.max.x,box.max.y,box.max.z).project(this.camera);const w=this.viewport.clientWidth,h=this.viewport.clientHeight;return {x:(a.x+1)*w/2,y:(1-a.y)*h/2,w:(b.x-a.x)*w/2,h:(a.y-b.y)*h/2}}
 add(ref,kind,content,attrs={}){if(!this.objects.has(ref))return;const n=document.createElement(kind==='button'?'button':'div');n.className='pcb-widget pcb-'+kind;n.dataset.ref=ref;n.innerHTML=content;for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);this.overlay.append(n);this.widgets.push({ref,kind,node:n});return n}
 makeWidgets(){
  this.leds=Array.from({length:8},(_,i)=>this.add('D'+(i+5),'led',`<i></i><span>D${i+5}</span>`,{role:'img','aria-label':`Board D${i+5} LED off`}));
  this.pwmLedNode=this.add('D4','led','<i></i><span>D4</span>',{role:'img','aria-label':'Board D4 LED on RC2 (CCP1 output)'});
  this.lcd=this.add('DS1','lcd','<div class="pcb-lcd-screen" aria-label="Board LCD output"></div>');
  this.digits=[0,1].map(i=>this.add('AFF'+(i+1),'digit',`<svg viewBox="-2 -1 26 36">${segmentPaths.map(d=>`<path d="${d}"/>`).join('')}<circle cx="21" cy="31" r="1.5"/></svg>`));
  const keys=keypadMap(this.pcb,this.netlist),buttons={...buttonMap,...keys};
  for(const [ref,note]of Object.entries(unmappedButtons)){const node=this.add(ref,'adjust',`<span>${ref}</span>`,{role:'button',tabindex:0,'aria-label':`Board ${ref} is not connected to a PIC input`});if(node){node.onclick=()=>this.status(note);node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();this.status(note)}}}}
  for(const [ref,id]of Object.entries(buttons)){const c=this.netlist.components.find(c=>c.id===id),label=ref==='SW15'?'Reset':ref==='SW1'?'INT0':({18:'RC0',21:'RC1',24:'RC2',31:'RE2'})[id]||c.pins.map(p=>p.net).join(' / ');this.add(ref,'button',`<span>${ref}</span>`,{'data-button':id,'aria-label':`Board ${ref} · ${label}`})}
  for(const [ref,schematic]of Object.entries(dipMap))this.addDipBank(ref,schematic,schematic==='DSW3'?5:8);
  for(const [ref,schematic]of Object.entries(jumperMap)){const n=this.add(ref,'jumper',`<span>${ref}</span>`,{role:'button',tabindex:0,'aria-label':`Toggle board ${ref}`});this.activate(n,()=>this.send('jumper',{ref:schematic,on:!this.state?.board.inputs.jumpers[schematic]}))}
  for(const [ref,kind]of [['R6','pot'],['J8','temperature']])this.addAnalogControl(ref,kind);
  this.relays=['K1','K2'].map(ref=>this.add(ref,'relay',`<span>${ref} · NC</span>`));this.buzzer=this.add('LS1','buzzer','<span>BUZZER</span>');
  const mux=this.add('SW23','switch','<span>SW23 · RS232</span>',{role:'button',tabindex:0,'aria-label':'Toggle board serial RX source'});this.activate(mux,()=>{const value=this.state?.board.inputs.mux==='rs232'?'esp':'rs232';this.send('mux',value);this.status(`SW23 set to ${value.toUpperCase()} RX.`)});
  for(const ref of ['J7','J19','J21','J15','J9','J12','IC1','U3'])this.add(ref,'connector',`<span>${ref}</span>`);
 }
 activate(node,fn){if(!node)return;node.onclick=fn;node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn()}}}
 status(message){const output=$('#pcbLiveStatus',this.host);if(output)output.textContent=message}
 addDipBank(ref,schematic,count){
  const node=this.add(ref,'dipbank',`<span>${ref} · ${schematic}</span>`,{role:'group','aria-label':`${ref} · ${schematic} direct ${count}-position DIP switch bank`});if(!node)return;node.dataset.dip=schematic;
  for(let bit=0;bit<count;bit++){
   const toggle=document.createElement('button');toggle.type='button';toggle.className='pcb-dipbit';toggle.dataset.bit=String(bit);toggle.setAttribute('aria-label',`${ref} switch ${bit+1}`);toggle.setAttribute('aria-pressed','false');
   toggle.onclick=()=>{const on=!(this.state?.board.inputs.dips[schematic]&(1<<bit));this.send('dip',{ref:schematic,bit,on});this.status(`${ref} switch ${bit+1} ${on?'ON':'OFF'}.`)};node.append(toggle);
  }
 }
 addAnalogControl(ref,kind){
  const temp=kind==='temperature',max=temp?150:1,step=temp?1:.01;
  const node=this.add(ref,'adjust',`<span>${ref}</span>`,{role:'slider',tabindex:0,'aria-label':temp?'LM35 temperature input; drag across the sensor':'ADC potentiometer; drag across the control','aria-valuemin':'0','aria-valuemax':String(max),'aria-valuenow':String(this.state?.board.inputs[kind]??0)});if(!node)return;
  const setValue=value=>{value=temp?Math.max(0,Math.min(max,Math.round(value))):Math.max(0,Math.min(max,Math.round(value/step)*step));this.send(kind,value);node.setAttribute('aria-valuenow',String(value));node.setAttribute('aria-valuetext',temp?`${value} degrees Celsius`:`${(value*5).toFixed(2)} volts`);this.status(temp?`J8 · LM35 input ${value} °C.`:`R6 · potentiometer ${(value*5).toFixed(2)} V.`)};
  const setFromPointer=e=>{const r=node.getBoundingClientRect(),ratio=Math.max(0,Math.min(1,(e.clientX-r.left)/Math.max(1,r.width)));setValue(ratio*max)};
  node.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();node.setPointerCapture?.(e.pointerId);node.dataset.dragPointer=String(e.pointerId);setFromPointer(e)};
  node.onpointermove=e=>{if(node.dataset.dragPointer===String(e.pointerId))setFromPointer(e)};
  const finish=e=>{if(node.dataset.dragPointer===String(e.pointerId)){delete node.dataset.dragPointer;node.releasePointerCapture?.(e.pointerId)}};node.onpointerup=finish;node.onpointercancel=finish;
  node.onkeydown=e=>{if(!['ArrowLeft','ArrowDown','ArrowRight','ArrowUp','Home','End'].includes(e.key))return;e.preventDefault();const current=Number(this.state?.board.inputs[kind]??0),value=e.key==='Home'?0:e.key==='End'?max:current+(['ArrowRight','ArrowUp'].includes(e.key)?step:-step);setValue(value)};
 }
 setExperiment(name,autoExternal){this.experiment=name;if(!autoExternal)this.autoKinds=[];const setup=setups[name],kinds=[...new Set([].concat(setup?.external||[],autoExternal||[]))];this.kinds=kinds;$('#pcbTitle',this.host).textContent=setup?.title||'PIC18F4550 development board';$('.pcb-description',this.host).textContent=setup?.detail||'Choose an experiment, or upload your HEX. Click board components to interact. Scroll to zoom; right-drag to pan.';this.host.classList.toggle('has-experiment',!!setup);this.widgets.forEach(({ref,node})=>node.classList.toggle('experiment-part',!!setup?.refs.includes(ref)));this.dock.hidden=!kinds.length;this.dock.innerHTML='';this.connections=[];
  const pin=(id,label)=>`<span class="external-pin" data-terminal="${id}"><i></i>${label}</span>`;
  for(const external of kinds){
  if(external==='motor'){
   this.dock.innerHTML+=`<div class="external-device motor-device"><div class="external-pins">${['A+','A−','B+','B−'].map((p,i)=>pin('motor'+i,p)).join('')}</div><div class="external-motor"><div class="external-rotor">↑</div></div><div><strong>Bipolar stepper</strong><output id="externalMotorAngle">0°</output><small>J21 · O1–O4</small></div></div><div class="external-device supply-device"><div class="external-pins">${pin('supply','+Vs / GND')}</div><strong>Motor supply</strong><small>J15 · ideal powered driver</small></div>`;
   ['#d66c43','#d3ac43','#548ed2','#8d79bb'].forEach((color,i)=>this.connections.push({ref:'J21',terminal:'motor'+i,label:`J21.${i+1} → ${['A+','A−','B+','B−'][i]}`,color,offset:i}));this.connections.push({ref:'J15',terminal:'supply',label:'J15.2 +Vs / J15.1 GND',color:'#677985'});
  }else if(external==='scope'){
   this.dock.innerHTML+=`<div class="external-device scope-device"><div class="external-pins">${pin('probe','CH1 · RC2')}${pin('ground','GND')}</div><canvas id="pcbScope" width="360" height="70" aria-label="External scope waveform"></canvas><strong>Oscilloscope <output id="externalPwm">Waiting for PWM</output></strong></div>`;this.connections.push(...[{ref:'J7',terminal:'probe',label:'J7.5 RC2 → CH1',color:'#dfad46'},{ref:'J7',terminal:'ground',label:'J7.4 → GND',color:'#71828a',offset:1}]);
  }else if(external==='serial'){
   this.dock.innerHTML+=`<div class="external-device serial-device"><div class="external-pins">${pin('rx','RX')}${pin('tx','TX')}${pin('serialground','GND')}</div><strong>RS232 terminal</strong><pre id="pcbSerial">Send text in the serial terminal below.</pre></div>`;this.connections.push(...[{ref:'J19',terminal:'rx',label:'J19.1 TX → RX',color:'#d3ac43'},{ref:'J19',terminal:'tx',label:'J19.2 RX ← TX',color:'#548ed2',offset:1},{ref:'J19',terminal:'serialground',label:'J19.3 → GND',color:'#71828a',offset:2}]);
  }
  }
  if(this.connections.length){const legend=document.createElement('div');legend.className='pcb-wire-legend';legend.innerHTML=this.connections.map(c=>`<span><i style="background:${c.color}"></i>${esc(c.label)}</span>`).join('');this.dock.append(legend)}
  if(this.state)this.update(this.state);this.resize();
 }
 update(state){this.state=state;if(!this.renderer)return;const b=state.board;{const want=[];if(b.motor&&(b.motor.steps!==0||b.motor.pattern!==0))want.push('motor');if(b.pwm)want.push('scope');if(b.uart)want.push('serial');const missing=want.filter(k=>!this.kinds?.includes(k));if(missing.length){this.autoKinds=[...(this.autoKinds||[]),...missing];this.setExperiment(this.experiment,this.autoKinds);return}}this.host.classList.toggle('pcb-power-off',!b.inputs.power);
  if(this.pwmLedNode){const duty=b.pwm?b.pwm.duty:(b.pwmLed?1:0);this.pwmLedNode.classList.toggle('on',duty>0);this.pwmLedNode.style.setProperty('--duty',duty)}
  this.leds.forEach((n,i)=>{n?.classList.toggle('on',b.leds[i]);n?.setAttribute('aria-label',`Board D${i+5} LED ${b.leds[i]?'on':'off'}`)});
  if(this.lcd){const screen=$('.pcb-lcd-screen',this.lcd),key=JSON.stringify([b.lcd.rows,b.lcd.cgram,b.lcd.display]);if(screen.dataset.key!==key){screen.dataset.key=key;screen.innerHTML=b.lcd.rows.map(row=>`<div>${row.map(v=>v<8?`<span class="pcb-glyph">${Array.from({length:40},(_,j)=>`<i style="opacity:${b.lcd.cgram[v*8+Math.floor(j/5)]&(16>>(j%5))?1:.1}"></i>`).join('')}</span>`:`<span>${esc(String.fromCharCode(v))}</span>`).join('')}</div>`).join('');screen.setAttribute('aria-label','Board LCD output: '+b.lcd.rows.map(r=>String.fromCharCode(...r)).join(' / '))}screen.style.opacity=b.inputs.power?Math.max(.15,b.inputs.contrast):.12;}
  this.digits.forEach((n,i)=>n?.querySelectorAll('path,circle').forEach((p,j)=>p.classList.toggle('lit',!!(b.digits[i]&(1<<j)))));
  this.relays.forEach((n,i)=>{n?.classList.toggle('on',b.relays[i]);if(n)$('span',n).textContent=`K${i+1} · ${b.relays[i]?'NO':'NC'}`});this.buzzer?.classList.toggle('on',b.buzzer);
  this.widgets.forEach(({ref,kind,node})=>{if(jumperMap[ref]){const on=!!b.inputs.jumpers[jumperMap[ref]];node.classList.toggle('on',on);node.setAttribute('aria-pressed',String(on))}if(kind==='dipbank'){const bits=b.inputs.dips[dipMap[ref]]||0;node.querySelectorAll('.pcb-dipbit').forEach((toggle,bit)=>{const on=!!(bits&(1<<bit));toggle.classList.toggle('on',on);toggle.setAttribute('aria-pressed',String(on));toggle.setAttribute('aria-label',`${ref} switch ${bit+1} ${on?'on':'off'}`)})}if(ref==='SW23'){const value=b.inputs.mux||'rs232';node.classList.toggle('on',value==='esp');$('span',node).textContent=`SW23 · ${value.toUpperCase()}`;node.setAttribute('aria-label',`Toggle board serial RX source; currently ${value}`)}if(kind==='adjust'&&(ref==='R6'||ref==='J8')){$('span',node).textContent=ref==='R6'?`R6 · ${(b.inputs.pot*5).toFixed(2)} V`:`J8 · ${b.inputs.temperature} °C`;node.setAttribute('aria-valuenow',String(b.inputs[ref==='R6'?'pot':'temperature']));node.setAttribute('aria-valuetext',ref==='R6'?(b.inputs.pot*5).toFixed(2)+' volts':b.inputs.temperature+' degrees Celsius')}});
  let dipChanged=false;
  for(const [ref,key]of [['SW14','DSW1'],['SW20','DSW2'],['SW24','DSW3']]){const bank=this.dipModels?.get(ref),bits=b.inputs.dips[key]||0;if(bank&&bank.userData.bits!==bits){bank.userData.setState(bits);dipChanged=true}}
  if(dipChanged)this.draw();
  const rotor=$('.external-rotor',this.host);if(rotor){rotor.style.transform=`rotate(${b.motor.angle}deg)`;$('#externalMotorAngle',this.host).textContent=((b.motor.angle%360+360)%360).toFixed(0)+'°';}
  const serial=$('#pcbSerial',this.host);if(serial)serial.textContent=b.uart.slice(-120)||'Send text in the serial terminal below.';
  const scope=$('#pcbScope',this.host);if(scope){const ctx=scope.getContext('2d');ctx.clearRect(0,0,360,70);ctx.strokeStyle='#355a52';for(let x=0;x<360;x+=30){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,70);ctx.stroke()}ctx.strokeStyle='#98e8bb';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,55);const duty=b.pwm?.duty??(b.pwmLed?1:0);for(let i=0;i<6;i++){ctx.lineTo(i*60,55);ctx.lineTo(i*60,15);ctx.lineTo(i*60+60*duty,15);ctx.lineTo(i*60+60*duty,55);ctx.lineTo((i+1)*60,55)}ctx.stroke();$('#externalPwm',this.host).textContent=b.pwm?`${(b.pwm.frequency/1000).toFixed(2)} kHz · ${(b.pwm.duty*100).toFixed(1)}%`:b.pwmLed?'HIGH':'LOW';}
 }
 draw(){if(!this.renderer||!this.viewport.clientWidth)return;this.renderer.render(this.scene,this.camera);{const span=(this.camera.right-this.camera.left)/this.camera.zoom,px=this.bounds.getSize(new THREE.Vector3()).x/span*this.viewport.clientWidth;(this.pcbhost??=this.viewport.closest('.pcbhost'))?.classList.toggle('pcb-compact',px<900)}for(const {ref,kind,node}of this.widgets){const r=this.rectangle(ref);if(!r)continue;let {x,y,w,h}=r;if(kind==='lcd'){x+=w*.14;y+=h*.27;w*=.72;h*=.46}if(kind==='led'){const d=Math.max(w,h,9);x+=(w-d)/2;y+=(h-d)/2;w=h=d}if(['button','jumper','adjust'].includes(kind)){const nw=Math.max(w,17),nh=Math.max(h,17);x-=(nw-w)/2;y-=(nh-h)/2;w=nw;h=nh}Object.assign(node.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});if(kind==='lcd')node.style.fontSize=(w/19)+'px';if(kind==='dipbank')this.positionDipBank(ref,node,r)}this.drawWires()}
 positionDipBank(ref,node,rect){
  const switches=this.dipModels?.get(ref)?.userData.switches;if(!switches?.length)return;
  const points=switches.map((mesh,bit)=>{const p=mesh.getWorldPosition(new THREE.Vector3()).project(this.camera);return {bit,x:(p.x+1)*this.viewport.clientWidth/2,y:(1-p.y)*this.viewport.clientHeight/2}});
  for(const target of layoutDipTargets(points,rect)){const toggle=node.querySelector(`[data-bit="${target.bit}"]`);if(toggle)Object.assign(toggle.style,{left:`${target.left}px`,top:`${target.top}px`,width:`${Math.max(1,target.width)}px`,height:`${Math.max(1,target.height)}px`})}
 }
 drawWires(){if(!this.connections)return;const base=$('.pcb-workspace',this.host).getBoundingClientRect();this.wires.setAttribute('viewBox',`0 0 ${base.width} ${base.height}`);this.wires.innerHTML=this.connections.map(c=>{const a=this.rectangle(c.ref),target=$(`[data-terminal="${c.terminal}"]`,this.host);if(!a||!target)return '';const t=target.getBoundingClientRect(),x=a.x+a.w/2+(c.offset||0)*4,y=a.y+a.h/2,tx=t.x-base.x+t.width/2,ty=t.y-base.y+5,mid=this.viewport.clientHeight+12+(c.offset||0)*6;return `<path d="M${x} ${y} L${x} ${mid} Q${x} ${mid+8} ${x+8} ${mid+8} L${tx} ${mid+8} L${tx} ${ty}" stroke="${c.color}"><title>${esc(c.label)}</title></path><circle cx="${x}" cy="${y}" r="3" fill="${c.color}"/>`}).join('')}
}
