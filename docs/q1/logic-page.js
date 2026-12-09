'use strict';
(()=>{
document.body.style.visibility='hidden';
const path=location.pathname, level=path.includes('gatter.html')?1:path.includes('anwendung.html')?2:path.includes('/lockdown/')?3:path.includes('speicher.html')?4:0;
const home=new URL(path.includes('/lockdown/')?'../index.html':'index.html',location.href);
function gate(title,message){
 document.body.style.visibility='visible';document.body.replaceChildren();
 const main=document.createElement('main');main.className='wrap';
 const bar=document.createElement('header');bar.className='bar';const brand=document.createElement('a');brand.className='brand';brand.href=home.href;brand.textContent='LOGICWERKSTATT · Q1';bar.append(brand);
 const panel=document.createElement('section');panel.className='panel';const h=document.createElement('h1');h.textContent=title;const p=document.createElement('p');p.textContent=message;
 const link=document.createElement('a');link.className='button';link.href=home.href;link.textContent='Zur Kursübersicht';panel.append(h,p,link);main.append(bar,panel);document.body.append(main);
}
if(!level){document.body.style.visibility='visible';return}
const course=localStorage.getItem('logic:q1-course');
if(!course||!window.TW.cloud.hasSession()){const next=new URL(home.href);next.searchParams.set('login','1');next.searchParams.set('level',String(level));location.replace(next.href);return}
window.TW.api('logic/studentDashboard',{course}).then(d=>{
 if(!(d.levels||[]).includes(level)){const configured=(d.configuredLevels||d.levels||[]).includes(level);const message=level>1&&configured?'Schließe zuerst die drei Kernstationen in Level 0'+(level-1)+' ab (Discover, Training und Challenge). Danach wird dieses Level freigeschaltet.':configured?'Dieses Level wird nach dem Kernpfad des vorherigen Levels freigeschaltet.':'Dieses Level ist von der Lehrkraft noch nicht für den Kurs freigegeben.';gate('Level gesperrt',message);return}
 document.body.style.visibility='visible';
 const main=document.querySelector('main');if(!main)return;
 if(document.querySelector('.q1-back'))return;
 const nav=document.createElement('p');nav.className='logic-nav';const a=document.createElement('a');a.className='button quiet';a.href=home.href;a.textContent='← Kursdashboard';const tag=document.createElement('span');tag.textContent='TRAININGSMODUS · '+(level===1?'LOGIKGATTER':level===2?'SCHALTNETZE':level===3?'KV-DIAGRAMME':'SPEICHER');nav.append(a,document.createTextNode('  ·  '),tag);main.prepend(nav);
}).catch(()=>{const next=new URL(home.href);next.searchParams.set('login','1');location.replace(next.href)});
})();
