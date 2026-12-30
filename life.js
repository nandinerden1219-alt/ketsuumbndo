// Garage, petrol, street sounds and the angry driver. Uses the globals of game.js; city.js draws all of it.

/* ---------- cars you can own ---------- */
const CARS=[
 {ty:0,n:'Хуучин хэтчбек',price:0,col:'#e2231a',vmax:33,acc:13,tank:40,use:1},
 {ty:9,n:'Хайбрид седан',price:1.5e6,col:'#f4f5f5',vmax:35,acc:14.5,tank:45,use:.6},
 {ty:6,n:'Жийп',price:2.5e6,col:'#5e6b4a',vmax:34,acc:15,tank:70,use:1.4},
 {ty:5,n:'Пикап',price:3.5e6,col:'#2b5ea8',vmax:37,acc:15.5,tank:80,use:1.3},
 {ty:1,n:'Тансаг том жийп',price:5e6,col:'#1d2126',vmax:40,acc:18,tank:90,use:1.5},
 {ty:8,n:'Спорт машин',price:9e6,col:'#ffb400',vmax:46,acc:23,tank:60,use:1.7}]
const GAR={own:[0],cur:0,see:0}
function applyCar(i){const c=CARS[i],[,w,len]=TYPES[c.ty];Object.assign(P,c,{w,len,cs:[-len/2+w/2,0,len/2-w/2]})}
function loadCar(){let g;try{g=JSON.parse(localStorage.getItem('ub-car'))}catch{}
  GAR.own=[...new Set([0,...(Array.isArray(g?.own)?g.own:[]).filter(i=>CARS[i])])];GAR.cur=GAR.own.includes(g?.cur)?g.cur:0;applyCar(GAR.cur);P.fuel=g?.fuel>=0?min(+g.fuel,P.tank):P.tank/2}
const saveCar=()=>{try{localStorage.setItem('ub-car',JSON.stringify({own:GAR.own,cur:GAR.cur,fuel:+P.fuel.toFixed(2)}))}catch{}}
// shortcut: one petrol level is shared by all your cars, keep it per car if that starts to feel wrong
function buyCar(i){const c=CARS[i];if(!GAR.own.includes(i)){if(S.bal<c.price)return false;S.bal-=c.price;save();GAR.own.push(i);P.fuel=max(P.fuel,c.tank/2);ding()}
  GAR.cur=i;applyCar(i);P.fuel=min(P.fuel,P.tank);saveCar();return true}
function garage(i){GAR.see=i=(i+CARS.length)%CARS.length;applyCar(i);const c=CARS[i],own=GAR.own.includes(i),b=$('gb')
  $('gt').textContent=c.n;$('gm').textContent=`Үлдэгдэл ${money(S.bal)}`
  $('gs').innerHTML=[['Хурд',c.vmax/46,Math.round(kmh(c.vmax))+' км/ц'],['Хурдатгал',c.acc/23,(c.vmax/2/c.acc*1.4).toFixed(1)+' с'],['Бензиний сав',c.tank/90,c.tank+' л'],['Нэг саваар',c.tank/c.use/75,(c.tank/c.use/.0056/SC/1000).toFixed(0)+' км']].map(([k,v,t])=>`<span>${k}</span><i style="--p:${v*100}%"></i><b>${t}</b>`).join('')
  b.disabled=own?i==GAR.cur:S.bal<c.price;b.textContent=own?i==GAR.cur?'Унаж байгаа машин':'Энийг унах':S.bal<c.price?`${money(c.price)} · ${money(c.price-S.bal)} дутуу`:`Авах · ${money(c.price)}`}
function openGarage(){S.state='garage';S.near=null;S.wanted=0;S.cops=[];S.foe=null;S.t=5;Object.assign(P,{x:5,y:-62,h:.5,vf:0,vl:0,st:0,lay:0,y3:0});$('menu').hidden=true;$('garage').hidden=false;garage(GAR.cur)}
$('gar').onclick=()=>{audio();openGarage()};$('gp').onclick=()=>garage(GAR.see-1);$('gn2').onclick=()=>garage(GAR.see+1)
$('gb').onclick=()=>{if(buyCar(GAR.see))garage(GAR.see)};$('gx').onclick=()=>{applyCar(GAR.cur);$('garage').hidden=true;$('menu').hidden=false;S.state='menu'}
addEventListener('keydown',e=>{if(S.state!='garage'){if(e.code=='KeyF'&&S.state=='play')findFuel();return}if(e.code=='ArrowLeft')garage(GAR.see-1);else if(e.code=='ArrowRight')garage(GAR.see+1);else if(e.code=='Escape')$('gx').onclick()})

