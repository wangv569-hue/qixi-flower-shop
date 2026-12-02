'use strict';
const AVATAR_DEFAULT={version:1,configured:false,skin:'#dcb18c',hairLength:'short',hairColor:'#49352b',clothing:'uniform',clothingColor:'#3e5948',shirtColor:'#e5dcc6',face:'gentle'};
let avatarPrefs={...AVATAR_DEFAULT},avatarCache=null,avatarCacheKey='';
function getAvatarPreferences(){return {...avatarPrefs}}
function avatarStorageKey(){return activeGameKey+':avatar'}
function validAvatar(x){let a={...AVATAR_DEFAULT};if(!x||typeof x!=='object')return a;for(let [k,values] of Object.entries({hairLength:['short','medium','long'],clothing:['uniform','apron','jacket','knit'],face:['gentle','bright','calm']}))if(values.includes(x[k]))a[k]=x[k];for(let k of ['skin','hairColor','clothingColor','shirtColor'])if(/^#[0-9a-f]{6}$/i.test(x[k]||''))a[k]=x[k];a.configured=!!x.configured;return a}
try{avatarPrefs=validAvatar(JSON.parse(localStorage.getItem(avatarStorageKey())))}catch{}
function syncAvatarProfile(){let stored=null;try{stored=JSON.parse(localStorage.getItem(avatarStorageKey()))}catch{}if(stored)avatarPrefs=validAvatar(stored);else try{localStorage.setItem(avatarStorageKey(),JSON.stringify(avatarPrefs))}catch{}avatarCacheKey=''}
function shouldConfigureAvatar(){return !avatarPrefs.configured}
function shade(hex,f){let raw=hex.slice(1),v=[0,2,4].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(raw.slice(i,i+2),16)*f))));return '#'+v.map(n=>n.toString(16).padStart(2,'0')).join('')}
function paintAvatar(a){let c=document.createElement('canvas');c.width=96;c.height=128;let p=c.getContext('2d');p.imageSmoothingEnabled=false;let rect=(x,y,w,h,color)=>{p.fillStyle=color;p.fillRect(x,y,w,h)},poly=(pts,color)=>{p.fillStyle=color;p.beginPath();p.moveTo(...pts[0]);pts.slice(1).forEach(v=>p.lineTo(...v));p.closePath();p.fill()};let hair=a.hairColor,hd=shade(hair,.60),hl=shade(hair,1.34),skin=a.skin,sd=shade(skin,.79),sl=shade(skin,1.12),ss=shade(skin,.61),shirt=a.shirtColor,cloth=a.clothingColor,edge='#2e332d';
// Back hair silhouette.
if(a.hairLength==='long'){poly([[27,11],[34,6],[62,8],[70,20],[73,80],[65,91],[27,86],[22,71],[24,26]],hd);rect(25,28,8,48,hair);rect(65,26,5,52,hair);rect(27,43,3,32,hl)}
else if(a.hairLength==='medium'){poly([[27,13],[35,7],[64,9],[71,21],[73,55],[65,66],[28,63],[23,53],[24,29]],hd);rect(25,29,8,25,hair);rect(65,32,5,23,hair)}
else poly([[26,17],[33,9],[45,6],[64,10],[70,22],[68,46],[61,51],[30,45],[24,33]],hd);
// Shirt and shoulders; face remains adult and deliberately low resolution.
let shoulder=13;
poly([[38,59],[57,59],[65,64],[96-shoulder,70],[91,108],[86,127],[10,127],[5,108],[shoulder,70],[31,64]],edge);
poly([[37,61],[59,61],[66,66],[94-shoulder,71],[88,104],[82,128],[14,128],[8,103],[shoulder+2,71],[30,67]],shirt);
poly([[15,74],[24,69],[21,99],[16,105],[7,102]],shade(shirt,.83));poly([[72,69],[82,75],[89,103],[79,108],[74,97]],shade(shirt,.69));rect(11,96,12,4,shade(shirt,1.10));rect(76,97,11,4,shade(shirt,.93));
// Neck, collar and shoulder seam.
rect(40,48,16,18,sd);rect(41,49,9,13,skin);poly([[37,58],[48,68],[32,65],[28,70],[31,59]],shade(shirt,1.10));poly([[57,58],[48,68],[61,72],[66,64],[62,60]],shade(shirt,.91));rect(48,69,2,19,shade(shirt,.65));
// Ears and stepped jaw.
rect(27,29,5,13,sd);rect(65,28,5,13,ss);rect(28,31,3,8,skin);let jaw=[[32,21],[62,20],[66,36],[62,48],[54,57],[43,56],[34,49],[30,37]];
poly(jaw,skin);poly([[60,23],[65,31],[64,44],[58,53],[52,56],[57,46],[59,31]],sd);rect(34,27,5,9,sl);rect(32,36,4,6,sl);rect(35,45,4,3,sl);rect(59,39,3,6,shade(skin,.92));
// Pixel facial features: no smooth painted eyes, nose or lips.
let eyeY=a.face==='calm'?35:34;rect(35,eyeY-4,9,2,hd);rect(53,eyeY-4,9,2,hd);
if(a.face==='bright'){rect(35,eyeY,8,4,'#e8ddc5');rect(54,eyeY,7,4,'#d4c8b0');rect(38,eyeY,3,4,'#32382e');rect(56,eyeY,3,4,'#32382e');rect(38,eyeY,1,1,'#fff3d0');rect(56,eyeY,1,1,'#fff3d0')}
else{rect(35,eyeY,8,2,hd);rect(54,eyeY,7,2,hd);rect(37,eyeY+1,5,2,'#d5c9b2');rect(55,eyeY+1,4,2,'#c4b69c');rect(39,eyeY,2,3,'#30382d');rect(56,eyeY,2,3,'#30382d')}
rect(48,36,2,7,sd);rect(47,42,5,2,ss);rect(46,42,2,1,sl);rect(42,48,13,1,ss);rect(44,49,9,2,shade(skin,.67));rect(46,51,5,1,sl);if(a.face==='gentle'){rect(41,47,2,1,sd);rect(55,47,2,1,sd)}
// Forehead hair and asymmetrical bangs, coherent with the back silhouette.
poly([[27,23],[26,16],[32,10],[42,7],[45,3],[49,7],[61,7],[68,15],[68,30],[62,32],[61,20],[54,15],[45,23],[36,26],[32,34],[28,31]],hair);
poly([[29,20],[35,13],[43,11],[47,8],[54,10],[44,14],[39,20],[32,24]],hl);rect(33,16,3,4,shade(hair,1.55));rect(42,11,4,2,shade(hair,1.55));poly([[52,10],[60,11],[65,17],[65,27],[62,26],[60,18]],hd);
if(a.hairLength==='short'){rect(26,24,4,15,hair);rect(65,23,3,17,hd)}else{poly([[27,22],[32,22],[30,47],[34,58],[27,54],[25,39]],hair);poly([[63,23],[69,24],[69,a.hairLength==='long'?81:60],[64,62],[65,44]],hair)}
// Outfit layer: structured apron, tailored jacket, or knitted shirt.
if(a.clothing==='apron'||a.clothing==='uniform'){poly([[32,65],[36,64],[38,76],[59,76],[61,64],[65,66],[64,128],[28,128]],shade(cloth,.65));poly([[35,73],[60,73],[65,128],[27,128]],cloth);rect(32,64,4,16,'#98764f');rect(60,64,4,17,'#98764f');rect(32,73,3,3,'#ccb474');rect(60,73,3,3,'#ccb474');rect(32,85,28,19,shade(cloth,.84));rect(34,86,24,1,shade(cloth,1.29));rect(53,80,2,14,'#c9ac6a');rect(55,79,1,8,'#e3d1a2');rect(37,76,13,5,'#e7dfc4');rect(39,78,8,1,'#5b6650');rect(37,81,13,1,shade(cloth,.62));rect(30,111,31,2,shade(cloth,1.18));
// A small brass open-book pin identifies the shop role without a gender label.
rect(29,78,6,4,'#b9a06b');rect(30,79,2,2,'#e1d4a4');rect(33,79,1,2,'#e1d4a4');
}
else if(a.clothing==='jacket'){poly([[30,64],[39,69],[43,93],[40,128],[18,128],[22,79]],cloth);poly([[60,65],[68,69],[76,85],[80,128],[52,128],[50,93]],shade(cloth,.82));poly([[32,65],[39,70],[37,82],[44,87],[42,95],[31,80]],shade(cloth,1.24));poly([[59,66],[53,77],[57,84],[51,93],[65,78]],shade(cloth,.65));for(let y of [93,106,119])rect(49,y,2,2,'#cdb37e');}
else{poly([[30,66],[38,70],[58,70],[65,66],[73,89],[79,128],[18,128],[23,88]],cloth);rect(36,69,23,3,shade(cloth,.7));for(let y=80;y<124;y+=6){rect(28,y,39,1,shade(cloth,1.13));rect(32,y+2,31,1,shade(cloth,.93));}}
// Forearms and small geometric hands on the lower edge of the portrait.
poly([[10,100],[19,102],[24,112],[41,119],[40,125],[23,122],[14,116]],skin);poly([[78,101],[87,102],[83,115],[66,123],[53,125],[52,120],[73,111]],sd);rect(38,119,10,5,skin);rect(49,120,9,4,skin);rect(40,124,6,1,sd);rect(51,124,5,1,ss);
return c}
function drawCustomAvatar(target,x,y,w,h){let key=JSON.stringify(avatarPrefs);if(!avatarCache||key!==avatarCacheKey){avatarCache=paintAvatar(avatarPrefs);avatarCacheKey=key}target.imageSmoothingEnabled=false;target.drawImage(avatarCache,x,y,w,h)}
function avatarEditor(afterSave=null){let draft={...avatarPrefs};open('我的吧台形象','按自己的感觉来。不影响故事，也不改变你的阅读记录。',[],'个人形象 · 随时可以修改');let area=document.querySelector('#actions'),layout=document.createElement('div');layout.className='avatar-layout';let preview=document.createElement('canvas');preview.width=192;preview.height=256;preview.className='avatar-preview';preview.setAttribute('aria-label','自定义人物实时预览');let form=document.createElement('div');form.className='avatar-form';layout.append(preview);layout.append(form);area.append(layout);
let redraw=()=>{let p=preview.getContext('2d');p.imageSmoothingEnabled=false;p.fillStyle='#263d32';p.fillRect(0,0,192,256);p.drawImage(paintAvatar(draft),0,0,192,256)};
function select(label,key,options){let wrap=document.createElement('label');wrap.textContent=label;let input=document.createElement('select');input.className='reader-input';input.setAttribute('aria-label',label);for(let [value,text] of options){let option=document.createElement('option');option.value=value;option.textContent=text;input.append(option)}input.value=draft[key];input.onchange=()=>{draft[key]=input.value;redraw()};wrap.append(input);form.append(wrap)}
function color(label,key,presets){let wrap=document.createElement('label');wrap.textContent=label;let row=document.createElement('div');row.className='avatar-colors';for(let value of presets){let b=document.createElement('button');b.type='button';b.className='avatar-swatch';b.style.background=value;b.setAttribute('aria-label',label+' '+value);b.onclick=()=>{draft[key]=value;input.value=value;redraw()};row.append(b)}let input=document.createElement('input');input.type='color';input.value=draft[key];input.setAttribute('aria-label','自选'+label);input.oninput=()=>{draft[key]=input.value;redraw()};row.append(input);wrap.append(row);form.append(wrap)}
color('肤色','skin',['#f0cfad','#dcb18c','#c28b65','#9f6848','#724938']);select('头发长短','hairLength',[['short','短发'],['medium','中长发'],['long','长发']]);color('头发颜色','hairColor',['#292a28','#49352b','#8c5133','#bc975d','#bcb5a7','#526d79']);select('衣着','clothing',[['uniform','店员制服'],['apron','帆布围裙'],['jacket','外套'],['knit','针织衫']]);color('衣着颜色','clothingColor',['#466653','#465d7a','#7d4551','#b58b44','#c5b99e']);color('内搭颜色','shirtColor',['#dbcfb4','#afbdaf','#8da7b4','#b99386','#5c6268']);select('五官风格','face',[['gentle','柔和'],['bright','明亮'],['calm','沉静']]);
addAction(area,afterSave?'保存形象，继续连接':'保存形象',()=>{let next=validAvatar({...draft,configured:true});try{localStorage.setItem(avatarStorageKey(),JSON.stringify(next));avatarPrefs=next;avatarCacheKey='';if(afterSave)afterSave();else close();draw()}catch{open('形象还没有存下','浏览器暂时无法保存，你原来的形象没有改变。',[{text:'再试一次',fn:()=>avatarEditor(afterSave)}])}});addAction(area,'取消',()=>{if(afterSave)close();else close()});redraw()}
