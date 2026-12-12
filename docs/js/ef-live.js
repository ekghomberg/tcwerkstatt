(function mountLive(TW){
'use strict';
const E=(t,s,c)=>{const n=document.createElement(t);if(s!==undefined)n.textContent=s;if(c)n.className=c;return n},B=(t,fn)=>{const n=E('button',t);n.type='button';n.onclick=fn;return n};
const names=['Kurzschluss-Titan','Overload','Phantom-Sensor','Chaos-Bot'];
async function open({kind,mission=1,boss=1,course=null}){
 const teacher=!!course,d=E('dialog',undefined,'ea-dialog'),head=E('div',undefined,'ea-top'),area=E('div','Verbindung wird aufgebaut …'),status=E('p');
 head.append(E('h2',kind==='boss'?'Gemeinsamer Bosskampf':'Live-Duell'),B('Schließen',()=>d.close()));d.append(head,area,status);document.body.append(d);d.showModal();
 let game=null,timer=null,busy=false,closed=false,signature='',pending=false;const request=(action,payload)=>TW.api('arena/live',{action,course,payload});
 d.addEventListener('close',()=>{closed=true;clearTimeout(timer);d.remove()},{once:true});
 function schedule(){clearTimeout(timer);if(!closed&&!game?.done&&game?.id)timer=setTimeout(()=>poll(),1500)}
 async function poll(){if(closed||busy||pending)return;busy=true;try{game=await request('status',{id:game.id});status.textContent='';render()}catch(e){status.textContent=e.message}finally{busy=false;schedule()}}
 async function answer(i){if(pending||closed||!game)return;pending=true;const round=game.round;clearTimeout(timer);for(let n=0;busy&&n<250&&!closed;n++)await new Promise(r=>setTimeout(r,40));if(closed||busy||round!==game.round){pending=false;schedule();return}busy=true;area.querySelectorAll('button[data-answer]').forEach(x=>x.disabled=true);try{game=await request('answer',{id:game.id,round,answer:i});render()}catch(e){status.textContent=e.message;signature='';}finally{busy=pending=false;schedule()}}
 function render(){
 if(closed)return;
 const g=game;if(!g?.id){area.replaceChildren(E('p','Noch kein aktiver Kurs-Boss. Bitte warte auf den Start durch die Lehrkraft.'),B('Erneut suchen',start));return}
 const key=[g.round,g.answered,g.done,g.cancelled,g.score,g.others,g.members].join('|');
 if(key!==signature){signature=key;area.replaceChildren();
 const title=kind==='boss'?names[g.boss-1]:'Mission '+g.mission+' · 1 gegen 1';
 const h=E('h3',title),hud=E('div',undefined,'ea-live-hud'),a=E('div',kind==='boss'?'🛡️':'🤖','ea-live-actor'),b=E('div',kind==='boss'?'👾':'🤖','ea-live-actor');
 hud.append(a,E('strong',kind==='boss'?'Team: '+g.members+' · Treffer: '+(g.score+g.others):'Du: '+g.score+' · Gegner: '+g.others),b);
 area.append(h,hud);if(kind==='boss'){const max=Math.max(1,g.members*4),hp=E('progress');hp.max=max;hp.value=Math.max(0,max-g.score-g.others);area.append(E('p','Boss-Leben: '+hp.value+'/'+max),hp);if(g.score+g.others>0)b.classList.add('ea-hit');}
 if(g.cancelled){area.append(E('h3','Spiel beendet.'));return}
 if(g.done){area.append(E('h3',kind==='boss'?(g.members&&g.score+g.others>=g.members*4?'Boss gemeinsam besiegt!':'Boss noch nicht besiegt.'):g.score===g.others?'Unentschieden':g.score>g.others?'Du hast gewonnen!':'Gegner gewinnt'),E('p','Die Antworten wurden serverseitig gewertet. Keine Auswirkung auf die Fachnote.'));return}
 const clock=E('strong');clock.dataset.clock='1';area.append(clock);
 if(g.round<0){area.append(E('p',g.seconds===null?'Warte auf einen Mitschüler in derselben Mission.':'Gemeinsamer Start in Kürze.'));if(teacher||g.seconds===null)area.append(B('Spiel abbrechen',async()=>{try{game=await request('cancel',{id:g.id});render()}catch(e){status.textContent=e.message}}));}
 else if(teacher){area.append(E('p','Runde '+(g.round+1)+'/6 · Live-Kursansicht'),B('Bosskampf stoppen',async()=>{try{game=await request('cancel',{id:g.id});render()}catch(e){status.textContent=e.message}}))}
 else if(g.answered){area.append(E('p','Antwort gespeichert. Warte auf die nächste gemeinsame Runde.'))}
 else if(g.question){const board=E('section',undefined,'ea-board');board.append(E('h3',(g.round+1)+'/6 · '+g.question.prompt));g.question.choices.forEach((v,i)=>{const x=B(v,()=>answer(i));x.className='ea-choice';x.dataset.answer=String(i);board.append(x)});area.append(board);}
 }
 const clock=area.querySelector('[data-clock]');if(clock)clock.textContent=g.seconds===null?'Warteschlange':g.seconds+' s';
 }
 async function start(){if(busy||closed)return;busy=true;try{game=await request(teacher?'startBoss':'join',{kind,mission,boss});status.textContent='';signature='';render()}catch(e){status.textContent=e.message}finally{busy=false;schedule()}}
 await start();
}
TW.efLive={open};
})(window.TW);