/* ---------- petrol: real station locations from OpenStreetMap ---------- */
const LITRE=2600
const STN=[['Петровис',47.90586,106.91138,'#d4202c'],['МТ',47.90977,106.90716,'#1553b5'],['Шунхлай',47.90864,106.90389,'#0f8a4b'],['Петровис',47.9088,106.91274,'#d4202c'],['Сод Монгол',47.90808,106.90737,'#e07b00'],['Колонк',47.90434,106.90943,'#5a3fa0']].map(([n,la,lo,col])=>{
  const r=nearRoad((lo-LON0)*KX,(LAT0-la)*KY,0,0,0,2)||nearRoad((lo-LON0)*KX,(LAT0-la)*KY),e=r.e,s0=sign(r.lat)||1
  // slide along the kerb until the forecourt touches no other road
  for(let k=0;k<30;k++){const s=clamp(r.s+(k>>2)*8*(k&2?-1:1),9,max(9,e.len-9)),sd=k&1?-s0:s0,q=at(e,1,s),ux=-q[3]*sd,uy=q[2]*sd,x=q[0]+ux*(e.hw+8),y=q[1]+uy*(e.hw+8);let free=true
    for(const a of[-7,0,7])for(const b of[-4.5,0,4.5]){const m=nearRoad(x+q[2]*a+ux*b,y+q[3]*a+uy*b);if(m&&m.dist<m.e.hw+.8)free=false}
    if(free||k==29){for(const b of B)if(hypot(b.x-x,b.y-y)<90&&(b.p.some(p=>hypot(p[0]-x,p[1]-y)<12)||inPoly(b.p,x,y)))b.gone=1
      return{n:n=='Колонк'?n:n+' колонк',col,e,s,x,y,h:atan2(q[3],q[2]),sd,rx:q[0]+ux*(e.hw-1.5),ry:q[1]+uy*(e.hw-1.5),node:s<e.len/2?e.a:e.b}}}})
const nearFuel=()=>STN.reduce((a,b)=>hypot(a.x-P.x,a.y-P.y)<hypot(b.x-P.x,b.y-P.y)?a:b)
function findFuel(){if(S.fs){S.fs=null;msg('Даалгаврын зам руу буцлаа')}else{const st=nearFuel();st.f??=field(st);S.fs=st;msg(`Ойрын колонк: ${st.n.replace(' колонк','')}`)}S.keep=null}
function fuelTick(dt){const v=abs(P.vf)
  if(P.fuel>0){S.tow=null;P.fuel=max(0,P.fuel-P.use*(v*.0056+.01)*dt);if(P.fuel<P.tank*.15&&!S.low){S.low=1;msg('Бензин дуусах нь. Колонк руу яв!','bad')}if(!P.fuel)msg('Бензин дууслаа! Найз чинь канистртай ирж явна.','bad')}
  else if((S.tow=(S.tow??15)-dt)<=0){const c=min(60000,max(0,S.bal));S.bal-=c;P.fuel=8;S.tow=null;save();saveCar();msg(`8 литр бензин ирлээ: −${money(c)}`,'good')}
  const st=STN.find(s=>hypot(P.x-s.rx,P.y-s.ry)<15);if(!st){S.q=null;return}
  if(!S.q&&v<1&&P.fuel<P.tank-1)S.q={st,n:floor(random()*(1+4*jam(st.e))),t:4,got:0,paid:0}
  const q=S.q;if(!q||q.done||v>=1)return
  if(q.n>0){if((q.t-=dt)<0){q.t=4;q.n--}return}
  const a=min(8*dt,P.tank-P.fuel,max(0,S.bal)/LITRE);P.fuel+=a;q.got+=a;q.paid+=a*LITRE;S.bal-=a*LITRE
  if(a<8*dt-1e-6){q.done=1;S.low=0;S.fs=null;S.bal=Math.round(S.bal);save();saveCar();ding();msg(`${Math.round(q.got)} литр бензин: −${money(q.paid)}`,'good')}}

