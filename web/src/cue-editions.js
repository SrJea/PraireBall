// Ediciones de fans: texturas procedurales que se generan una sola vez.
const SERIES = [
  ['chiikawa','Chiikawa','#f7b7d0', [['chiikawa','Chiikawa','#f4b7cf','#dceef6'],['hachiware','Hachiware','#a2d8ef','#f8f2de'],['usagi','Usagi','#ffe19a','#ecb963']]],
  ['azumanga','Azumanga Daioh','#f0b066', [['chiyo','Chiyo','#182d59','#edab66'],['osaka','Osaka','#633f35','#f3deca'],['chiyo-chichi','Chiyo-chichi','#e8bf42','#f9eabc']]],
  ['ye','Ye','#c68058', [['college','College','#3b2823','#51443b'],['808','808','#b9bec5','#c74950'],['donda','Donda','#09090b','#151518']]],
  ['balenciaga','Balenciaga','#dbe3e7', [['track','Track','#eeeeea','#14181c'],['tape','Tape','#15191c','#d8e764'],['couture','Couture','#ded6c9','#27231f']]],
  ['vetements','Vetements','#dfeb50', [['tape','Tape','#d9ec3e','#1b1c19'],['barcode','Barcode','#f1f0eb','#25262a'],['patchwork','Patchwork','#3f567c','#b72d35']]],
  ['undercover','Undercover','#de8195', [['chaos','Chaos','#641e32','#151719'],['rose','Rose','#202125','#642b42'],['night','Night','#182a3b','#284f55']]],
  ['raf-simons','Raf Simons','#82a3fa', [['archive','Archive','#c4ced0','#203b9e'],['riot','Riot','#2c352e','#766944'],['blueprint','Blueprint','#174ab4','#a3c2ed']]],
];
export const THEMED_CUES = SERIES.flatMap(([theme,family,accent,editions])=>editions.map(([edition,title,butt,grip],i)=>({
  id:`${theme}-${edition}`, name:`${family} · ${title}`, family, theme, edition, accent, butt, grip,
  description:`Edición ${title} · premio de caja`, rarity:['rare','epic','legendary'][i], unlock:`cue:crate-${theme}-${edition}`,
  shaft:theme==='chiikawa'?['#a7c7db','#fff5f2','#e1e9fa','#95afc3']:theme==='azumanga'?['#cda872','#fff0c8','#e7c68b','#ae814b']:['#444956','#c4cbd3','#8b95a5','#323845'],
  metal:accent, inlay:null,
})));
function label(c,text,x,y,size,color='#fff') { c.fillStyle=color;c.font=`800 ${size}px Arial,sans-serif`;c.textAlign='left';c.textBaseline='middle';c.fillText(text,x,y); }
function ellipse(c,x,y,rx,ry,color) { c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill(); }
function face(c,x,kind) {
  const rabbit=kind==='usagi',cat=kind==='hachiware',bear=kind==='college',chiyo=kind==='chiyo',osaka=kind==='osaka',dad=kind==='chiyo-chichi';
  c.save();c.translate(x,24);c.strokeStyle='#49382f';c.lineWidth=1;
  const fur=rabbit||dad?'#ffe18b':cat?'#a2d8ef':bear?'#ad7952':chiyo||osaka?'#ffe4c5':'#fff9ee';
  ellipse(c,-9,-9,4,rabbit?12:5,fur);ellipse(c,9,-9,4,rabbit?12:5,fur);ellipse(c,0,1,16,13,fur);
  if(cat)ellipse(c,0,5,12,8,'#fff9ee');
  if(chiyo||osaka){c.fillStyle=chiyo?'#aa5133':'#392c27';c.beginPath();c.arc(0,-2,16,Math.PI,0);c.lineTo(12,1);c.lineTo(6,-4);c.lineTo(0,0);c.lineTo(-7,-3);c.lineTo(-14,2);c.fill();if(chiyo){ellipse(c,-18,-3,6,9,'#aa5133');ellipse(c,18,-3,6,9,'#aa5133');}}
  ellipse(c,-5,2,1.3,1.7,'#342b26');ellipse(c,5,2,1.3,1.7,'#342b26');
  c.beginPath();c.moveTo(-2,7);c.quadraticCurveTo(0,10,3,7);c.stroke();
  if(!bear){ellipse(c,-10,6,3,1.5,'#eea1a0');ellipse(c,10,6,3,1.5,'#eea1a0');}c.restore();
}
function heart(c,x,y) { c.save();c.translate(x,y);c.fillStyle='#ca3c48';c.beginPath();c.moveTo(0,13);c.bezierCurveTo(-27,-3,-9,-20,0,-8);c.bezierCurveTo(9,-20,27,-3,0,13);c.fill();c.strokeStyle='#e7e8e9';c.lineWidth=2;c.beginPath();c.moveTo(2,-10);c.lineTo(-3,-1);c.lineTo(4,3);c.lineTo(0,12);c.stroke();c.restore(); }
export function drawCueEdition(c,s) {
  if(!s.theme)return;
  c.save();
  // Anillas, firma de serie y numeración; la culata es el extremo izquierdo.
  c.fillStyle=s.accent;for(const x of [22,27,193,198,500])c.fillRect(x,0,2,48);
  if(s.theme==='chiikawa'||s.theme==='azumanga') {
    for(const x of [61,121,174])face(c,x,s.edition);
    for(let x=225;x<480;x+=26){ellipse(c,x,13,2,2,s.accent);ellipse(c,x+10,35,2,2,'#fff8e6');}
    label(c,s.family.toUpperCase(),515,24,16,s.theme==='chiikawa'?'#4c667d':'#5f4636');
  } else if(s.theme==='ye') {
    if(s.edition==='college'){face(c,68,'college');label(c,'COLLEGE',100,24,15,'#f5d399');}
    if(s.edition==='808'){heart(c,70,24);label(c,'808',106,24,22,'#363940');for(let x=220;x<480;x+=16){c.fillStyle='#e4c9c4';c.fillRect(x,17+(x%3)*3,5,12);}}
    if(s.edition==='donda'){label(c,'DONDA',55,24,24,'#c7c7c9');c.strokeStyle='#3d3d42';for(let x=225;x<480;x+=13){c.beginPath();c.moveTo(x,4);c.lineTo(x,44);c.stroke();}}
    label(c,'YE / '+s.edition.toUpperCase(),520,24,16,'#30353a');
  } else if(s.theme==='balenciaga') {
    label(c,'BALENCIAGA',42,24,17,s.edition==='tape'?'#ecf28c':'#24282c');
    if(s.edition==='track'){c.strokeStyle='#98a3ae';c.lineWidth=3;for(let x=230;x<475;x+=28){c.beginPath();c.moveTo(x,4);c.lineTo(x+18,24);c.lineTo(x,44);c.stroke();}}
    if(s.edition==='tape')for(let x=215;x<480;x+=70)label(c,'BALENCIAGA',x,25,9,'#17201b');
    if(s.edition==='couture'){c.strokeStyle='#b9aa89';c.setLineDash([3,5]);for(const y of [8,40]){c.beginPath();c.moveTo(218,y);c.lineTo(478,y);c.stroke();}}
  } else if(s.theme==='vetements') {
    label(c,'VETEMENTS',38,24,18,s.edition==='patchwork'?'#fff':'#1c2024');
    if(s.edition==='tape'){c.fillStyle='#deed4f';for(let x=220;x<480;x+=32){c.beginPath();c.moveTo(x,0);c.lineTo(x+14,0);c.lineTo(x-7,48);c.lineTo(x-21,48);c.fill();}}
    if(s.edition==='barcode'){c.fillStyle='#dededb';for(let x=224;x<478;x+=7)c.fillRect(x,8,2+(x%3),30);}
    if(s.edition==='patchwork'){for(let x=220;x<480;x+=43){c.fillStyle=x%2?'#b8bca9':'#24394e';c.fillRect(x,5,34,38);label(c,'V',x+11,25,13);}}
  } else if(s.theme==='undercover') {
    label(c,'UNDERCOVER',36,24,17,'#e7d4d8');
    if(s.edition==='chaos'){for(let x=220;x<480;x+=70){label(c,'CHAOS',x,14,11,'#cc778d');label(c,'BALANCE',x,34,9,'#ddd3c4');}}
    if(s.edition==='rose'){for(let x=230;x<480;x+=42){for(let j=0;j<5;j++)ellipse(c,x+Math.cos(j*1.25)*5,24+Math.sin(j*1.25)*5,5,4,'#c75877');ellipse(c,x,24,3,3,'#f4b7c8');}}
    if(s.edition==='night'){c.fillStyle='#d5dad8';for(let x=225;x<478;x+=38){c.fillRect(x,12,2,15);c.fillRect(x-5,18,12,2);}}
  } else {
    label(c,'RAF SIMONS',36,24,18,s.edition==='archive'?'#263c65':'#edf1ee');
    if(s.edition==='archive'){label(c,'ARCHIVE',245,18,17);label(c,'COLLECTION / 01',245,36,9,'#bdd0ff');}
    if(s.edition==='riot'){for(let x=225;x<480;x+=54){c.fillStyle='#303c2f';c.fillRect(x,5,44,38);label(c,'RIOT',x+5,24,12,'#dad0b6');}}
    if(s.edition==='blueprint'){c.strokeStyle='#3058a7';c.lineWidth=.6;for(let x=215;x<480;x+=12){c.beginPath();c.moveTo(x,0);c.lineTo(x,48);c.stroke();}for(let y=0;y<48;y+=12){c.beginPath();c.moveTo(215,y);c.lineTo(480,y);c.stroke();}}
  }
  if(!['chiikawa','azumanga','ye'].includes(s.theme))label(c,s.edition.toUpperCase()+' / 03',520,24,14,'#323b4d');
  c.restore();
}
