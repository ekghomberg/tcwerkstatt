(function extras(TW){
'use strict';
const E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const fmt=(n,d=6)=>Number(n).toLocaleString('de-DE',{maximumFractionDigits:d});
const parse=s=>{s=String(s).trim().replace(',','.');return /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)?Number(s):NaN};
const btn=(label,fn)=>{const b=E('button',label,'secondary');b.type='button';b.onclick=fn;return b};
const panel=title=>{const e=E('section',undefined,'lf-enrich');e.append(E('h3',title));return e};
function calculator(){
 const box=panel('Rechner und Umrechnungshilfe');
 const modes=E('div',undefined,'lf-lab-buttons'),fields=E('div',undefined,'lf-lab-inputs'),formula=E('p','', 'lf-calc-formula'),result=E('div','', 'lf-calc-result');result.setAttribute('role','status');
 const specs={basic:['Taschenrechner','a und b eingeben',[['Erste Zahl',''],['Zweite Zahl','']]],I:['Strom I','I = U / R',[['Spannung U','V'],['Widerstand R','Ω']]],U:['Spannung U','U = R · I',[['Widerstand R','Ω'],['Strom I','A']]],R:['Widerstand R','R = U / I',[['Spannung U','V'],['Strom I','A']]]};
 let mode='basic',op='+',inputs=[],units=[],buttons=[];
 const calculate=()=>{
 let [a,b]=inputs.map(i=>parse(i.value));
 if(units[1]?.value==='mA')b/=1000;
 if(!Number.isFinite(a)||!Number.isFinite(b)){result.textContent='Gib zwei gültige Zahlen ein (Komma oder Punkt).';return;}
 if((mode==='I'||mode==='R'||mode==='basic'&&op==='÷')&&b===0){result.textContent='Division durch null ist nicht möglich.';return;}
 if(mode!=='basic'&&(a<0||b<0)){result.textContent='Verwende nichtnegative Größen im Modell.';return;}
 const x=mode==='I'||mode==='R'?a/b:mode==='U'?a*b:op==='+'?a+b:op==='−'?a-b:op==='×'?a*b:a/b;
 if(!Number.isFinite(x)){result.textContent='Ergebnis außerhalb des Zahlenbereichs.';return;}
 result.textContent=mode==='I'?fmt(a)+' V ÷ '+fmt(b)+' Ω = '+fmt(x,9)+' A = '+fmt(x*1000)+' mA':mode==='U'?fmt(a)+' Ω × '+fmt(b,9)+' A = '+fmt(x)+' V':mode==='R'?fmt(a)+' V ÷ '+fmt(b,9)+' A = '+fmt(x)+' Ω':fmt(a)+' '+op+' '+fmt(b)+' = '+fmt(x);
 };
 const select=m=>{
 mode=m;buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===m)));fields.replaceChildren();formula.textContent=specs[m][1];inputs=[];units=[];
 for(const [name,unit] of specs[m][2]){
 const l=E('label',name,'lf-app-field'),row=E('div',undefined,'lf-calc-row'),i=E('input');i.className='formfield';i.type='text';i.inputMode='decimal';i.placeholder='z. B. 2,5';i.oninput=calculate;inputs.push(i);row.append(i);
 if(unit==='A'){const u=E('select');u.className='formfield';u.setAttribute('aria-label','Stromeinheit');u.append(new Option('A','A'),new Option('mA','mA'));u.onchange=calculate;units.push(u);row.append(u);}
 else{units.push(null);if(unit)row.append(E('span',unit));}
 l.append(row);fields.append(l);
 }
 if(m==='basic'){const ops=E('div',undefined,'lf-lab-buttons');for(const sign of ['+','−','×','÷']){const b=btn(sign,()=>{op=sign;[...ops.children].forEach(c=>c.setAttribute('aria-pressed',String(c===b)));calculate()});b.setAttribute('aria-pressed',String(sign===op));ops.append(b)}fields.append(ops);}
 result.textContent='Ergebnis erscheint hier.';
 };
 for(const [m,s] of Object.entries(specs)){const b=btn(s[0],()=>select(m));b.dataset.mode=m;buttons.push(b);modes.append(b);}
 box.append(modes,formula,fields,btn('Berechnen',calculate),result);
 const convert=E('div',undefined,'lf-convert');convert.append(E('strong','Strom umrechnen: 1 A = 1.000 mA'),E('p','A → mA: × 1.000 · mA → A: ÷ 1.000','lf-small'));
 const row=E('div',undefined,'lf-lab-inputs'),a=E('input'),ma=E('input');for(const [input,label] of [[a,'Ampere (A)'],[ma,'Milliampere (mA)']]){input.type='text';input.inputMode='decimal';input.className='formfield';const l=E('label',label,'lf-app-field');l.append(input);row.append(l);}
 a.oninput=()=>{const x=parse(a.value);ma.value=Number.isFinite(x)?String(Number((x*1000).toPrecision(12))).replace('.',','):''};
 ma.oninput=()=>{const x=parse(ma.value);a.value=Number.isFinite(x)?String(Number((x/1000).toPrecision(12))).replace('.',','):''};convert.append(row);box.append(convert);select('basic');return box;
}
function readings(u,r,closed,amp,volt){const short=closed&&amp==='parallel';const i=short?null:closed&&volt!=='series'?u/r:0;return {short,i,ur:i===null?null:i*r}}
function circuit(){
 const p=panel('Experimentierlabor · Spannung, Stromstärke und Widerstand');
 p.append(E('p','Entdecke zuerst die Grundlagen: Verändere U und R und beobachte I. Mit dem I-Regler kannst du umgekehrt bei festem R die nötige Spannung einstellen. Nur zwei Größen sind unabhängig.'));
 const cards=E('div',undefined,'lf-lab-cards');
 for(const [letter,label,description] of [['U','Spannung · Volt (V)','Elektrischer Antrieb: Energie pro Ladung. Größere Spannung erzeugt bei gleichem R mehr Strom.'],['I','Stromstärke · Ampere (A)','Ladungsmenge pro Zeit. Größerer Strom bedeutet mehr Ladung pro Sekunde.'],['R','Widerstand · Ohm (Ω)','Hemmt den Stromfluss. Größerer Widerstand bedeutet bei gleicher Spannung weniger Strom.']]){
 const card=E('div',undefined,'lf-lab-card');card.append(E('b',letter),E('strong',label),E('p',description));cards.append(card);}
 p.append(cards);
 const m={u:6,r:300,closed:true,amp:'none',volt:'none'};
 const graph=E('div',undefined,'lf-diagram'),grid=E('div',undefined,'lf-lab-inputs'),stats=E('div',undefined,'lf-lab-cards'),feedback=E('p','','lf-calc-result');feedback.setAttribute('role','status');
 const sliders={};
 const slider=(key,label,min,max,step,fn)=>{const l=E('label',label,'lf-app-field'),i=E('input'),out=E('strong');i.type='range';i.min=min;i.max=max;i.step=step;i.oninput=()=>{fn(Number(i.value));draw()};l.append(i,out);grid.append(l);sliders[key]={i,out}};
 slider('u','Spannung U',0,12,.1,x=>m.u=x);
 slider('r','Widerstand R',100,1000,10,x=>m.r=x);
 slider('i','Gewünschte Stromstärke bei geschlossenem Kreis (mA)',0,40,.1,x=>m.u=Math.min(12,x/1000*m.r));
 const sw=btn('Stromkreis öffnen',()=>{m.closed=!m.closed;draw()});
 const group=(title,key)=>{const d=E('div',undefined,'lf-meter-group');d.append(E('strong',title));const row=E('div',undefined,'lf-lab-buttons');for(const [v,t] of [['none','Nicht verbunden'],['series','In Reihe'],['parallel','Parallel']]){const b=btn(t,()=>{m[key]=v;draw()});b.dataset.value=v;row.append(b);}d.append(row);return {d,row}};
 const a=group('Amperemeter A anschließen','amp'),v=group('Voltmeter V anschließen','volt');
 const exp=E('div',undefined,'lf-lab-buttons');exp.append(sw,btn('U verdoppeln (bis 12 V)',()=>{m.u=Math.min(12,2*m.u);draw()}),btn('R verdoppeln (bis 1.000 Ω)',()=>{m.r=Math.min(1000,2*m.r);draw()}),btn('Zurücksetzen',()=>{Object.assign(m,{u:6,r:300,closed:true,amp:'none',volt:'none'});draw()}));
 p.append(grid,exp,graph,stats,E('h4','Messgeräte selbst anschließen'),a.d,v.d,feedback,E('p','Versuche: Verdopple U bei festem R. Verdopple danach R bei festem U. Öffne den Schalter und miss erneut. Warum zeigt ein parallel angeschlossenes Voltmeter die Spannung zwischen den Anschlüssen?','lf-small'),E('p','Idealisiertes Gleichstrommodell: A in Reihe hat nahezu keinen Widerstand, V parallel hat einen sehr großen Widerstand. Falsche Anschlüsse nur hier virtuell ausprobieren.','lf-small'));
 function draw(){
 const rr=readings(m.u,m.r,m.closed,m.amp,m.volt);const current=rr.i,flow=current!==null&&current>0;
 sliders.u.i.value=m.u;sliders.u.out.textContent=fmt(m.u,2)+' V';
 sliders.r.i.value=m.r;sliders.r.out.textContent=fmt(m.r)+' Ω';
 sliders.i.i.max=12000/m.r;sliders.i.i.value=m.u/m.r*1000;sliders.i.out.textContent=fmt(m.u/m.r,6)+' A · '+fmt(m.u/m.r*1000,3)+' mA (Soll bei geschlossenem Kreis)';
 sw.textContent=m.closed?'Stromkreis öffnen':'Stromkreis schließen';
 for(const [g,k] of [[a,'amp'],[v,'volt']])for(const b of g.row.children)b.setAttribute('aria-pressed',String(b.dataset.value===m[k]));
 const circle=(x,y,t)=>'<circle cx="'+x+'" cy="'+y+'" r="20" fill="#fff" stroke="#245640" stroke-width="3"/><text x="'+x+'" y="'+(y+6)+'" text-anchor="middle" fill="#245640" font-weight="bold">'+t+'</text>';
 const series=m.amp==='series'?'A':m.volt==='series'?'V':'';
 graph.innerHTML='<svg viewBox="0 0 640 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Virtueller Stromkreis mit Batterie, Schalter, Widerstand und Messgeräten" style="font:16px system-ui"><g fill="none" stroke="#345b47" stroke-width="4" stroke-linecap="round"><path d="M75 110V40H220 M280 40H420V95 M420 135V240H75V150"/><path d="M53 110H97M63 150H87"/><circle cx="220" cy="40" r="4"/><circle cx="280" cy="40" r="4"/><path d="M220 40L280 '+(m.closed?'40':'12')+'"/></g><rect x="398" y="95" width="44" height="40" fill="#f3d37e" stroke="#705a2b" stroke-width="3"/><g fill="#234533"><text x="20" y="100">+</text><text x="20" y="163">−</text><text x="20" y="195">'+fmt(m.u,2)+' V</text><text x="450" y="119">'+fmt(m.r)+' Ω</text><text x="240" y="80">Schalter</text></g>'+(series?circle(150,240,series):'')+(m.amp==='series'&&m.volt==='series'?circle(300,240,'V'):'')+(m.volt==='parallel'?'<path d="M420 85H555V115M555 155H420V145" stroke="#2f71a0" stroke-width="3" fill="none"/>'+circle(555,135,'V'):'')+(m.amp==='parallel'?'<path d="M420 75H600V115M600 155V160H420" stroke="#bf493c" stroke-width="3" fill="none"/>'+circle(600,135,'A'):'')+(flow?'<path class="lf-current-flow" d="M75 105V40H420V240H75V155" stroke="#d4a523" stroke-width="'+(2+Math.min(5,current*50))+'" stroke-dasharray="4 14" stroke-linecap="round" fill="none" style="animation-duration:'+Math.max(.25,2-current*15)+'s"/>':'')+'<text x="320" y="280" text-anchor="middle" fill="#234533">'+(rr.short?'Versuch gestoppt · Kurzschlussgefahr':flow?'Konventionelle Stromrichtung: Plus → Minus':'Kein Stromfluss im Lastpfad')+'</text></svg>';
 stats.replaceChildren();for(const [label,value] of [['U · Quelle',fmt(m.u,3)+' V'],['I · Laststrom',current===null?'—':fmt(current,8)+' A / '+fmt(current*1000,4)+' mA'],['R · Widerstand',fmt(m.r)+' Ω']]){const card=E('div',undefined,'lf-lab-card');card.append(E('strong',label),E('b',value));stats.append(card)}
 const msgs=[];
 if(rr.short)msgs.push('STOPP: Amperemeter parallel zum Widerstand erzeugt im Modell einen Kurzschluss. Versorgung trennen und A in Reihe anschließen.');
 else if(m.amp==='parallel')msgs.push('Amperemeter falsch angeschlossen. Der Schalter ist offen; beim Schließen droht ein Kurzschluss.');
 else if(m.amp==='series')msgs.push('Amperemeter: '+fmt(current,8)+' A = '+fmt(current*1000,4)+' mA. Richtig: Es liegt im Strompfad.');
 else msgs.push('Amperemeter: nicht angeschlossen.');
 if(m.volt==='series')msgs.push('Voltmeter in Reihe: falscher Anschluss. Im idealisierten Modell blockiert sein sehr großer Widerstand den Laststrom.');
 else if(m.volt==='parallel')msgs.push('Voltmeter am Widerstand: '+(rr.ur===null?'keine sichere Messung':fmt(rr.ur,3)+' V')+'. Richtig: Es misst zwischen zwei Anschlüssen.');
 else msgs.push('Voltmeter: nicht angeschlossen.');
 feedback.textContent=msgs.join(' ');feedback.classList.toggle('lf-lab-warning',rr.short||m.amp==='parallel'||m.volt==='series');
 }
 draw();return p;
}
TW.lfExtras={calculator,circuit,readings,parse};
})(window.TW);