/* ---------- the driver you hit gets out ---------- */
Object.assign(SAY,{foe:['Хөөе, буугаад ир!','Нүд чинь хаана байна?','Энэ машин зээлтэй шүү!','Жолооны үнэмлэхээ хаанаас авсан юм бэ?'],grab:['Наашаа ир чи!','Хэн төлөх юм бэ?','Чамайг даа!']})
const door=(o,k=.7,f=0)=>[o.x+sin(o.h)*(o.w/2+k)+cos(o.h)*f,o.y-cos(o.h)*(o.w/2+k)+sin(o.h)*f]
function anger(o){if(S.foe||S.wanted||S.t<(S.foeT??0)||random()>.7)return false;const[x,y]=door(o);S.foe={o,x,y,h:o.h,ph:0,ph0:random(),col:COAT[floor(random()*7)],z:0,hit:0,hop:0,wait:1,k:'run',t:.7,life:0,p:.45};thud(.12);say(S.foe,'foe');return true}
function foeTick(dt){const f=S.foe;if(!f)return;f.o.stun=max(f.o.stun,.3);f.life+=dt;f.t-=dt
  // shortcut: they run in a straight line, through other cars if need be; add path finding if it looks odd
  const go=(x,y,v)=>{const d=hypot(x-f.x,y-f.y);f.h=atan2(y-f.y,x-f.x);f.ph+=dt*v*2.2;const m=min(d,v*dt);if(d){f.x+=(x-f.x)/d*m;f.y+=(y-f.y)/d*m}return d}
  if(S.wanted&&f.k!='back'){f.k='back';f.hit=0;f.z=0}
  if(f.k=='run'){if(f.t>0)return;f.wait=0;const d=go(...door(P,.8,1),5.8);say(f,'foe');if(d<1.6&&abs(P.vf)<4){f.k='fight';f.t=.5;f.sayT=0;S.says=S.says.filter(q=>q.o!=f);say(f,'grab');msg('Жолооч заамдаад авлаа!','bad')}else if(hypot(f.x-P.x,f.y-P.y)>32||f.life>14){f.k='back';msg('Жолооч гүйцсэнгүй')}}
  else if(f.k=='fight'){P.vf=P.vl=0;[f.x,f.y]=door(P,.8,1);f.h=P.h+PI;f.ph=0;f.p-=dt*.13;f.me=max(0,(f.me||0)-dt)
    if(f.t<0){f.t=.45+random()*.3;f.hitT=.18;thud(.14);cam.sh=CALM?0:.35;pop(f.x,f.y,['ПАГ!','ТАС!','АЙ!'][floor(random()*3)],'#ff8f1f')}f.hitT=max(0,(f.hitT||0)-dt)
    if(f.p>=1){f.k='down';f.t=2;Object.assign(f,{hit:.01,vx:cos(P.h)*4,vy:sin(P.h)*4,vz:4});msg('Түлхээд салгалаа!','good')}
    else if(f.p<=0){const c=min(100000,max(0,S.bal));S.bal-=c;save();f.k='back';msg(`Эвлэрлээ: −${money(c)}`,'bad')}}
  else if(f.k=='down'){movePed(f,dt);if(f.t<0){f.hit=0;f.z=0;f.k='back'}}
  else{f.wait=0;if(go(...door(f.o),4.5)<.4||f.life>40){thud(.08);S.foe=null;S.foeT=S.t+12}}}
function shove(){const f=S.foe;if(f?.k!='fight')return false;f.p+=.11;f.me=.18;thud(.16);pop(f.x+cos(P.h),f.y+sin(P.h),'БУХ!','#3aa0ff');return true}

/* ---------- one box at the bottom of the screen: text, progress, colour ---------- */
const TOUCH=matchMedia('(pointer:coarse)').matches
function status(){const f=S.foe,q=S.q;if(f?.k=='fight')return[`${TOUCH?'«Сигнал»':'Space'} олон дараад түлх!`,f.p,'#ffb400']
  if(S.wanted)return['Цагдаа! Зугт',S.arrest/1.5]
  if(!P.fuel)return[`Бензин хүлээж байна: ${Math.ceil(S.tow??15)} с`,1-(S.tow??15)/15,'#e07b00']
  if(q&&!q.done)return q.n?[`Дараалал: урд ${q.n} машин`,1-q.t/4,'#e07b00']:[`Бензин хийж байна: ${Math.round(P.fuel)} л`,P.fuel/P.tank,'#2e9b57']
  if(S.atStop)return['Энд зогсоорой',S.hold,'#2e9b57'];if(S.fs&&hypot(P.x-S.fs.rx,P.y-S.fs.ry)<40)return['Колонкны дэргэд зогсоорой']
  if(S.cam)return['Камер: 60 км/ц']}
