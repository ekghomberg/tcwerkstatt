(function rubric(TW){
'use strict';
const normalize=s=>String(s??'').toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/,/g,'.');
function assess(task,reason){
 const s=normalize(reason), words=s.match(/[a-z]+/g)||[], unique=new Set(words), issues=[],matched=[];
 const quality=s.trim().length>=30&&words.length>=6&&unique.size>=5&&words.filter(w=>/[aeiouy]/.test(w)&&w.length>2).length>=4&&!/(.)\1{5,}/.test(s);
 if(!quality)issues.push('Formuliere einen vollständigen, nachvollziehbaren Zusammenhang in eigenen Worten. Buchstabenfolgen und Wiederholungen genügen nicht.');
 const need=(label,tests,hint)=>{if(tests.every(r=>r.test(s)))matched.push(label);else issues.push(hint)};
 const v=task.visual,e=task.expected;
 switch(task.id){
 case 1:
 need('Eingabe',[/sensor|messwert|eingab/,/hell|dunkel|schwarz|weiss|kontrast|licht|reflex/],'Eingabe: Welche Information erfassen die Sensoren?');
 need('Verarbeitung',[/steuer|verarbeit|vergleich|auswert|signal|entscheid/],'Verarbeitung: Wie entsteht aus dem Sensorsignal eine Entscheidung?');
 need('Ausgabe',[{left:/links/,right:/rechts/,straight:/gerade|gleich|vorwarts/,stop:/halt|stopp|steh|still/}[e.c]],'Ausgabe: Beschreibe die konkrete Fahrreaktion deiner Variante.');
 break;
 case 2:
 need('Rechenweg',[/teil|\/|:|÷|divid|bruch/,/ma\b|ampere|\ba\b/],'Rechenweg: Zeige, wie du Spannung durch Widerstand teilst, und nenne die Stromeinheit.');
 need('Strommessung',[/amperemeter|strommess|stromstarke|multimeter/,/reihe|seriell|hindurch|durchfluss|durch das/],'Strommessung: Erkläre den Strompfad durch das Amperemeter.');
 need('Spannungsmessung',[/voltmeter|spannungsmess|spannung/,/parallel|potential|zwei punkt|beiden anschluss|zwischen/],'Spannungsmessung: Erkläre die Messung zwischen zwei Anschlüssen.');
 break;
 case 3:
 need('Spannungsabfall',[/abzieh|minus|differenz|−|-/],'Spannungsabfall: Erkläre die Differenz zwischen Versorgung und LED-Spannung.');
 need('Mindestwiderstand',[/widerstand|ohm|ω|\br\b/,/teil|\/|:|÷|divid/,/strom|ma\b|ampere/],'Mindestwiderstand: Beschreibe die Division durch den zulässigen Strom. Achte auf A und mA.');
 need('Schutzwirkung',[/klein|gering|niedrig|nachst/,/strom|uberlast|beschad|kaputt|zerstor|durchbrenn/],'Schutzwirkung: Warum ist ein kleinerer Widerstand für die LED ungeeignet?');
 break;
 case 4:
 need('Messwerte',[/abstand|differenz|kontrast|mittel|prozentpunkt|unterschied/,/hell|weiss|dunkel|schwarz|%/],'Messwerte: Beschreibe den Abstand zwischen den Mittelwerten für Schwarz und Weiß.');
 need('Bewertung',[/25|grenz|mindestens|schwell/,/ausreich|gering|zu klein|unzuverlass|zu wenig|sicher|reicht|gut|schlecht/],'Bewertung: Vergleiche den Messwertabstand mit der Mindestgrenze.');
 need('Einflussfaktor',[/sensorhoh|abstand|abschirm|umgebungslicht|beleucht|reflex|oberflach|winkel|schatten|verschmutz|lichtquelle|position/],'Einflussfaktor: Nenne eine Bedingung, die die optische Messung beeinflusst.');
 break;
 case 5:
 need('Messbereiche',[/dunkel|schwarz/,/hell|weiss/,/mitte|mittel|schwell/],'Messbereiche: Verbinde die beiden Messbereiche mit deiner eingestellten Schwelle.');
 need('Sicherheitsreserve',[/abstand|reserve|puffer|spielraum|toleranz|stor|schwank|messfehler|gleich weit/],'Sicherheitsreserve: Erkläre den Vorteil bei schwankenden Messwerten.');
 break;
 case 6:
 need('Steuer- und Laststrom',[/steuer|sensor|ausgang/,/motor|last/,/strom|ma\b|ampere/,/gross|klein|mehr|wenig|uberlast|zu viel|reicht|begrenz|nicht genug|direkt|stark/],'Steuer- und Laststrom: Vergleiche den Motorstrom mit der Belastbarkeit des Steuerausgangs.');
 need('Freilaufdiode',[/diode|freilauf/,/abschalt|indukt|spannungsspit|uberspann|selbstinduk|schutz|strompfad/],'Freilaufdiode: Erkläre, was beim Abschalten des Motors passiert und wovor die Diode schützt.');
 break;
 case 7:
 need('Kurvenbeispiel',[/kurv|links|rechts|lenk/,/sensor|spur|linie/],'Kurvenbeispiel: Beschreibe eine konkrete Abweichung von der Spur.');
 need('Erneute Messung',[/neu|erneut|wieder|nach|fortlauf|standig/,/mess|sensor|erfass/,/korrekt|anpass|position|abweich|spur|linie/],'Rückkopplung: Warum muss nach der Bewegung erneut gemessen werden?');
 break;
 case 8:
 need('Wirkungskette',[/sensor/,/steuer|schalt|verarbeit|signal/,/motor|rad/],'Wirkungskette: Beschreibe den Weg vom Sensor über die Verarbeitung bis zum Motor.');
 need('Sicherheit',[/versorgung|batterie|spannung|strom/,/trenn|aus|entfern|abschalt/,/polung|anschluss|leitung|sicht|kurzschluss|schaltplan/],'Sicherheit: Nenne zwei konkrete Sicherheitsmaßnahmen vor dem Einschalten.');
 need('Fehlerfall',[{wire:/motorleitung|kabel|leitung|unterbrech|kontakt/,polarity:/polung|anode|kathode|led/,sensor:/sensor|kontrast|schwarz|weiss/,short:/kurzschluss|warm|erwarm|uberhitz/}[e.a]],'Diagnose: Gehe auf deinen konkreten Fehlerfall ein.');
 need('Erfolgskontrolle',[/test|pruf|mess|kontroll/,/danach|anschliess|erneut|wieder|nach|erfolg/],'Erfolgskontrolle: Erkläre, wie du nach der Korrektur überprüfst, ob der Fehler behoben ist.');
 break;
 }
 const cautions=[];
 const clauses=s.split(/[.!?;\n]+/);
 const flag=(test,message)=>{if(clauses.some(c=>test.test(c)))cautions.push(message)};
 if(task.id===2){flag(/(?:amperemeter|strommess\w*)[^.]{0,40}parallel|parallel[^.]{0,40}(?:amperemeter|strommess\w*)/,'Prüfe, ob Strommessung in Reihe und Spannungsmessung parallel korrekt unterschieden werden.');flag(/(?:voltmeter|spannungsmess\w*)[^.]{0,40}(?:in reihe|seriell)/,'Möglicher Widerspruch bei der Spannungsmessung.')}
 if(task.id===3)flag(/(?:widerstand)[^.]{0,30}(?:uberbruck|weglass|entfern)/,'Prüfe die Schutzwirkung des Vorwiderstands.');
 if(task.id===6)flag(/motor[^.]{0,35}direkt[^.]{0,35}(?:sensor|steuerausgang)/,'Prüfe, ob der Motor direkt aus dem Steuerausgang gespeist werden soll oder ob dies ausdrücklich ausgeschlossen wird.');
 if(task.id===8)flag(/(?:eingeschalt|unter spannung)[^.]{0,30}(?:umsteck|lot|reparier)/,'Prüfe die Aussage zur spannungsfreien Fehlersuche.');
 // Numeric evidence checks are advisory: a different correct explanation may omit the result.
 const measurements=[...s.matchAll(/(-?\d+(?:\.\d+)?)\s*(ma\b|ampere\b|a\b|ohm\b|ω|v\b|%|prozentpunkt\w*)/g)].map(x=>({value:Number(x[1]),unit:x[2]}));
 const has=(value,units,convert=()=>1)=>measurements.some(x=>units.includes(x.unit)&&Math.abs(x.value*convert(x.unit)-value)<=Math.max(.00001,Math.abs(value)*.005));
 if(task.id===2&&!has(Number(e.a),['ma','a','ampere'],u=>u==='ma'?1:1000))cautions.push('Der berechnete Strom mit passender Einheit ist im Text nicht eindeutig erkannt worden. Vergleiche deinen Rechenweg mit '+Number(e.a).toLocaleString('de-DE')+' mA.');
 if(task.id===3){if(!has(Number(e.a),['v']))cautions.push('Spannungsabfall am Vorwiderstand im Rechenweg ausdrücklich angeben.');if(!has(Number(e.b),['ohm','ω']))cautions.push('Den berechneten Mindestwiderstand mit Einheit ausdrücklich angeben.');}
 if(task.id===4&&!has(Number(e.a),['%','prozentpunkt','prozentpunkte']))cautions.push('Nenne den konkreten Messwertabstand in Prozentpunkten.');
 if(task.id===5&&!has(Number(e.a),['%']))cautions.push('Nenne die konkret berechnete Schwelle und begründe den Abstand zu beiden Bereichen.');
 if(task.id===6&&(!has(v.motor,['ma','a','ampere'],u=>u==='ma'?1:1000)||!has(v.control,['ma','a','ampere'],u=>u==='ma'?1:1000)))cautions.push('Vergleiche die beiden konkreten Stromstärken aus deiner Variante, nicht nur die Begriffe Steuerstrom und Laststrom.');
 return {ok:issues.length===0,issues,matched,cautions};
}
TW.lfReason={assess};
})(window.TW);
