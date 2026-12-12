(function experiments(TW){
'use strict';
const E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const fmt=(x,d=3)=>Number(x).toLocaleString('de-DE',{maximumFractionDigits:d});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lab=(title,desc)=>{
 const root=E('section',undefined,'lf-enrich lf-interactive'),g=E('div',undefined,'lf-diagram lf-live-diagram'),controls=E('div',undefined,'lf-lab-inputs'),feedback=E('div',undefined,'lf-calc-result');
 feedback.setAttribute('role','status');root.append(E('div','AUSPROBIEREN & VERSTEHEN','lf-level-label'),E('h3',title),E('p',desc),g,controls,feedback);
 return {root,g,controls,feedback,draw(body,label){g.innerHTML='<svg viewBox="0 0 640 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+label+'" style="font:16px system-ui">'+body+'</svg>'}};
};
const txt=(x,y,t,fill='#244835',size=16)=>`<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" text-anchor="middle">${t}</text>`;
const box=(x,y,w,h,t,fill='#e3efe2')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="#50785e" stroke-width="2"/>${txt(x+w/2,y+h/2+5,t)}`;
const arrow=(x,y,X,Y,color='#437e55')=>`<path d="M${x} ${y}L${X} ${Y}" stroke="${color}" stroke-width="4" fill="none" marker-end="url(#lf-live-arrow)"/>`;
const defs='<defs><marker id="lf-live-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#437e55"/></marker></defs>';
const wires=(d,active=false)=>`<path d="${d}" fill="none" stroke="#345b47" stroke-width="3"/>${active?`<path d="${d}" fill="none" stroke="#d4aa25" stroke-width="3" stroke-dasharray="4 12" class="lf-current-flow" style="animation-duration:1s"/>`:''}`;
const button=(label,fn)=>{const b=E('button',label,'secondary');b.type='button';b.onclick=fn;return b};
function choices(p,title,items,initial,change){
 const wrap=E('div',undefined,'lf-live-control'),row=E('div',undefined,'lf-lab-buttons');wrap.append(E('strong',title),row);p.controls.append(wrap);
 let value=initial;const bs=[];
 function set(x,notify=true){value=x;bs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===x)));if(notify)change(x);}
 for(const [v,label] of items){const b=button(label,()=>set(v));b.dataset.value=v;bs.push(b);row.append(b);}set(initial,false);return {set,get:()=>value};
}
function slider(p,title,min,max,step,start,unit,change){
 const l=E('label',title,'lf-app-field'),i=E('input'),o=E('strong');i.type='range';i.min=min;i.max=max;i.step=step;i.value=start;
 const set=(v,notify=true)=>{i.value=v;o.textContent=fmt(Number(i.value))+' '+unit;if(notify)change(Number(i.value));};i.oninput=()=>set(i.value);l.append(i,o);p.controls.append(l);set(start,false);return {set};
}
function reset(p,fn){p.controls.append(button('Experiment zurücksetzen',fn))}
const robot=(x,y,angle,left,right)=>`<g transform="translate(${x} ${y}) rotate(${angle})"><rect x="-47" y="-62" width="94" height="124" rx="18" fill="#a4d393" stroke="#305b41" stroke-width="3"/><rect x="-56" y="-12" width="16" height="50" rx="5" fill="#24332d"/><rect x="40" y="-12" width="16" height="50" rx="5" fill="#24332d"/><circle cx="-24" cy="-49" r="11" fill="${left?'#24332d':'#fff'}" stroke="#d1a42b" stroke-width="4"/><circle cx="24" cy="-49" r="11" fill="${right?'#24332d':'#fff'}" stroke="#d1a42b" stroke-width="4"/><path d="M0 -21L-9 -5H9Z" fill="#275f42"/><rect x="-25" y="3" width="50" height="29" rx="5" fill="#eaf4e5"/></g>`;
function steering(left,right){return left&&right?'stop':left?'left':right?'right':'straight'}
const moveName={stop:'Anhalten',left:'Nach links',right:'Nach rechts',straight:'Geradeaus'};
function blackbox(){
 const p=lab('Blackbox zum Anfassen','Verändere die beiden Sensorzustände. Beobachte, wie der Roboter aus der Eingabe eine Ausgabe macht.');
 let l=false,r=false,visible=false;
 const a=choices(p,'Linker Sensor',[['light','Hell'],['dark','Dunkel']],'light',x=>{l=x==='dark';draw()});
 const b=choices(p,'Rechter Sensor',[['light','Hell'],['dark','Dunkel']],'light',x=>{r=x==='dark';draw()});
 const c=choices(p,'Blackbox',[['hidden','Verarbeitung verborgen'],['shown','Verarbeitung ansehen']],'hidden',x=>{visible=x==='shown';draw()});
 reset(p,()=>{l=r=visible=false;a.set('light',false);b.set('light',false);c.set('hidden',false);draw()});
 function draw(){
 const action=steering(l,r),ang=action==='left'?-24:action==='right'?24:0;
 p.draw(defs+box(12,28,186,45,'Links: '+(l?'dunkel':'hell'))+box(12,100,186,45,'Rechts: '+(r?'dunkel':'hell'))+arrow(198,50,235,88)+arrow(198,123,235,103)+box(235,65,188,68,visible?'Signale vergleichen':'? Blackbox',visible?'#e4f0e2':'#f3d37e')+arrow(423,100,466,100)+`<rect x="467" y="15" width="160" height="222" rx="12" fill="#f3f5ef"/><path d="M547 20V235" stroke="#29352f" stroke-width="22"/>`+robot(547,120,ang,l,r)+txt(547,250,moveName[action]),'Eingaben, Blackbox und Fahrreaktion');
 p.feedback.textContent='Eingabe: '+(l?'links dunkel':'links hell')+', '+(r?'rechts dunkel':'rechts hell')+'. Ausgabe: '+moveName[action]+'. '+(visible?'Die Steuerung nutzt die vorgegebene Entscheidungstabelle.':'Was muss die Blackbox aus den Messwerten ableiten?');
 }draw();return p.root;
}
function ledLab(){
 const p=lab('LED-Labor · Helligkeit und Vorwiderstand','Verändere die Versorgungsspannung, den Widerstand und die Polung. Das Modell nimmt eine rote LED mit 2 V Durchlassspannung und maximal 20 mA an.');
 let u=6,r=330,forward=true,closed=true;
 const U=slider(p,'Versorgungsspannung U',0,12,.1,u,'V',x=>{u=x;draw()});
 const R=slider(p,'Vorwiderstand R',100,1000,10,r,'Ω',x=>{r=x;draw()});
 const pol=choices(p,'LED-Polung',[['f','Durchlassrichtung'],['r','Sperrrichtung']],'f',x=>{forward=x==='f';draw()});
 const sw=choices(p,'Schalter',[['on','Geschlossen'],['off','Offen']],'on',x=>{closed=x==='on';draw()});
 reset(p,()=>{u=6;r=330;forward=closed=true;U.set(u,false);R.set(r,false);pol.set('f',false);sw.set('on',false);draw()});
 function draw(){
 const i=closed&&forward?Math.max(0,u-2)/r:0,over=i>.02000001,brightness=clamp(i/.02,0,1),lit=i>0&&!over;
 const glow=lit?`<circle cx="480" cy="117" r="${30+35*brightness}" fill="#f5c130" opacity="${.2+brightness*.5}"><animate attributeName="opacity" values="${.2+brightness*.5};${.16+brightness*.4};${.2+brightness*.5}" dur="1.5s" repeatCount="indefinite"/></circle>`:'';
 const led=`<g transform="translate(480 120) rotate(${forward?0:180})"><path d="M-20 -17V-42Q-20 -63 0 -63Q20 -63 20 -42V-17Z" fill="${over?'#a94131':lit?'#efb51c':'#d7ded6'}" stroke="#614d33" stroke-width="3"/><path d="M-25 -17H25V-9H-25Z" fill="#d2a949" stroke="#614d33"/><path d="M-9 -9V25M9 -9V20" stroke="#596b61" stroke-width="4"/></g>`;
 p.draw(wires('M80 105V36H220M280 36H370V70M370 100V205H80V145',lit)+`<path d="M60 105H100M68 145H92" stroke="#345b47" stroke-width="4"/><path d="M220 36L280 ${closed?36:8}" stroke="#345b47" stroke-width="4"/><rect x="348" y="70" width="44" height="30" fill="#efcf83" stroke="#745c26" stroke-width="2"/><rect x="348" y="125" width="44" height="42" fill="#fff"/><path d="${forward?'M351 125H389L370 153Z M351 155H389':'M351 165H389L370 137Z M351 135H389'}" fill="${lit?'#f3bd3b':'#dce4da'}" stroke="#345b47" stroke-width="3"/>`+glow+led+txt(80,177,fmt(u)+' V')+txt(405,91,fmt(r)+' Ω')+txt(480,192,over?'Überlastung':lit?'LED leuchtet':'LED aus')+txt(260,240,'I = '+fmt(i*1000)+' mA · '+fmt(i,6)+' A'),'Reihenschaltung mit Widerstand und LED');
 p.feedback.classList.toggle('lf-lab-warning',over||!forward);
 p.feedback.textContent=over?'Überlastung im Modell: '+fmt(i*1000)+' mA sind mehr als 20 mA. Erhöhe R oder senke U.':!forward?'LED in Sperrrichtung: Im Modell fließt kein Betriebsstrom. In der Realität kann zu hohe Sperrspannung schaden.':!closed?'Der Stromkreis ist offen; es fließt kein Strom.':u<=2?'Die Versorgung erreicht die angenommene Durchlassspannung noch nicht ausreichend.':'Die LED leuchtet. I = (U − 2 V) / R = '+fmt(i*1000)+' mA. Ein größerer Widerstand verringert den Strom.';
 }draw();return p.root;
}
function sensorLab(thresholdMode){
 const p=lab(thresholdMode?'Kalibrierlabor · Schaltschwelle':'Lichtlabor · LED als Sensor','Probiere Schwarz und Weiß aus. Verändere den Abstand und das Umgebungslicht. '+(thresholdMode?'Stelle den Schaltpunkt so ein, dass beide Flächen unterschieden werden.':'Beobachte das reflektierte Licht und den daraus abgeleiteten Messwert.'));
 let white=true,dist=2,ambient=10,threshold=50,sender=true;
 const surface=choices(p,'Untergrund',[['white','Weiß'],['black','Schwarz']],'white',x=>{white=x==='white';draw()});
 const height=slider(p,'Sensorabstand',1,10,1,dist,'mm',x=>{dist=x;draw()});
 const amb=slider(p,'Umgebungslicht',0,50,1,ambient,'%',x=>{ambient=x;draw()});
 const power=choices(p,'Sende-LED',[['on','Ein'],['off','Aus']],'on',x=>{sender=x==='on';draw()});
 const th=thresholdMode?slider(p,'Schaltschwelle (Potentiometer)',0,100,1,threshold,'%',x=>{threshold=x;draw()}):null;
 reset(p,()=>{white=true;dist=2;ambient=10;threshold=50;sender=true;surface.set('white',false);height.set(dist,false);amb.set(ambient,false);power.set('on',false);th?.set(threshold,false);draw()});
 function draw(){
 const reflect=sender?(white?85:15)*Math.max(.15,1-(dist-1)*.09):0;
 const value=clamp(Math.round(reflect+ambient*.7),0,100),dark=value<threshold,y=82-dist*4;
 const led=(x,color)=>`<g transform="translate(${x} ${y})"><path d="M-18 20V-6Q-18 -24 0 -24Q18 -24 18 -6V20Z" fill="${color}" stroke="#526a5d" stroke-width="2"/><path d="M-23 20H23V27H-23Z" fill="${color}" stroke="#526a5d"/><path d="M-8 27V45M8 27V37" stroke="#74877e" stroke-width="3"/></g>`;
 const rays=sender?`<path d="M160 ${y+17}L320 181" stroke="#e0af2f" stroke-width="5" stroke-dasharray="7 8" class="lf-current-flow" style="animation-duration:1s" fill="none"/><path d="M320 181L480 ${y+17}" stroke="#d9a728" opacity="${white?.9:.35}" stroke-width="${white?7:2}" stroke-dasharray="7 8" class="lf-current-flow" style="animation-duration:1s" fill="none"/>`:'';
 p.draw(`<rect x="38" y="182" width="564" height="30" rx="4" fill="${white?'#fff':'#26332c'}" stroke="#899c90"/>`+rays+led(160,sender?'#f2cd54':'#c8d3c9')+led(480,'#c7e4d7')+txt(160,20,'Sende-LED')+txt(480,20,'Lichtempfänger')+txt(320,168,white?'mehr Reflexion':'weniger Reflexion')+txt(320,234,(white?'Weißer':'Schwarzer')+' Untergrund · '+dist+' mm Abstand')+`<rect x="250" y="80" width="140" height="15" rx="6" fill="#dce8df"/><rect x="250" y="80" width="${value*1.4}" height="15" rx="6" fill="#4a9360"/>`+txt(320,70,'Messwert: '+value+' %')+(thresholdMode?`<path d="M${250+threshold*1.4} 75V103" stroke="#9e7023" stroke-width="3"/>`+txt(320,118,dark?'Dunkel erkannt':'Hell erkannt'):'') ,'LED-Sender, Lichtempfänger und reflektiertes Licht');
 p.feedback.textContent='Messwert: '+value+' %. '+(thresholdMode?'Schwelle: '+threshold+' %. Ergebnis: '+(dark?'Dunkel':'Hell')+'. '+((white===!dark)?'Diese Fläche ist richtig erkannt.':'Diese Fläche wird falsch erkannt. Teste eine andere Schwelle.'):'Vergleiche beide Untergründe bei gleicher Höhe. Fremdlicht und Abstand können die Messung verändern.')+' Didaktisches Modell: Die Werte sind keine realen Messdaten; als Empfänger kann eine geeignete LED, Fotodiode oder ein Fototransistor dienen.';
 }draw();return p.root;
}
function transistorModel(high,ub,rb,um,rm){
 const ib=high?Math.max(0,ub-.7)/rb:0;
 const limit=Math.max(0,(um-.2)/rm),ic=Math.min(50*ib,limit),vce=um-ic*rm;
 return {ib,ic,limit,vce,p:vce*ic,mode:ic<=0?'off':50*ib>=limit?'sat':'active'};
}
function transistorLab(){
 const p=lab('Transistor-Labor · Basis, Kollektor und Emitter','NPN-Transistor im vereinfachten Modell: Ein kleiner Basisstrom steuert den größeren Kollektorstrom. Die Motorenergie stammt aus der Motorversorgung. Probiere die Regler aus.');
 let high=false,diode=true,spike=false,ub=5,rb=2200,um=6,rm=60;
 const signal=choices(p,'Steuersignal',[['low','LOW · 0 V'],['high','HIGH']],'low',x=>{const before=transistorModel(high,ub,rb,um,rm);high=x==='high';spike=before.ic>0&&!high;draw()});
 const U=slider(p,'HIGH-Steuerspannung',0,5,.1,ub,'V',x=>{ub=x;spike=false;draw()});
 const R=slider(p,'Basiswiderstand',1000,10000,100,rb,'Ω',x=>{rb=x;spike=false;draw()});
 const M=slider(p,'Motorversorgung',3,9,.5,um,'V',x=>{um=x;spike=false;draw()});
 const L=slider(p,'Motor-Ersatzwiderstand',40,120,5,rm,'Ω',x=>{rm=x;spike=false;draw()});
 const protect=choices(p,'Freilaufdiode',[['yes','Vorhanden'],['no','Nicht vorhanden']],'yes',x=>{diode=x==='yes';spike=false;draw()});
 const stats=E('div',undefined,'lf-lab-cards');p.root.insertBefore(stats,p.feedback);
 const guide=E('div',undefined,'lf-work-guide');guide.append(E('strong','Dein Experiment – probiere nacheinander:'));
 const list=E('ol');for(const line of ['Schalte HIGH und LOW. Vergleiche Basisstrom und Motorstrom.','Schalte HIGH und vergrößere den Basiswiderstand. Beobachte die Auswirkung auf den Motorstrom.','Schalte HIGH und danach LOW, einmal mit und einmal ohne Freilaufdiode. Vergleiche die Abschaltvorgänge.'])list.append(E('li',line));guide.append(list);p.root.insertBefore(guide,p.g);
 reset(p,()=>{high=false;diode=true;spike=false;ub=5;rb=2200;um=6;rm=60;signal.set('low',false);protect.set('yes',false);U.set(ub,false);R.set(rb,false);M.set(um,false);L.set(rm,false);draw()});
 function draw(){
 const a=transistorModel(high,ub,rb,um,rm),on=a.ic>0,baseOn=a.ib>0,speed=clamp(a.ic/Math.max(a.limit,.0001),0,1);
 const motor=`<g transform="translate(440 65)"><circle r="28" fill="#e1eee1" stroke="#396c4a" stroke-width="3"/><g>${on?`<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="${2.5-2*speed}s" repeatCount="indefinite"/>`:''}<path d="M-16 0H16M0 -16V16" stroke="#39764e" stroke-width="6" stroke-linecap="round"/></g><circle r="5" fill="#e5b841"/></g>`;
 const flow=(d,color)=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="4" stroke-dasharray="4 10" class="lf-current-flow" style="animation-duration:1s"/>`;
 const wire='<g fill="none" stroke="#345b47" stroke-width="3"><path d="M50 145H115M190 145H320M50 145V176M50 198V220H440M440 20V37M440 93V110L360 130M360 160L440 185V220M320 125V165"/><path d="M428 220H452M432 228H448M437 235H443"/><circle cx="440" cy="20" r="4" fill="#345b47"/><path d="M37 176H63M43 198H57" stroke="#345b47" stroke-width="3"/></g>';
 const transistor='<circle cx="343" cy="145" r="39" fill="none" stroke="#345b47" stroke-width="2"/><path d="M320 137L360 130M320 153L360 160" fill="none" stroke="#345b47" stroke-width="3"/><path d="M350 151L360 160L347 161Z" fill="#345b47"/>';
 const fly=diode?'<path d="M440 20H545V48M545 80V110H440" fill="none" stroke="#345b47" stroke-width="2"/><path d="M532 48H558M532 78L545 50L558 78Z" fill="#ead49a" stroke="#345b47" stroke-width="2"/>'+txt(545,137,'Freilaufdiode'):'';
 p.draw(wire+transistor+motor+fly+'<rect x="115" y="130" width="75" height="30" fill="#f3d37e" stroke="#705a2b" stroke-width="2"/>'+txt(152,118,'Rᵦ = '+rb+' Ω')+txt(77,131,high?fmt(ub)+' V':'0 V')+txt(440,16,'+ '+fmt(um)+' V')+txt(288,133,'B')+txt(382,118,'C')+txt(382,179,'E')+txt(343,200,'NPN')+txt(440,252,'Gemeinsame Masse')+(baseOn?flow('M50 145H115M190 145H320M320 153L360 160L440 185V220','#3185b6'):'')+(on?flow('M440 20V37M440 93V110L360 130M360 160L440 185V220','#d2a229'):'')+(spike&&diode?flow('M440 93V110H545V80M545 48V20H440V37','#5c9859'):'')+(spike&&!diode?'<path d="M488 151l20 -28 -6 21 24 -7 -28 30 4 -21z" fill="#b84334"/>'+txt(537,186,'Spannungsspitze!','#a6422e'):'')+txt(110,206,'Blau: Basisstrom','#26749e',14)+txt(145,246,'Gelb: Laststrom','#957219',14),'NPN-Modell mit Basiswiderstand, Motor und Freilaufdiode');
 stats.replaceChildren();for(const [label,value] of [['Basisstrom Iᵦ',fmt(a.ib*1000,3)+' mA · '+fmt(a.ib,6)+' A'],['Kollektorstrom I꜀',fmt(a.ic*1000,3)+' mA · '+fmt(a.ic,6)+' A'],['Spannung U꜀ₑ',fmt(a.vce,2)+' V']]){const card=E('div',undefined,'lf-lab-card');card.append(E('strong',label),E('b',value));stats.append(card)}
 p.feedback.classList.toggle('lf-lab-warning',spike&&!diode||a.mode==='active');
 p.feedback.textContent=(a.mode==='off'?'Sperrbereich: Ohne ausreichenden Basisstrom fließt kein Motorstrom.':a.mode==='sat'?'Sättigung: Der Transistor ist als Schalter weitgehend durchgeschaltet.':'Aktiver Bereich: Der Basisstrom reicht im Modell nicht zum vollständigen Durchschalten. Am Transistor fällt Spannung ab.')+(spike?(diode?' Beim Abschalten kann der Induktionsstrom über die Freilaufdiode abklingen.':' Ohne Freilaufdiode droht eine Induktionsspannungsspitze.'):'')+' Modell: U_BE = 0,7 V, Stromverstärkung 50, U_CE,sat = 0,2 V. Die Motoranimation zeigt nur die relative Stromstärke, keine berechnete Drehzahl. Keine Verdrahtungsanleitung für den realen Bausatz.';
 }draw();return p.root;
}
function driveLab(){
 const p=lab('Fahrlabor · Sensoren steuern die Räder','Starte die Animation und ändere die Position der Spur. Beobachte, wie das Fahrzeug nach jeder Messung erneut korrigiert. Das Modell nutzt zwei Sensoren und die vereinfachten Regeln dieser Mission.');
 let running=false,pos=0,target=0,timer=null,last='straight',left=false,right=false,stopped=false;
 const start=button('Fahrt starten',()=>{running=!running;start.textContent=running?'Pause':'Fahrt starten';if(running){tick();}else{clearTimeout(timer);}});
 p.controls.append(start);
 const track=choices(p,'Spurverlauf',[['left','Kurve links'],['straight','Gerade'],['right','Kurve rechts'],['cross','Beide Sensoren dunkel']],'straight',x=>{target=x==='left'?-65:x==='right'?65:0;stopped=x==='cross';draw();});
 function measure(){const d=target-pos;left=stopped||d<-8;right=stopped||d>8;last=steering(left,right)}
 function tick(){if(!running||!p.root.isConnected){running=false;return;}measure();if(last==='left')pos-=Math.min(7,Math.abs(target-pos));if(last==='right')pos+=Math.min(7,Math.abs(target-pos));draw();timer=setTimeout(tick,180);}
 reset(p,()=>{running=false;clearTimeout(timer);start.textContent='Fahrt starten';pos=target=0;stopped=false;track.set('straight',false);draw()});
 function draw(){measure();const angle=last==='left'?-22:last==='right'?22:0;
 p.draw(`<rect x="75" y="10" width="490" height="240" rx="12" fill="#eef2e9"/><path d="M320 252Q320 160 ${320+target} 78L${320+target} 10" stroke="#26352e" stroke-width="26" fill="none"/>`+(stopped?'<rect x="160" y="54" width="320" height="38" fill="#26352e"/>':'')+`<g style="transform:translateX(${pos}px);transition:transform .17s linear">`+robot(320,132,angle,left,right)+'</g>'+txt(116,34,'L: '+(left?'dunkel':'hell'))+txt(524,34,'R: '+(right?'dunkel':'hell'))+txt(320,244,moveName[last]),'Animierter Linienfolger auf veränderlicher Spur');
 p.feedback.textContent='Sensor links: '+(left?'dunkel':'hell')+' · rechts: '+(right?'dunkel':'hell')+' → '+moveName[last]+'. '+(running?'Die Steuerung misst und korrigiert fortlaufend.':'Starte die Fahrt und ändere die Spur.');}
 draw();return p.root;
}
function safetyLab(){
 const p=lab('Werkstatt-Simulator · Fehler sicher finden','Wähle einen Fehlerfall. Führe nacheinander sichere Prüfschritte aus. Die Simulation zeigt dir, wann der kontrollierte Test möglich ist.');
 let fault='wire',on=true,checked=false,fixed=false,verified=false;
 const names={wire:'Motorleitung lose',pol:'LED falsch gepolt',sensor:'Sensorabstand ungünstig',short:'Kurzschlussverdacht'};
 const cases=choices(p,'Fehlerfall',Object.entries(names),'wire',x=>{fault=x;on=true;checked=fixed=verified=false;draw('Neuer Fehlerfall. Was ist der sichere erste Schritt?')});
 const controls=E('div',undefined,'lf-lab-buttons');p.controls.append(controls);
 for(const [name,fn] of [
 ['Versorgung trennen',()=>{on=false;verified=false;draw('Versorgung getrennt. Prüfe jetzt den konkreten Fehler.')}],
 ['Sichtprüfung durchführen',()=>{if(on)return draw('Zuerst die Versorgung trennen.');checked=true;draw('Fehler gefunden: '+names[fault]+'. Führe die passende Korrektur aus.')}],
 ['Fehler korrigieren',()=>{if(on||!checked)return draw('Erst spannungsfrei schalten und prüfen.');fixed=true;draw('Korrektur im Modell durchgeführt. Kontrolliere vor dem Einschalten.')}],
 ['Kontrolliert testen',()=>{if(!fixed||!checked||on)return draw('Vor dem Test müssen Versorgung getrennt, Fehler geprüft und korrigiert sein.');on=true;verified=true;draw('Test erfolgreich. Die Funktion ist wiederhergestellt.')}]])controls.append(button(name,fn));
 reset(p,()=>{fault='wire';on=true;checked=fixed=verified=false;cases.set('wire',false);draw('Beginne mit dem sicheren ersten Schritt.')});
 function draw(msg){p.draw(defs+box(20,35,180,60,on?'Versorgung EIN':'Versorgung AUS',on?'#f6d88c':'#dcefe1')+arrow(200,65,232,65)+box(232,35,190,60,checked?'Fehler gefunden':'Fehler suchen')+arrow(422,65,452,65)+box(452,35,166,60,fixed?'Korrigiert':'Nicht korrigiert',fixed?'#dcefe1':'#f6d88c')+box(85,145,470,70,verified?'✓ Funktion geprüft':names[fault],verified?'#dcefe1':'#f4e3d2')+txt(320,244,verified?'Kontrollierter Test abgeschlossen':'Sicherheitskette beachten'),'Virtuelle Werkstattdiagnose');
 p.feedback.textContent=msg;}
 draw('Beginne mit dem sicheren ersten Schritt.');return p.root;
}
const modules={1:blackbox,2:()=>TW.lfExtras.circuit(),3:ledLab,4:()=>sensorLab(false),5:()=>sensorLab(true),6:transistorLab,7:driveLab,8:safetyLab};
TW.lfExperiments={render:id=>modules[id](),steering};
})(window.TW);
