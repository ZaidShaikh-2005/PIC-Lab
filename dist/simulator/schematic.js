const NS='http://www.w3.org/2000/svg',scale=25400;
const el=(tag,attrs={},text)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n};
const point=p=>[p[0]/scale,-p[1]/scale];
export const segmentPaths=['M3 1H15L17 3 15 5H3L1 3Z','M16 5L18 3V15L16 17 14 15V7Z','M16 19L18 17V29L16 31 14 29V21Z','M3 29H15L17 31 15 33H3L1 31Z','M2 19L4 21V29L2 31 0 29V17Z','M2 5L4 7V15L2 17 0 15V3Z','M3 15H15L17 17 15 19H3L1 17Z'];
export class Schematic {
 constructor(svg,netlist,inspect,send){this.svg=svg;this.data=netlist;this.inspect=inspect;this.send=send;this.wireNodes=[];this.widgets=new Map();this.drag=null;this.render();this.fit();this.events()}
 render(){const svg=this.svg;
   const defs=el('defs'),pattern=el('pattern',{id:'schematicGrid',width:10,height:10,patternUnits:'userSpaceOnUse'});pattern.append(el('circle',{cx:1,cy:1,r:.3,fill:'#b8c2a3'}));defs.append(pattern);svg.append(defs);
   const points=this.data.wires.flatMap(w=>w.points.map(point));const minX=Math.min(...points.map(p=>p[0]))-60,maxX=Math.max(...points.map(p=>p[0]))+80,minY=Math.min(...points.map(p=>p[1]))-90,maxY=Math.max(...points.map(p=>p[1]))+80;
   this.bounds={x:minX,y:minY,w:maxX-minX,h:maxY-minY};svg.append(el('rect',{x:minX-5000,y:minY-5000,width:maxX-minX+10000,height:maxY-minY+10000,fill:'url(#schematicGrid)'}));
   for(const w of this.data.wires){const n=el('polyline',{class:'wire',points:w.points.map(p=>point(p).join(',')).join(' ')});svg.append(n);this.wireNodes.push([n,w.net])}
   for(const t of this.data.terminals){const [x,y]=point([t.x,t.y]);if(t.kind==='TERGROUND'){svg.append(el('path',{d:`M${x-3} ${y}h6m-5 1.5h4m-3 1.5h2`,stroke:'#7a9159','stroke-width':.65,fill:'none'}));}
     else if(t.label)svg.append(el('text',{x,y:y-2,class:'smalllabel'},t.label));}
   for(const c of this.data.components)this.component(c);
 }
 component(c){const [x,y]=point([c.x,c.y]),pts=c.pins.map(p=>p.point&&point(p.point)).filter(Boolean),g=el('g',{'data-component':c.id,class:'clickable',tabindex:0,role:'button','aria-label':`${c.ref||c.symbol} ${c.value||c.symbol}`});
   g.append(el('title',{},`${c.ref||c.symbol} · ${c.value||c.symbol}\n${c.pins.map(p=>`${p.name}: ${p.net||'hidden / unconnected'}`).join('\n')}`));
   const line=(a,b,attrs={})=>g.append(el('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],class:'symbol',...attrs}));
   let widget={group:g,component:c};
   if(c.symbol==='RES'||c.symbol.startsWith('CAP')||c.symbol==='CRYSTAL'||c.symbol==='1N4007'){
     const a=pts[0]??[x-10,y],b=pts[1]??[x+10,y],cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2,vertical=Math.abs(a[1]-b[1])>Math.abs(a[0]-b[0]);line(a,b);
     if(c.symbol==='RES'){g.append(el('rect',{x:cx-(vertical?2:7),y:cy-(vertical?7:2),width:vertical?4:14,height:vertical?14:4,class:'symbol'}));}
     else if(c.symbol.startsWith('CAP')){g.append(el('rect',{x:cx-4,y:cy-4,width:8,height:8,fill:'#fafbf3'}));const d=vertical?[[cx-5,cy-1],[cx+5,cy-1],[cx-5,cy+1],[cx+5,cy+1]]:[[cx-1,cy-5],[cx-1,cy+5],[cx+1,cy-5],[cx+1,cy+5]];line(d[0],d[1]);line(d[2],d[3]);}
     else g.append(el('rect',{x:cx-5,y:cy-3,width:10,height:6,class:'symbol'}));
     g.append(el('text',{x:cx+6,y:cy-4,class:'componentlabel'},c.ref));g.append(el('text',{x:cx+6,y:cy+1,class:'smalllabel'},c.value||c.symbol));
   }else if(c.symbol==='LED-GREEN'){
     const cx=pts.length?(pts[0][0]+(pts[1]?.[0]??pts[0][0]))/2:x,cy=pts.length?(pts[0][1]+(pts[1]?.[1]??pts[0][1]))/2:y;
     if(pts.length>1)line(pts[0],pts[1]);widget.light=el('circle',{cx,cy,r:4,class:'symbol'});g.append(widget.light,el('text',{x:cx+6,y:cy,class:'componentlabel'},c.ref));
   }else if(c.symbol==='BUTTON'||c.symbol==='JUMPER'||c.symbol==='JUMPER2'||c.symbol==='SW-SPDT'){
     const a=pts[0]??[x-9,y],b=pts[1]??[x+9,y],cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;line(a,b,{'stroke-dasharray':'1 1'});
     g.append(el('rect',{x:cx-5,y:cy-4,width:10,height:8,class:'symbol',rx:1}));g.append(el('text',{x:cx+7,y:cy-1,class:'componentlabel'},c.ref||`SW${c.id}`));
     if(c.symbol==='BUTTON'){g.dataset.button=String(c.id);g.classList.add('momentary');}
     if(c.symbol.startsWith('JUMPER'))g.dataset.jumper=c.ref;
     if(c.symbol==='SW-SPDT')g.dataset.mux='true';
   }else if(c.symbol.startsWith('DIPSW')){
     const n=c.pins.length/2;for(let i=0;i<n;i++){const a=c.pins[i].point?point(c.pins[i].point):[x,y+i*10],b=c.pins[i+n].point?point(c.pins[i+n].point):[x+25,y+i*10],cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;
       const sw=el('g',{'data-dip':c.ref,'data-bit':i,class:'clickable',tabindex:0,role:'button','aria-label':`${c.ref} switch ${i+1}`});
       sw.append(el('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],class:'symbol'}),el('rect',{x:cx-3,y:cy-3,width:6,height:6,class:'symbol'}),el('text',{x:cx+4,y:cy-3,class:'smalllabel'},i+1));g.append(sw);}
     g.append(el('text',{x:x-8,y:y-10,class:'componentlabel'},c.ref));
   }else if(c.symbol==='LM016L'){
     const bx=x-5,by=y-95;g.append(el('rect',{x:bx,y:by,width:155,height:49,class:'symbol',rx:2}),el('rect',{x:bx+5,y:by+7,width:144,height:34,fill:'#a7b963',stroke:'#557843','stroke-width':1}));
     widget.rows=[0,1].map(i=>el('text',{x:bx+12,y:by+20+i*14,class:'lcdtext'},'                '));g.append(...widget.rows,el('text',{x:bx,y:by-4,class:'componentlabel'},'LCD1 · LM016L'));
     for(const p of pts)line(p,[p[0],by+49]);
   }else if(c.symbol==='7SEG-COM-CAT-GRN'){
     const bx=x+2,by=y-34;g.append(el('rect',{x:bx,y:by,width:23,height:38,fill:'#28442e',stroke:'#5c793c','stroke-width':1,rx:1}));widget.segs=segmentPaths.map(d=>el('path',{d,transform:`translate(${bx+3},${by+2}) scale(.85)`,fill:'#39533b'}));g.append(...widget.segs,el('text',{x:bx,y:by-4,class:'componentlabel'},c.ref));
   }else if(c.symbol==='MOTOR-BISTEPPER'){
     g.append(el('circle',{cx:x,cy:y,r:19,class:'symbol'}));widget.rotor=el('path',{d:`M${x} ${y-15}l4 17 -4 7 -4 -7Z`,fill:'#ab7244'});widget.center=[x,y];g.append(widget.rotor,el('text',{x:x-17,y:y+27,class:'componentlabel'},'Stepper motor'));
   }else if(c.symbol==='RELAY'||c.symbol==='LAMP'||c.symbol==='BUZZER'){
     widget.light=el('rect',{x:x-4,y:y-12,width:27,height:24,class:'symbol',rx:2});g.append(widget.light,el('text',{x:x,y:y,class:'componentlabel'},c.ref),el('text',{x:x-4,y:y-15,class:'smalllabel'},c.symbol));
   }else if(c.symbol==='POT-HG'||c.symbol==='LM35'){
     g.append(el('rect',{x:x-7,y:y-10,width:25,height:22,class:'symbol',rx:2}),el('text',{x:x-7,y:y-15,class:'componentlabel'},c.ref),el('text',{x:x-3,y:y+3,class:'smalllabel'},c.symbol==='LM35'?'°C':'POT'));
   }else if(c.symbol.startsWith('BC547')){g.append(el('circle',{cx:x,cy:y,r:6,class:'symbol'}),el('text',{x:x+8,y:y-3,class:'componentlabel'},c.ref));}
   else{
     const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),bx=pts.length>2?Math.min(...xs)+4:x-7,by=pts.length>2?Math.min(...ys)-5:y-5;
     const w=pts.length>2?Math.max(25,Math.max(...xs)-Math.min(...xs)-8):36,h=pts.length>2?Math.max(20,Math.max(...ys)-Math.min(...ys)+10):23;
     g.append(el('rect',{x:bx,y:by,width:w,height:h,class:'symbol',rx:1}),el('text',{x:bx+2,y:by-6,class:'componentlabel'},`${c.ref||c.symbol} · ${c.value||c.symbol}`));
     for(const p of c.pins.filter(p=>p.point)){const a=point(p.point),left=a[0]<bx+w/2;line(a,[left?bx:bx+w,a[1]]);g.append(el('text',{x:left?bx+2:bx+w-2,y:a[1]-1,class:'smalllabel','text-anchor':left?'start':'end'},p.name.split('/')[0]));}
   }
   this.widgets.set(c.id,widget);this.svg.append(g);
 }
 fit(){const box=this.svg.getBoundingClientRect(),aspect=box.width>0&&box.height>0?box.width/box.height:1.3,b=this.bounds,w=Math.max(b.w,b.h*aspect),h=w/aspect;this.view={x:b.x-(w-b.w)/2,y:b.y-(h-b.h)/2,w,h};this.apply()}
 apply(){const v=this.view;this.svg.setAttribute('viewBox',`${v.x} ${v.y} ${v.w} ${v.h}`)}
 events(){const svg=this.svg;
   svg.addEventListener('wheel',e=>{e.preventDefault();const r=svg.getBoundingClientRect(),px=(e.clientX-r.left)/r.width,py=(e.clientY-r.top)/r.height,v=this.view,factor=Math.exp(Math.max(-.3,Math.min(.3,e.deltaY*.0015))),w=Math.max(100,Math.min(this.bounds.w*4,v.w*factor)),h=w/(r.width/r.height);
     this.view={x:v.x+px*(v.w-w),y:v.y+py*(v.h-h),w,h};this.apply()},{passive:false});
   svg.addEventListener('pointerdown',e=>{if(e.target.closest('[data-button],[data-dip],[data-jumper],[data-mux]'))return;this.drag={x:e.clientX,y:e.clientY,v:{...this.view},moved:false};svg.setPointerCapture(e.pointerId);svg.classList.add('dragging')});
   svg.addEventListener('pointermove',e=>{if(!this.drag)return;const r=svg.getBoundingClientRect(),d=this.drag,dx=e.clientX-d.x,dy=e.clientY-d.y;d.moved||=Math.hypot(dx,dy)>4;this.view={...d.v,x:d.v.x-dx/r.width*d.v.w,y:d.v.y-dy/r.height*d.v.h};this.apply()});
   svg.addEventListener('pointerup',e=>{const moved=this.drag?.moved;this.drag=null;svg.classList.remove('dragging');if(!moved){const g=e.target.closest('[data-component]');if(g)this.inspect(Number(g.dataset.component));}});
   svg.addEventListener('click',e=>{const dip=e.target.closest('[data-dip]'),jump=e.target.closest('[data-jumper]');if(dip){const ref=dip.dataset.dip,bit=Number(dip.dataset.bit);this.send('dip',{ref,bit,on:!(this.current?.inputs.dips[ref]&(1<<bit))});}
     else if(jump){const ref=jump.dataset.jumper;if(ref==='JP6'){this.send('power',true)}else this.send('jumper',{ref,on:!this.current?.inputs.jumpers[ref]});}
     else if(e.target.closest('[data-mux]'))this.send('mux',this.current?.inputs.mux==='rs232'?'esp':'rs232');});
   svg.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));const g=e.target.closest('[data-component]');if(g)this.inspect(Number(g.dataset.component));}});
 }
 update(state){this.current=state;if(this.svg.closest('[hidden]'))return;
   for(const [n,net] of this.wireNodes)n.classList.toggle('high',!!state.nets[net]);
   for(const [id,w] of this.widgets){const c=w.component;w.group.classList.toggle('pressed',state.inputs.pressed.includes(id));
     if(c.symbol==='LED-GREEN'){const i=Number(c.ref.slice(1))-5,lit=i>=0&&i<8?state.leds[i]:c.ref==='D3'?state.inputs.power:c.ref==='D4'?state.pwmLed:false;w.light.classList.toggle('ledlit',lit)}
     if(w.rows)for(let i=0;i<2;i++)w.rows[i].textContent=String.fromCharCode(...state.lcd.rows[i].map(v=>v<8?9632:v));
     if(w.segs){const v=state.digits[c.ref==='AFF1'?0:1];w.segs.forEach((s,i)=>s.setAttribute('fill',v&(1<<i)?'#9cdd63':'#39533b'))}
     if(w.rotor)w.rotor.setAttribute('transform',`rotate(${state.motor.angle} ${w.center[0]} ${w.center[1]})`);
     if(c.symbol.startsWith('DIPSW'))for(const g of w.group.querySelectorAll('[data-bit]'))g.classList.toggle('pressed',!!(state.inputs.dips[c.ref]&(1<<Number(g.dataset.bit))));
     if(c.symbol.startsWith('JUMPER'))w.group.classList.toggle('pressed',!!state.inputs.jumpers[c.ref]);
     if(c.symbol==='RELAY')w.light.classList.toggle('ledlit',state.relays[c.ref==='RL1'?0:1]);
     if(c.symbol==='BUZZER')w.light.classList.toggle('ledlit',state.buzzer);
   }
 }
 focus(id){const c=this.data.components.find(c=>c.id===id);if(!c)return;const [x,y]=point([c.x,c.y]),r=this.svg.getBoundingClientRect();this.view={x:x-150,y:y-110,w:300,h:300/(r.width/r.height)};this.apply()}
}