function lifeHud(){const b=status(),l=Math.ceil(P.fuel);$('cop').hidden=!b;if(b){$('copt').textContent=b[0];$('cop').style.setProperty('--p',b[1]*100+'%');$('cop').style.setProperty('--bar',b[2]||'');$('cop').querySelector('i').hidden=b[1]==null}
  $('fl').textContent=l+' л';$('fuel').style.setProperty('--p',P.fuel/P.tank*100+'%');$('fuel').className='sign'+(P.fuel<P.tank*.15?' low':'')+(S.fs?' on':'')}
$('fuel').onclick=e=>{findFuel();e.currentTarget.blur()}
function life(dt){fuelTick(dt);foeTick(dt)}

/* ---------- street sounds, all synthesised ---------- */
const ding=()=>{beep(880,.07,.03);beep(1320,.14,.03,0,.1)},thud=g=>noise(g,.16,420)
let bed=null,honkT=1,scrT=0
function sounds(dt){if(!AC)return;OUT.gain.value=muted||paused?0:1
  if(!bed){const osc=(type,to)=>{const o=AC.createOscillator();o.type=type;o.connect(to);o.start();return o},gain=()=>{const g=AC.createGain();g.gain.value=0;g.connect(OUT);return g},filt=(type,f,Q,to)=>{const b=AC.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=Q;b.connect(to);return b}
    const buf=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=random()*2-1;const hiss=to=>{const s=AC.createBufferSource();s.buffer=buf;s.loop=true;s.connect(to);s.start()}
    const eg=gain(),lp=filt('lowpass',420,1,eg),hg=gain(),sg=gain(),ag=gain();hiss(filt('lowpass',240,.5,hg));hiss(filt('bandpass',1700,7,sg));bed={eg,lp,a:osc('sawtooth',lp),b:osc('square',lp),hg,sg,ag,am:osc('square',filt('lowpass',1500,1,ag))}}
  const t=AC.currentTime,set=(p,v,k=.07)=>p.setTargetAtTime(v,t,k),play=S.state=='play',v=abs(P.vf),g=min(4,floor(v/8)),f=46+g*7+(v-g*8)*6*(33/P.vmax),on=play&&P.fuel>0
  set(bed.a.frequency,f);set(bed.b.frequency,f/2);set(bed.lp.frequency,300+v*16+(K.up?260:0));set(bed.eg.gain,on?.022+(K.up?.026:0)+v*.0005:0)
  let n=0,amb=1e9,stuck=[];if(S.state!='end')for(const c of S.cars){const D=hypot(c.x-P.x,c.y-P.y);if(D<70)n++;if(c.ty==7)amb=min(amb,D);if(D<95&&c.stuck>2.5)stuck.push(c)}
  const near_=play||S.state=='jail'?1:.35;set(bed.hg.gain,min(.09,n*.0028)*near_,.4);set(bed.sg.gain,play&&(K.down&&P.vf>11||abs(P.vl)>3)?.05:0,.03)
  set(bed.am.frequency,t%1.1<.55?660:880,.01);set(bed.ag.gain,amb<110&&play?.035/(1+(amb/14)**1.6):0,.15)
  // impatient drivers in the queue
  if((honkT-=dt)<=0&&play){honkT=.5+random()*3.5;if(stuck.length>3){const c=stuck[floor(random()*stuck.length)],D=hypot(c.x-P.x,c.y-P.y),fq=c.len>6?190:290+hash(c.id)*190,k=1+floor(random()*3);for(let i=0;i<k;i++)beep(fq,k>1?.1:.3+random()*.5,.045,D,i*.2);if(D<45)pop(c.x,c.y,k>1?'БИП БИП!':'БИИИП!','#ffb400')}}}
document.addEventListener('visibilitychange',()=>{if(AC)document.hidden?AC.suspend():AC.resume()})
loadCar()
Object.assign(UB,{CARS,GAR,STN,buyCar,openGarage,garage,anger,shove,findFuel,loadCar,saveCar})
