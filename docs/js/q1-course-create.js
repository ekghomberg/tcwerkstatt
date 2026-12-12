'use strict';
document.getElementById('createCourse').addEventListener('submit',async function(e){
 if(document.getElementById('courseModule').value!=='logic')return;
 e.preventDefault();e.stopImmediatePropagation();
 const title=document.getElementById('courseTitle').value.trim();
 const code=prompt('Kurscode für die LogicWerkstatt (z. B. LOGIK-Q1):','');
 if(!code||!code.trim())return;
 const button=this.querySelector('button');button.disabled=true;
 try{await window.TW.api('logic/createCourse',{title,code:code.trim().toUpperCase()});location.href='../q1/lehrer/index.html';}
 catch(err){alert('Q1-Kurs konnte nicht erstellt werden: '+(err.message||'Unbekannter Fehler'));}
 finally{button.disabled=false;}
},true);
