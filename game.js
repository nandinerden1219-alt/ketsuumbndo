const $=id=>document.getElementById(id),{PI,hypot,min,max,abs,sin,cos,atan2,random,sign,floor,exp}=Math,TAU=PI*2
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,wrap=a=>{a=(a+PI)%TAU;return a<0?a+PI:a-PI},hash=i=>{const s=sin(i*127.1)*43758.5;return s-floor(s)}
const LW=3.6,CELL=60,VMAX=33,LIMIT=60,[LAT0,LON0,KX,KY,SC]=MAP.geo,kmh=v=>abs(v)*3.6/SC,CALM=matchMedia('(prefers-reduced-motion:reduce)').matches
const money=n=>Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g,' ')+'₮'

/* ---------- map ---------- */
const N=MAP.nodes,isSig=new Set(MAP.signals)
const E=MAP.edges.map(([a,b,c,n,one,lay,nm,q],i)=>{
  const p=[],cum=[0];for(let k=0;k<q.length;k+=2)p.push([q[k],q[k+1]])
  for(let k=1;k<p.length;k++)cum.push(cum[k-1]+hypot(p[k][0]-p[k-1][0],p[k][1]-p[k-1][1]))
  return{i,a,b,c,n,one,lay:lay>0?1:0,name:MAP.names[nm],p,cum,len:cum.at(-1),hw:one?n*LW/2+.7:n*LW+.7,cnt:0}}).filter(e=>e.len>.5)
const out=N.map(()=>[]),inn=N.map(()=>[])
for(const e of E){out[e.a].push({e,d:1});inn[e.b].push({e,d:1,from:e.a});if(!e.one){out[e.b].push({e,d:-1});inn[e.a].push({e,d:-1,from:e.b})}}
const endOf=(e,d)=>d>0?e.b:e.a
const stops=(e,d)=>e.len>=16&&isSig.has(endOf(e,d))
const grid=new Map,bgrid=new Map,put=(g,k,v)=>{const a=g.get(k);a?a.push(v):g.set(k,[v])},key=(x,y)=>floor(x/CELL)*4096+floor(y/CELL)
const box=(g,x0,y0,x1,y1,v)=>{for(let x=floor(x0/CELL);x<=floor(x1/CELL);x++)for(let y=floor(y0/CELL);y<=floor(y1/CELL);y++)put(g,x*4096+y,v)}
for(const e of E)for(let k=1;k<e.p.length;k++){const[a,b]=[e.p[k-1],e.p[k]];box(grid,min(a[0],b[0]),min(a[1],b[1]),max(a[0],b[0]),max(a[1],b[1]),[e,k])}
const B=MAP.bld.map((q,i)=>{const p=[];let x=0,y=0,x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let k=3;k<q.length;k+=2){const u=q[k],v=q[k+1];p.push([u,v]);x+=u;y+=v;x0=min(x0,u);x1=max(x1,u);y0=min(y0,v);y1=max(y1,v)}
  const b={p,i,h:q[0],kind:q[1],name:q[2],x:x/p.length,y:y/p.length};box(bgrid,x0,y0,x1,y1,b);return b})
const near=(g,x,y,r,fn)=>{const seen=new Set;for(let i=floor((x-r)/CELL);i<=floor((x+r)/CELL);i++)for(let j=floor((y-r)/CELL);j<=floor((y+r)/CELL);j++)for(const v of g.get(i*4096+j)||[]){const o=v[0]||v;if(!seen.has(o)){seen.add(o);fn(o)}}}
const at=(e,d,s)=>{s=clamp(d<0?e.len-s:s,0,e.len);let k=1;while(k<e.cum.length-1&&e.cum[k]<s)k++
  const a=e.p[k-1],b=e.p[k],L=e.cum[k]-e.cum[k-1]||1,t=(s-e.cum[k-1])/L,dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L
  return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,d*dx,d*dy]}
const laneOff=(e,l)=>e.one?(l-(e.n-1)/2)*LW:(l+.5)*LW
// nearest road; prefers the level we are on and, between twin carriageways, the one going our way
function nearRoad(x,y,hx=0,hy=0,lay=-1,maxC=3,keep){let best=null
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const[e,k]of grid.get(key(x+i*CELL,y+j*CELL))||[]){if(e.c>maxC)continue
    const a=e.p[k-1],b=e.p[k],L=e.cum[k]-e.cum[k-1]||1,dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L,t=clamp((x-a[0])*dx+(y-a[1])*dy,0,L)
    const ex=x-a[0]-dx*t,ey=y-a[1]-dy*t,dist=hypot(ex,ey),dot=dx*hx+dy*hy
    const sc=dist+(lay>=0&&e.lay!=lay&&!keep?.has(e)?8:0)+(e.one&&dot<0?3:0)+(hx||hy?(1-abs(dot))*4:0)-(keep?.has(e)?4.5:0)
    if(!best||sc<best.sc)best={e,sc,dist,dot,s:e.cum[k-1]+t,lat:-dy*ex+dx*ey,dx,dy}}
  return best}
const NH=new Float32Array(N.length)
{const X2=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),fix=new Set,over=e=>{let hit=0;for(let k=1;k<e.p.length;k++){const a=e.p[k-1],b=e.p[k];near(grid,(a[0]+b[0])/2,(a[1]+b[1])/2,hypot(b[0]-a[0],b[1]-a[1])/2+5,f=>{if(f.lay||f.a==e.a||f.a==e.b||f.b==e.a||f.b==e.b)return;for(let j=1;j<f.p.length;j++){const c=f.p[j-1],d=f.p[j];if(X2(a,b,c)*X2(a,b,d)<0&&X2(c,d,a)*X2(c,d,b)<0){hit=1;fix.add(f.a);fix.add(f.b)}}})}return hit}
for(const e of E)if(e.lay){const h=over(e)?5.5:1.3;NH[e.a]=max(NH[e.a],h);NH[e.b]=max(NH[e.b],h)}
for(let k=0;k<12;k++){for(const e of E)for(const[u,v]of[[e.a,e.b],[e.b,e.a]])if(!fix.has(v))NH[v]=max(NH[v],NH[u]-e.len*.07)
  // the two halves of one avenue rise together
  for(const e of E){const d=at(e,1,e.len/2);for(const v of[e.a,e.b])if(!fix.has(v))near(grid,...N[v],22,f=>{if(f==e||f.lay!=e.lay||f.a==v||f.b==v||!NH[f.a]&&!NH[f.b])return;const g=at(f,1,f.len/2);if(abs(g[2]*d[2]+g[3]*d[3])<.9)return;let D=1e9,s=0;for(let i=0;i<=8;i++){const q=at(f,1,f.len*i/8),r=hypot(q[0]-N[v][0],q[1]-N[v][1]);if(r<D){D=r;s=f.len*i/8}}if(D<e.hw+f.hw+4)NH[v]=max(NH[v],NH[f.a]+(NH[f.b]-NH[f.a])*s/f.len)})}}}
const elev=(e,s)=>NH[e.a]+(NH[e.b]-NH[e.a])*clamp(s/e.len,0,1)
const cross=MAP.cross.map(([x,y])=>{const r=nearRoad(x,y);return r&&r.dist<8&&{x,y,e:r.e,s:r.s,dx:r.dx,dy:r.dy,cx:x+r.dy*r.lat,cy:y-r.dx*r.lat}}).filter(Boolean)
const cams=E.filter(e=>e.c<2&&e.len>70&&hash(e.i+.5)<.3).map(e=>{const[x,y,dx,dy]=at(e,1,e.len/2);return{x,y,dx,dy,e}})
// distance-to-goal field: routing from anywhere is then just following next[]
// g is a point on a road: {e, s}
function field(g,noise=0){const D=N.map(()=>1/0),next=[],{e:E0,s:s0}=g,open=new Set([E0.a]);D[E0.a]=s0;next[E0.a]={e:E0,d:1};if(!E0.one){D[E0.b]=E0.len-s0;next[E0.b]={e:E0,d:-1};open.add(E0.b)}
  while(open.size){let u=-1;for(const v of open)if(u<0||D[v]<D[u])u=v
    open.delete(u);for(const{e,d,from}of inn[u]){const w=D[u]+e.len*(1+noise*random())*(e.c>2?1.5:1);if(w<D[from]){D[from]=w;next[from]={e,d};open.add(from)}}}
  const[x,y]=at(E0,1,s0);return{D,next,e:E0,s:s0,x,y}}
const along=(e,s,d)=>d>0?s:e.len-s
// is the goal further along this same street, going this way?
const onWay=(f,e,s,d)=>e==f.e&&along(e,f.s,d)>=along(e,s,d)
const cost=(f,e,s,d)=>onWay(f,e,s,d)?along(e,f.s,d)-along(e,s,d):e.len-along(e,s,d)+f.D[endOf(e,d)]
function follow(f,e,d,s,cap=1e9){const path=[{e,d}];if(!onWay(f,e,s,d)){let n=endOf(e,d);while(f.next[n]&&path.length<cap){const g=f.next[n];path.push(g);if(g.e==f.e)break;n=endOf(g.e,g.d)}}
  const z=path.at(-1);if(z.e==f.e&&(path.length>1||onWay(f,e,s,d)))path.end=along(f.e,f.s,z.d);return path}
const pickDir=(f,e,s)=>e.one||cost(f,e,s,1)<=cost(f,e,s,-1)?1:-1

/* ---------- congestion: an estimate by hour, road class and street, not live data ---------- */
const HOURS=[.08,.05,.03,.03,.05,.1,.3,.7,1,.85,.7,.68,.75,.78,.72,.72,.82,.95,1,.85,.55,.38,.22,.12]
const BUSY=/Энх ?тай|Чингисийн|Нарны|Их тойруу|Сөүл|Зайсан/
let hour=8
const jam=e=>clamp(HOURS[hour]*[.88,.74,.5,.22][e.c]*(BUSY.test(e.name)?1.15:.95)*(.75+.5*hash(e.i)),0,1)
const spacing=L=>L<.03?400:lerp(75,14,Math.sqrt(L))
const PLACES={naadam:['Наадам төв',47.903,106.9124],square:['Сүхбаатарын талбай',47.9187,106.9176],dept:['Улсын их дэлгүүр',47.917,106.9063],kinder:['5-р цэцэрлэг',47.9185,106.9136],urguu:['«Өргөө» амаржих газар',47.9173,106.9276],zaisan:['Зайсан толгой',47.8868,106.9157],bogd:['Богд хааны ордон музей',47.8974,106.907],
 // the 1 marks places that are labelled only while a mission goes there
 drama:['Драмын театр',47.9146,106.9143,1],songdo:['Сонгдо эмнэлэг',47.9163,106.9226,1],asa:['Аса Арена',47.912,106.9073,1],emee:['Эмээгийнх',47.9,106.918,1],nagats:['Нагац ахынх',47.9065,106.916,1],bagsh:['Багшийнх',47.9095,106.907,1]}
for(const k in PLACES){const[n,la,lo,only]=PLACES[k],x=(lo-LON0)*KX,y=(LAT0-la)*KY,r=nearRoad(x,y,0,0,-1,2)||nearRoad(x,y);PLACES[k]={n,only,x,y,e:r.e,s:r.s,node:r.e.b}}
const MISSIONS=[
 {t:'Ажилдаа хоцрохгүй',p:'Наадам төвөөс Сүхбаатарын талбай. Цаг бүртгүүлэх 09:00.',from:'naadam',to:['square'],hour:8,pay:300000,ok:'Амжлаа! Дарга хараагүй.',late:'Хоцорчихлоо. Дарга үүдэнд зогсож байна.'},
 {t:'Хүүхдээ цэцэрлэгээс авах',p:'Талбайгаас 5-р цэцэрлэг, дараа нь гэртээ, Наадам төв орчимд.',from:'square',to:['kinder','naadam'],got:['хүүхдээ авлаа'],hour:18,pay:400000,ok:'Хүүхэд гэртээ ирлээ.',late:'Багш уурлачихлаа. Хүүхэд сүүлийнх нь үлджээ.'},
 {t:'Эхнэрээ төрөхөд хүргэх',p:'Богд хааны ордон музейгээс «Өргөө» амаржих газар. Яаралтай!',from:'bogd',to:['urguu'],hour:13,pay:600000,ok:'Амжлаа! Хүү мэндэллээ.',late:'Хүү машинд мэндэллээ. Баяр хүргэе, гэхдээ хоцорсон.'},
 {t:'Зайсан хүртэл уралдах',p:'3 өрсөлдөгчтэй. Талбайгаас Зайсан толгой.',from:'square',to:['zaisan'],hour:18,pay:1000000,race:1,ok:'Түрүүллээ!',late:'Хэтэрхий удлаа.'},
 {t:'Шөнийн такси',p:'Драмын театраас Богд хааны музей, дараа нь Наадам төвөөс Их дэлгүүр. Мөргөх бүрд хөлс 10% буурна.',from:'square',to:['drama','bogd','naadam','dept'],got:['зорчигч суулаа','зорчигч буулаа','зорчигч суулаа'],hour:22,stop:1,pace:6.5,pay:700000,cut:.1,ok:'Ээлж дууслаа. Зорчигчид 5 од өглөө.',late:'Зорчигч өөр такси дуудчихлаа.'},
 {t:'Хоол хүргэх',p:'Их дэлгүүрээс 3 хаяг: Өргөө, Сонгдо, Аса Арена. Мөргөх бүрд шөл асгарч, хөлс 10% буурна.',from:'dept',to:['urguu','songdo','asa'],got:['хоол хүргэлээ','хоол хүргэлээ'],hour:12,stop:1,pay:500000,cut:.1,ok:'Бүх захиалга хүрлээ.',late:'Хоол хөрчихлөө. Захиалагч мөнгөө буцааж авлаа.'},
 {t:'Цагаан сараар айл хэсэх',p:'Наадам төвөөс эмээ, нагац ах, багшийндаа очиж золгоно.',from:'naadam',to:['emee','nagats','bagsh'],got:['золголоо, 12 бууз идлээ','золголоо, дахиад 15 бууз идлээ'],hour:17,pay:450000,ok:'Гурван айлд золголоо. Нийт 40 бууз.',late:'Бууз хөрчихлөө. Багш унтчихаж.'}]

/* ---------- state ---------- */
const S={state:'menu',t:0,cars:[],peds:[],cops:[],rivals:[],bits:[],says:[],pops:[],bal:1e6,fines:{},total:0}
try{S.bal=+localStorage.getItem('ub-bal')||1e6}catch{}
const save=()=>{try{localStorage.setItem('ub-bal',S.bal)}catch{}}
const P={x:0,y:0,h:0,vf:0,vl:0,st:0,w:1.8,len:4.2,cs:[-1.25,1.25],lay:0,col:'#e2231a'}
const K={};let nowMode=false,muted=false,paused=false,mission=MISSIONS[0]
function msg(t,cls=''){const d=document.createElement('div');d.textContent=t;d.className=cls;$('msgs').append(d);while($('msgs').children.length>3)$('msgs').firstChild.remove();setTimeout(()=>d.remove(),2600)}
const cd={}
function fine(k,amount,wait=5){if((cd[k]??-99)>S.t)return;cd[k]=S.t+wait
  S.bal-=amount;S.total+=amount;(S.fines[k]??=[0,0])[0]++;S.fines[k][1]+=amount;msg(`${k}: −${money(amount)}`,'bad');save()
  if(S.bal<=0)finish(false,'Эрх хасагдлаа','Торгуулиа төлөх мөнгө дууслаа. Шинээр 1 000 000₮-тэй эхэлнэ.',1)}
function start(m){mission=m;hour=nowMode?ubHour():m.hour
  const a=PLACES[m.from];Object.assign(S,{state:'play',t:-2.5,cars:[],peds:[],cops:[],rivals:[],bits:[],says:[],pops:[],fines:{},total:0,leg:0,wanted:0,arrest:0,lost:0,place:0,jail:0,hold:0,atStop:false,fs:null,q:null,foe:null,foeT:0,tow:null,low:0});applyCar(GAR.cur);for(const e of E)e.cnt=0;for(const k in cd)delete cd[k]
  S.f=m.to.map(k=>field(PLACES[k]));toldGoal=null;const d=pickDir(S.f[0],a.e,a.s);let s=clamp(d>0?a.s:a.e.len-a.s,0,a.e.len),q=at(a.e,d,s)
  const o=laneOff(a.e,a.e.n-1);Object.assign(P,{x:q[0]-q[3]*o,y:q[1]+q[2]*o,h:atan2(q[3],q[2]),vf:0,vl:0,st:0,lay:a.e.lay});cam.h=P.h;S.trail=[];for(let i=40;i>0;i--)S.trail.push([P.x-q[2]*i*3,P.y-q[3]*i*3])
  let len=cost(S.f[0],a.e,a.s,d);for(let i=1;i<m.to.length;i++){const b=PLACES[m.to[i-1]];len+=cost(S.f[i],b.e,b.s,pickDir(S.f[i],b.e,b.s))}S.limit=Math.round(len/(m.pace||5)+75)
  if(m.race)['#1f9d55','#7a3fc0','#f08a00'].forEach((col,i)=>{const f=field(S.f[0],.5),path=follow(f,a.e,d,a.s);S.rivals.push({name:['Болд','Сараа','Тулгаа'][i],path,i:0,s:s+6*i,o:laneOff(a.e,i%a.e.n),oT:0,think:0,v:0,x:P.x,y:P.y,h:P.h,col,w:1.8,len:4.2,cs:[-1.25,1.25],skill:[.74,.82,.64][i]})
    S.rivals[i].oT=S.rivals[i].o;placeRival(S.rivals[i])})
  prev=null;S.keep=null;hornT=-9;S.near=nearRoad(P.x,P.y,cos(P.h),sin(P.h),P.lay);traffic(0,1);drawMini();for(const i of['menu','end','jail'])$(i).hidden=true;$('hud').hidden=false;msg(m.t)}
function finish(ok,title,text,broke){if(S.state=='end')return;S.state='end';S.wanted=0;S.cops=[];const off=min(.8,(mission.cut||0)*(S.fines['Машин мөргөсөн']?.[0]||0)),pay=ok?Math.round(mission.pay*(mission.race?[1,.5,.25,.1][S.place]:1-off)):0;S.bal+=pay;if(broke)S.bal=1e6;save();saveCar();siren(0);S.foe=null
  $('et').textContent=title;$('ep').textContent=text;$('sum').innerHTML=[[ok&&off?`Шагнал (−${Math.round(off*100)}%)`:'Шагнал',pay],...Object.entries(S.fines).map(([k,[n,a]])=>[`${k} × ${n}`,-a]),['Үлдэгдэл',S.bal]].map(([k,v])=>`<div class="fine"><span>${k}</span><b>${v<0?'−':''}${money(abs(v))}</b></div>`).join('')
  $('end').hidden=false;$('hud').hidden=true;$('jail').hidden=true;$('again').focus()}
const ubHour=()=>+new Intl.DateTimeFormat('en-GB',{hour:'2-digit',hourCycle:'h23',timeZone:'Asia/Ulaanbaatar'}).format()

/* ---------- traffic ---------- */
const light=(dx,dy)=>{const u=((S.t+100)%18+(abs(dx)>abs(dy)?0:9))%18;return u<7?'g':u<8.5?'y':'r'}
// share of traffic (cumulative), width, length, model: hatchback, SUV, van, truck, bus, pickup, jeep, ambulance, sports car, saloon
const TYPES=[[.32,1.76,4.2],[.52,1.93,4.8],[.61,1.84,4.9],[.64,2.1,6.4],[.66,2.5,10.5],[.73,1.93,5.3],[.79,1.9,4.3],[.805,2.02,5.4],[.82,1.94,4.4],[1,1.8,4.5]]
const COL=['#f4f5f5','#f4f5f5','#f4f5f5','#c9ced3','#8b9299','#1d2126','#1d2126','#2b5ea8','#a3191f','#5e6b4a','#d9c9a4','#3f8fd0']
let carId=0
let active=[],wantN=0,scan=0
function chooseNext(c){const n=endOf(c.e,c.d),q=at(c.e,c.d,c.e.len);let sum=0;const opts=out[n].filter(o=>o.e!=c.e||o.e.a==o.e.b).map(o=>{const r=at(o.e,o.d,0),dot=q[2]*r[2]+q[3]*r[3],w=dot<-.6?0:exp(dot*2.2)*[4,3,1.4,.3][o.e.c];sum+=w;return[o,w]})
  if(!sum)return null;let r=random()*sum;for(const[o,w]of opts)if((r-=w)<=0)return{e:o.e,d:o.d,lane:min(c.lane,o.e.n-1)};return null}
function lanePos(c){const q=at(c.e,c.d,c.s),o=laneOff(c.e,c.lane)+c.sh;return[q[0]-q[3]*o,q[1]+q[2]*o,q[2],q[3]]}
function traffic(dt,init){
  if((scan-=dt)<=0||init){scan=.5;active=[];wantN=0;near(grid,P.x,P.y,245,e=>{const L=jam(e),w=e.len*e.n*(e.one?1:2)/spacing(L);e.want=w;active.push(e);wantN+=w})}
  const cap=min(330,wantN)
  for(let k=0;k<(init?3000:10)&&S.cars.length<cap;k++){let r=random()*wantN,e;for(e of active)if((r-=e.want)<=0)break
    if(e.cnt>e.want*1.1+.3)continue
    const d=e.one||random()<.5?1:-1,u=random(),t0=TYPES.findIndex(t=>u<t[0]),ti=e.c>2&&TYPES[t0][2]>6?0:t0,[,w,len]=TYPES[ti],c={e,d,id:++carId,lane:floor(random()*e.n),s:random()*e.len,v:0,sh:0,shT:0,kx:0,ky:0,kvx:0,kvy:0,stun:0,stuck:0,w,len,ty:ti,col:len>10?'#2f7fc1':ti==8?['#ffb400','#d4202c','#f4f5f5'][floor(random()*3)]:COL[floor(random()*COL.length)]}
    if(len>e.len)continue
    const q=lanePos(c),D=hypot(q[0]-P.x,q[1]-P.y);const ahead=((q[0]-P.x)*cos(P.h)+(q[1]-P.y)*sin(P.h))/D;if(D>270||D<(init?14:ahead>.2?170:45))continue
    if(S.cars.some(o=>hypot(o.x-q[0],o.y-q[1])<(o.len+len)/2+2.2&&(o.e!=e||o.lane==c.lane&&o.d==d))||S.rivals.some(o=>hypot(o.x-q[0],o.y-q[1])<8))continue
    c.x=q[0];c.y=q[1];c.h=atan2(q[3],q[2]);c.cs=len>5?[-len/2+w/2,-len/4+w/4,0,len/4-w/4,len/2-w/2]:[-len/2+w/2,0,len/2-w/2];c.nx=chooseNext(c);e.cnt++;S.cars.push(c)}
  const Q=new Map,qk=(e,d,l)=>e.i*16+(d>0?0:8)+l;for(const c of S.cars)put(Q,qk(c.e,c.d,c.lane),c);for(const a of Q.values())a.sort((a,b)=>a.s-b.s)
  const cell=new Map,ck=(x,y)=>floor(x/12)*4096+floor(y/12);for(const c of S.cars)put(cell,ck(c.x,c.y),c)
  const obs=[P,...S.rivals,...S.peds.filter(p=>p.on)]
  for(const c of S.cars){const L=jam(c.e),hx=cos(c.h),hy=sin(c.h);let vt=lerp(15,10,L),block=false
    if(c.stun>0){c.stun-=dt;c.v=0;c.kx+=c.kvx*dt;c.ky+=c.kvy*dt;const m=hypot(c.kx,c.ky);if(m>3.5){c.kx*=3.5/m;c.ky*=3.5/m}c.kvx*=exp(-5*dt);c.kvy*=exp(-5*dt)}
    else{const k=exp(-.8*dt);c.kx*=k;c.ky*=k
    const a=Q.get(qk(c.e,c.d,c.lane));let lead=a[a.indexOf(c)+1],gap=lead?lead.s-c.s:1/0
    if(!lead&&c.nx){lead=Q.get(qk(c.nx.e,c.nx.d,c.nx.lane))?.[0];if(lead)gap=c.e.len-c.s+lead.s}
    if(lead){gap-=(lead.len+c.len)/2+1.6;vt=min(vt,max(0,gap*.9))}
    const rem=c.e.len-c.s-c.len/2-4;if(stops(c.e,c.d)&&rem>-1.5){const q=at(c.e,c.d,c.e.len),l=light(q[2],q[3]);if(l=='r'||l=='y'&&rem>6)vt=min(vt,max(0,rem*.8))}
    for(const o of obs){const dx=o.x-c.x,dy=o.y-c.y;if(abs(dx)>26||abs(dy)>26||(o.lay??c.e.lay)!=c.e.lay)continue;const f=dx*hx+dy*hy,l=abs(dy*hx-dx*hy);if(f>0&&f<20&&l<(c.stuck>4?1.35:1.75)){const g=f-c.len/2-(o.len?2.6:1.5);vt=min(vt,max(0,g*.9));if(g<2&&o==P)block=true}}
    if(c.e.len-c.s<13||c.s<13)for(let i=-1;i<2&&c.stuck<2.5;i++)for(let j=-1;j<2;j++)for(const o of cell.get(ck(c.x+i*12,c.y+j*12))||[]){if(o==c||o.e==c.e&&o.d==c.d||o.e.lay!=c.e.lay)continue;const dx=o.x-c.x,dy=o.y-c.y,f=dx*hx+dy*hy,l=abs(dy*hx-dx*hy);if(f>0&&f<8+c.len/2&&l<(o.w+c.w)/2)vt=min(vt,max(0,f-c.len/2-3))}
    c.brake=vt<c.v-.5||c.v<.3;c.v+=clamp(vt-c.v,-16*dt,4*dt);c.stuck=c.v<.4?c.stuck+dt:max(0,c.stuck-dt*.6)
    if(block&&c.stuck>4)c.shT=(P.y-c.y)*hx-(P.x-c.x)*hy>0?-1.7:1.7 // waited long enough: squeeze past the player
    if(c.stuck>3&&random()<dt*.05&&hypot(c.x-P.x,c.y-P.y)<45)say(c,'wait')
    if(block&&c.stuck>4&&random()<dt*.15){beep(260+hash(c.w*9)*120,.25,.03,hypot(c.x-P.x,c.y-P.y))}
    c.s+=c.v*dt}
    c.shT*=exp(-.5*dt);c.sh+=(c.shT-c.sh)*min(1,dt*3)
    if(c.s>=c.e.len){if(!c.nx){c.dead=1;continue}c.e.cnt--;c.s-=c.e.len;Object.assign(c,c.nx);c.e.cnt++;c.nx=chooseNext(c)}
    const q=lanePos(c),k=min(1,dt*9);c.x+=(q[0]+c.kx-c.x)*k;c.y+=(q[1]+c.ky-c.y)*k;c.h+=wrap(atan2(q[3],q[2])-c.h)*min(1,dt*6)
    if(hypot(c.x-P.x,c.y-P.y)>295)c.dead=1}
  S.cars=S.cars.filter(c=>!c.dead||(c.e.cnt--,0))}

/* ---------- rivals ---------- */
function placeRival(r){const g=r.path[r.i],q=at(g.e,g.d,r.s);r.x=q[0]-q[3]*r.o;r.y=q[1]+q[2]*r.o;r.h+=wrap(atan2(q[3],q[2])-r.h)*.3;r.lay=g.e.lay}
function rivals(dt){for(const r of S.rivals){if(r.done)continue;const g=r.path[r.i],far=hypot(r.x-P.x,r.y-P.y)>200;let vt=lerp(24,8,jam(g.e))*r.skill
  if(!far){const hx=cos(r.h),hy=sin(r.h),ob=[];for(const o of[P,...S.cars,...S.rivals]){if(o==r)continue;const dx=o.x-r.x,dy=o.y-r.y;if(abs(dx)<30&&abs(dy)<30){const f=dx*hx+dy*hy;if(f>0&&f<24)ob.push([f-(o.len||4)/2-2.1,dy*hx-dx*hy+r.o])}}
    const clear=o=>{let m=20;for(const[f,l]of ob)if(abs(l-o)<1.8)m=min(m,f);return m}
    if((r.think-=dt)<=0){r.think=.25;const e=g.e,lo=e.one?-e.hw+1.2:.9,hi=e.hw-1.2;let b=-1e9;for(let o=lo;o<=hi+.01;o+=LW/2){const v=clear(o)-abs(o-r.o)*1.1;if(v>b){b=v;r.oT=o}}}
    vt=min(24*r.skill,max(3,clear(r.o)*1.5))}
  r.v+=clamp(vt-r.v,-22*dt,9*dt);r.o+=clamp(r.oT-r.o,-5*dt,5*dt);r.s+=r.v*dt
  while(r.s>=(r.i==r.path.length-1?r.path.end??r.path[r.i].e.len:r.path[r.i].e.len)){r.s-=r.path[r.i].e.len;if(++r.i>=r.path.length){r.i--;r.done=1;r.x=r.y=1e6;S.place++;msg(`${r.name} бариандаа орлоо`);break}}
  if(!r.done)placeRival(r)}}

/* ---------- pedestrians ---------- */
const COAT=['#e2362f','#2f7fe0','#22a35a','#8a4fe0','#ff9a1f','#00a7a7','#f0559b']
let pedT=0
function peds(dt){if((pedT-=dt)<=0){pedT=.25;S.peds=S.peds.filter(p=>hypot(p.x-P.x,p.y-P.y)<170)
    const n=hour<6?8:42,rng=()=>{return{col:COAT[floor(random()*7)],sp:1.2+random(),ph:random()*9,hop:0,z:0,hit:0,ph0:random()}}
    for(let k=0;k<4&&S.peds.length<n;k++){let p;if(random()<.6){const c=cross[floor(random()*cross.length)];const l=cross.filter(c=>{const d=hypot(c.x-P.x,c.y-P.y);return d<150&&d>(S.t<0?15:55)&&S.peds.filter(p=>p.c==c).length<3});if(!l.length)continue;const q=l[floor(random()*l.length)]||c;p=Object.assign(rng(),{c:q,e:q.e,u:(random()<.5?-1:1)*(q.e.hw+2.5),j:(random()-.5)*3,wait:random()*4});p.dir=-sign(p.u)}
      else{const e=active[floor(random()*active.length)];if(!e||e.len<20||e.lay)continue;p=Object.assign(rng(),{e,s:random()*e.len,side:random()<.5?-1:1,dir:random()<.5?-1:1})}
      movePed(p,0);if(S.t>0&&hypot(p.x-P.x,p.y-P.y)<55)continue;S.peds.push(p)}}
  for(const p of S.peds)movePed(p,dt)}
function movePed(p,dt){p.ph+=dt*p.sp*5
  if(p.hit){p.hit+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=exp(-2*dt);p.vy*=exp(-2*dt);p.z=max(0,p.z+p.vz*dt);p.vz-=14*dt;if(p.z<=0)p.vz=0;p.on=false;return}
  if(p.hop>0){p.hop-=dt;p.x+=p.hx*dt*7;p.y+=p.hy*dt*7;p.ox=(p.ox||0)+p.hx*dt*7;p.oy=(p.oy||0)+p.hy*dt*7;return}
  p.ox=(p.ox||0)*exp(-dt);p.oy=(p.oy||0)*exp(-dt);const ox=p.x,oy=p.y
  if(p.c){const c=p.c,lim=c.e.hw+2.5;const wave=(S.t+100+c.x*7)%18<3 // people cross in waves so cars get a turn
    if(p.wait>0||abs(p.u)>=lim-.01&&!wave)p.wait=max(wave?0:.1,p.wait-dt);else{p.u+=p.dir*p.sp*dt*1.3;if(abs(p.u)>lim&&sign(p.u)==p.dir){p.u=p.dir*lim;p.dir*=-1;p.wait=2+random()*6}}
    p.on=abs(p.u)<c.e.hw&&!(p.wait>0);p.x=c.cx-c.dy*p.u+c.dx*p.j+p.ox;p.y=c.cy+c.dx*p.u+c.dy*p.j+p.oy}
  else{p.s+=p.dir*p.sp*dt;if(p.s<0||p.s>p.e.len)p.dir*=-1;const q=at(p.e,1,p.s),o=p.side*(p.e.hw+2.2);p.x=q[0]-q[3]*o+p.ox;p.y=q[1]+q[2]*o+p.oy}
  if(dt&&(p.x-ox||p.y-oy))p.h=atan2(p.y-oy,p.x-ox)}

/* ---------- police ---------- */
function callCops(){if(!S.wanted){S.wanted=1;S.lost=0;S.arrest=0;const n=S.trail.length;for(let i=0;i<2;i++){const k=max(0,n-26-i*7),[x,y]=S.trail[k];S.cops.push({x,y,h:P.h,v:12,k,w:1.9,len:4.6,cs:[-1.3,1.3],side:i?1.3:-1.3})}msg('Цагдаа хөөж эхэллээ!','bad')}}
function cops(dt){if(!S.wanted)return;let dm=1/0
  for(const c of S.cops){const D=hypot(P.x-c.x,P.y-c.y);dm=min(dm,D);if(D<30&&random()<dt*.4)say(c,'cop');let tx,ty
    if(D<16){tx=P.x;ty=P.y}else{const q=k=>hypot(S.trail[k][0]-c.x,S.trail[k][1]-c.y),n=S.trail.length-1;for(let k=c.k+1;k<=min(n,c.k+8);k++)if(q(k)<=q(c.k))c.k=k;[tx,ty]=S.trail[min(n,c.k+2)]}
    let vt=D<16?min(27,abs(P.vf)+D*.6-2):27;const hx=cos(c.h),hy=sin(c.h)
    for(const o of S.cars){const dx=o.x-c.x,dy=o.y-c.y,f=dx*hx+dy*hy,l=dy*hx-dx*hy;if(f>-3&&f<30&&abs(l)<4)o.shT=clamp((cos(o.h)*hx+sin(o.h)*hy>0?1:-1)*(l>=0?1.7:-1.7),-1.7,1.7);if(abs(f)<4&&abs(l)<1.7)vt=min(vt,15)}
    c.v+=clamp(vt-c.v,-30*dt,14*dt);c.h+=clamp(wrap(atan2(ty-c.y,tx-c.x)-c.h),-3.6*dt,3.6*dt);c.x+=cos(c.h)*c.v*dt;c.y+=sin(c.h)*c.v*dt
    for(const o of S.cops)if(o!=c){const d=hypot(o.x-c.x,o.y-c.y)||1;if(d<4){c.x+=(c.x-o.x)/d*dt*5;c.y+=(c.y-o.y)/d*dt*5}}}
  S.arrest=clamp(S.arrest+(dm<7.5&&abs(P.vf)<4.5?dt:-dt*.7),0,1.5);S.lost=dm>95?S.lost+dt:0
  if(S.arrest>=1.5){S.state='jail';S.jail=12;S.wanted=0;S.cops=[];P.vf=P.vl=0;siren(0);$('jail').hidden=false;fine('Хүн мөргөсөн',300000,0)}
  else if(S.lost>4){S.wanted=0;S.cops=[];siren(0);msg('Цагдаагаас мултарлаа','good')}}

/* ---------- player ---------- */
function hits(o,fn){const c=cos(P.h),s=sin(P.h),oc=cos(o.h),os=sin(o.h);for(const a of P.cs)for(const b of o.cs){const dx=o.x+oc*b-P.x-c*a,dy=o.y+os*b-P.y-s*a,r=(P.w+o.w)/2-.12,d=hypot(dx,dy)||.01;if(d<r)return fn(dx/d,dy/d,r-d)}}
function bump(o,npc){hits(o,(nx,ny,dep)=>{const c=cos(P.h),s=sin(P.h);let vx=c*P.vf-s*P.vl,vy=s*P.vf+c*P.vl;const ov=o.v||0,vn=(vx-cos(o.h)*ov)*nx+(vy-sin(o.h)*ov)*ny
  P.x-=nx*dep;P.y-=ny*dep
  if(vn>0){vx-=nx*vn*1.15;vy-=ny*vn*1.15;P.vf=vx*c+vy*s;P.vl=-vx*s+vy*c;if(npc&&vn>1.2){o.kvx+=nx*vn*.9;o.kvy+=ny*vn*.9;o.stun=1+vn*.12}else if(!npc)o.v*=.75
    if(vn>2.5){boom(P.x+nx*1.5,P.y+ny*1.5,vn);pop(P.x+nx*2,P.y+ny*2,['ПАГ!','ТАС!','БҮМ!','ХЯР!'][floor(random()*4)],vn>9?'#ff3b4e':'#ff8f1f');if(npc&&!anger(o))say(o,'hit');if(!o.cop&&!(o.fineT>S.t)){o.fineT=S.t+4;fine('Машин мөргөсөн',Math.round(5+vn*1.2)*10000,.6)}}}})}
function boom(x,y,v){for(let i=0;i<min(14,4+v);i++)S.bits.push({x,y,vx:(random()-.5)*v*2,vy:(random()-.5)*v*2,t:.5+random()*.3,c:random()<.5?'#ffd34d':'#fff'});if(!CALM)cam.sh=min(1.2,v*.08);noise(min(.25,v*.02))}
const inPoly=(p,x,y)=>{let r=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[c,d]=p[j];if(b>y!=d>y&&x<(c-a)*(y-b)/(d-b)+a)r=!r}return r}
let hornT=-9,offT=0,wrongT=0,prev=null
function horn(){if(S.state!='play'||shove()||S.t<hornT)return;hornT=S.t+1.2;pop(P.x+cos(P.h)*7,P.y+sin(P.h)*7,'БИИП!','#ffb400');let told=0;beep(390,.4,.09);const hx=cos(P.h),hy=sin(P.h);S.horn=.5
  for(const o of S.cars){const dx=o.x-P.x,dy=o.y-P.y,f=dx*hx+dy*hy,l=dy*hx-dx*hy;if(f>0&&f<26&&abs(l)<3){if(!told&&random()<.5){told=1;say(o,'horn')}o.shT=(cos(o.h)*hx+sin(o.h)*hy>0?1:-1)*(l>=0?1.7:-1.7)}}
  for(const p of S.peds){const dx=p.x-P.x,dy=p.y-P.y,f=dx*hx+dy*hy,l=dy*hx-dx*hy;if(f>0&&f<20&&abs(l)<4&&!p.hit){const k=l>=0?1:-1;p.hop=.5;p.hx=-hy*k;p.hy=hx*k}}}
function player(dt){const coarse=matchMedia('(pointer:coarse)').matches,pump=S.q&&!S.q.done,gas=P.fuel>0&&(K.up||coarse&&!K.down&&!pump)?1:0,br=K.down?1:0,off=S.near&&S.near.dist>S.near.e.hw+1.5
  P.st+=((K.right?1:0)-(K.left?1:0)-P.st)*min(1,dt*9)
  if(gas)P.vf+=(P.vf<0?26:P.acc*(1-P.vf/P.vmax))*dt;if(br)P.vf-=(P.vf>0?27:P.fuel>0?7:0)*dt;if(!gas&&!br)P.vf-=sign(P.vf)*min(abs(P.vf),3.5*dt)
  if((S.atStop||pump)&&br&&P.vf<0)P.vf=0 // holding the brake at a stop waits there instead of reversing
  if(off&&P.vf>11)P.vf-=(P.vf-11)*3*dt;P.vf=max(-7,P.vf);P.vl*=exp(-6*dt)
  const w=P.st*2.5*clamp(P.vf/7,-1,1)*(1-.5*abs(P.vf)/VMAX)*dt;P.h+=w;P.vl-=P.vf*w*.55
  const c=cos(P.h),s=sin(P.h),x=P.x,y=P.y;P.x+=(c*P.vf-s*P.vl)*dt;P.y+=(s*P.vf+c*P.vl)*dt
  if(off||S.near?.dist>S.near.e.hw-2)near(bgrid,P.x,P.y,4,b=>{if(!b.gone)for(const k of[-2,0,2])if(inPoly(b.p,P.x+c*k,P.y+s*k)){if(abs(P.vf)>5)boom(P.x+c*2,P.y+s*2,abs(P.vf)*.6);P.x=x;P.y=y;P.vf*=-.35;P.vl=0;break}})
  if(S.near&&P.lay==S.near.e.lay&&elev(S.near.e,S.near.s)>1.3){const n=nearRoad(P.x,P.y,c,s,P.lay,3,S.keep),over=n?n.dist-n.e.hw+1:0;if(over>0&&over<4){const k=sign(n.lat);P.x+=n.dy*k*over;P.y-=n.dx*k*over;if(abs(P.vf)>8)boom(P.x,P.y,4);P.vf*=.97}}
  for(const o of S.cars)if(o.e.lay==P.lay&&abs(o.x-P.x)<9&&abs(o.y-P.y)<9)bump(o,1)
  for(const o of S.rivals)if(!o.done&&abs(o.x-P.x)<6&&abs(o.y-P.y)<6)bump(o)
  for(const o of S.cops){o.cop=1;bump(o)}
  for(const p of S.peds){if(p.hit||abs(p.x-P.x)>4||abs(p.y-P.y)>4)continue;const dx=p.x-P.x,dy=p.y-P.y,f=dx*c+dy*s,l=dy*c-dx*s;if(abs(f)<2.5&&abs(l)<1.25){if(abs(P.vf)>3){Object.assign(p,{hit:.01,vx:c*P.vf*.9-s*l*4,vy:s*P.vf*.9+c*l*4,vz:4+abs(P.vf)*.15});P.vf*=.8;noise(.12);p.sayT=0;S.says.length=min(4,S.says.length);say(p,'ped');pop(p.x,p.y,'ХӨӨХ!','#c08bff');msg('Явган хүн мөргөлөө!','bad');callCops()}else{p.hop=.3;p.hx=-s*(l<0?-1:1);p.hy=c*(l<0?-1:1)}}}
  const T=S.trail.at(-1);if(hypot(P.x-T[0],P.y-T[1])>3)S.trail.push([P.x,P.y])}
function rules(dt){const r=S.near=nearRoad(P.x,P.y,cos(P.h),sin(P.h),P.lay,3,S.keep)||S.near;if(!r)return;
  // stick to the GPS route where roads fork
  if(prev?.e!=r.e)S.keep=new Set(route().slice(0,6).map(g=>g.e))
  if(r.dist<r.e.hw)P.lay=r.e.lay
  const v=abs(P.vf),off=r.dist>r.e.hw+1.5;offT=off&&v>4?offT+dt:0;if(offT>1.2)fine('Явган замаар явсан',50000,7)
  const d=r.dot>=0?1:-1,mid=r.s>10&&r.e.len-r.s>10,wrong=!off&&mid&&P.vf>3&&abs(r.dot)>.6&&(r.e.one?r.dot<0:r.lat*d<-1.2);wrongT=wrong?wrongT+dt:max(0,wrongT-dt*2);if(wrongT>1.3)fine('Эсрэг урсгалаар явсан',100000,7)
  const rem=d>0?r.e.len-r.s:r.s;if(prev&&prev.e==r.e&&prev.d==d&&prev.rem>4&&rem<=4&&!off&&!wrong&&P.vf>2&&stops(r.e,d)){const q=at(r.e,d,r.e.len);if(light(q[2],q[3])=='r')fine('Улаан гэрлээр орсон',100000,3)}prev={e:r.e,d,rem}
  S.cam=null;for(const k of cams){const D=hypot(k.x-P.x,k.y-P.y);if(D<80&&k.e.lay==P.lay&&((k.x-P.x)*cos(P.h)+(k.y-P.y)*sin(P.h))>-2&&(!k.e.one||k.dx*cos(P.h)+k.dy*sin(P.h)>.5)){S.cam=k;if(D<k.e.hw+4&&kmh(P.vf)>LIMIT*1.1)fine('Хурд хэтрүүлсэн',50000,6)}}}

/* ---------- step ---------- */
function step(dt){if(S.state=='play'||S.state=='jail'){S.t+=dt;traffic(dt);peds(dt);if(S.t>0){rivals(dt);if(S.state=='play'){if(S.foe?.k!='fight')player(dt);rules(dt);cops(dt);if(S.state=='play')life(dt);else S.foe=null}}
    if(S.state=='jail'){S.jail-=dt;$('jt').textContent=`Гарахад ${max(0,Math.ceil(S.jail))} секунд. Цаг явсаар байна. Өнөөдрийн хоол: бантан.`;if(S.jail<=0){S.state='play';$('jail').hidden=true;S.peds=[];msg('Суллагдлаа. Болгоомжтой яв.','good')}}
    if(S.state=='play'&&S.t>0){const g=S.f[S.leg],pl=PLACES[mission.to[S.leg]],here=hypot(P.x-g.x,P.y-g.y)<22||hypot(P.x-pl.x,P.y-pl.y)<hypot(g.x-pl.x,g.y-pl.y)+20;S.atStop=!!mission.stop&&here;S.hold=S.atStop&&abs(P.vf)<1?S.hold+dt:0;if(mission.stop?S.hold>=1:here){S.hold=0;S.atStop=false;const nm=PLACES[mission.to[S.leg]].n;if(++S.leg>=mission.to.length){const p=S.place;finish(!mission.race||p<3,mission.race?p?`${p+1}-р байр`:mission.ok:'Амжлаа!',mission.race?p?'Дараагийн удаа түрүүлээрэй.':'Гурвуулангий нь ардаа орхилоо.':mission.ok)}else msg(`${nm}: ${mission.got[S.leg-1]}`,'good')}}
    if(S.state!='end'&&S.t>S.limit)finish(false,'Хоцорлоо',mission.late)}
  for(const b of S.bits){b.t-=dt;b.x+=b.vx*dt;b.y+=b.vy*dt}S.bits=S.bits.filter(b=>b.t>0);for(const k of['says','pops']){for(const q of S[k])q.t-=dt;S[k]=S[k].filter(q=>q.t>0)}
  if(S.horn>0)S.horn-=dt
  siren(S.wanted&&S.state=='play')}

/* ---------- sound ---------- */
let AC,OUT,sir;const audio=()=>{try{if(!AC){AC=new AudioContext;OUT=AC.createGain();OUT.connect(AC.destination)}AC.resume()}catch{}}
function beep(f,len,g,dist=0,wait=0){if(!AC||muted)return;const t=AC.currentTime+wait,a=AC.createGain();a.gain.value=0;a.gain.setValueAtTime(g/(1+dist/25),t);a.gain.setTargetAtTime(0,t+len*.7,.04);a.connect(OUT);for(const k of[1,1.26]){const o=AC.createOscillator();o.type='sawtooth';o.frequency.value=f*k;o.connect(a);o.start(t);o.stop(t+len+.2)}}
function noise(g,len=.3,cut=0){if(!AC||muted)return;const b=AC.createBuffer(1,AC.sampleRate*len,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(random()*2-1)*(1-i/d.length)**3;const s=AC.createBufferSource(),a=AC.createGain();a.gain.value=g;s.buffer=b;if(cut){const b=AC.createBiquadFilter();b.frequency.value=cut;a.gain.value=g*2.5;s.connect(b).connect(a).connect(OUT)}else s.connect(a).connect(OUT);s.start()}
function siren(on){if(!AC)return;if(on&&!sir){const o=AC.createOscillator(),l=AC.createOscillator(),lg=AC.createGain(),g=AC.createGain();o.type='triangle';o.frequency.value=850;l.frequency.value=.7;lg.gain.value=320;l.connect(lg).connect(o.frequency);o.connect(g).connect(OUT);o.start();l.start();sir={g,stop(){o.stop();l.stop()}}}
  if(!on&&sir){sir.stop();sir=null}if(sir)sir.g.gain.value=muted||paused?0:.04}

/* ---------- shared with city.js, which draws the 3D view ---------- */
const cam={h:0,sh:0}
const line=(e)=>{const p=new Path2D;for(const q of e.p)p.lineTo(...q);return p}
const prep=e=>e.mid??=line(e)
const SAY={wait:['Яваач дээ!','Аанай л түгжрэл…','Би хоцорлоо!','Ногоон асчихлаа!','Гэртээ харъя…','Алхсан бол хүрчихсэн','Бензин дуусах нь','Энэ зам уу, зогсоол уу?'],horn:['За за!','Чи өөрөө!','Хаашаа явах юм бэ?','Чихгүй биш ээ!','Тэвчээртэй бай!'],hit:['Миний Приус!','Хөөе!!!','Шинэхэн машин шүү!','Даатгалтай юу?','Ээж ээ!'],ped:['Ёооё!','Өө тэнгэр минь!','Нисч байна аа!'],cop:['Зогс!','Баруун тийшээ зогс!','Бичиг баримт!']}
const say=(o,k)=>{if(o&&(o.sayT||0)<S.t&&S.says.length<5){o.sayT=S.t+9;S.says.push({o,t:2.4,s:SAY[k][floor(random()*SAY[k].length)]})}}
const pop=(x,y,s,c)=>S.pops.push({x,y,s,c,t:.8,r:(random()-.5)*.5})
const route=()=>{const r=S.near,f=S.fs?S.fs.f:S.f?.[S.leg];if(!r||!f)return[];const h=r.dot>=0?1:-1,c=d=>cost(f,r.e,r.s,d),d=r.e.one?1:c(1)<c(-1)-40?1:c(-1)<c(1)-40?-1:h,p=follow(f,r.e,d,r.s,60);p.d=c(d);p.s=along(r.e,r.s,d);return p}
let path=[]
const rivers=MAP.river.map(q=>{const p=new Path2D;for(let i=0;i<q.length;i+=2)p.lineTo(q[i],q[i+1]);return p})

const mm=$('mini'),MX=mm.getContext('2d'),MS=.3,big=document.createElement('canvas');let mx0,my0
function drawMini(){const xs=N.map(n=>n[0]),ys=N.map(n=>n[1]);mx0=min(...xs);my0=min(...ys);big.width=(max(...xs)-mx0)*MS;big.height=(max(...ys)-my0)*MS;const g=big.getContext('2d');g.fillStyle='#d3ecac';g.fillRect(0,0,big.width,big.height);g.scale(MS,MS);g.translate(-mx0,-my0);g.lineCap='round';g.strokeStyle='#3fb6ea';g.lineWidth=40;for(const r of rivers)g.stroke(r)
  for(const c of[3,2,1,0])for(const e of E)if(e.c==c){prep(e);const L=jam(e);g.strokeStyle=c>2?'#fff':L>.82?'#8f1118':L>.6?'#e5342b':L>.35?'#f59a23':'#2fae5b';g.lineWidth=c>2?9:c>1?14:20;g.stroke(e.mid)}}
function mini(){const s=mm.clientWidth*2;if(!s)return;if(mm.width!=s)mm.width=mm.height=s;const k=s/900;MX.setTransform(1,0,0,1,0,0);MX.fillStyle='#d3ecac';MX.fillRect(0,0,s,s);MX.translate(s/2,s/2);MX.scale(k,k);MX.translate(-P.x,-P.y);MX.drawImage(big,mx0,my0,big.width/MS,big.height/MS)
  MX.strokeStyle='#1467e8';MX.lineWidth=10;MX.lineJoin='round';MX.beginPath();MX.moveTo(P.x,P.y);path.forEach((g,i)=>{const lo=i?0:path.s,hi=i==path.length-1?path.end??g.e.len:g.e.len,c=g.e.cum.map((c,k)=>[along(g.e,c,g.d),g.e.p[k]]);if(g.d<0)c.reverse();for(const[s,q]of c)if(s>=lo&&s<=hi)MX.lineTo(...q);const z=at(g.e,g.d,hi);MX.lineTo(z[0],z[1])});MX.stroke()
  const dot=(x,y,c,r)=>{const m=430/max(430,abs(x-P.x),abs(y-P.y));MX.fillStyle=c;MX.strokeStyle='#fff';MX.lineWidth=6;MX.beginPath();MX.arc(P.x+(x-P.x)*m,P.y+(y-P.y)*m,r,0,TAU);MX.fill();MX.stroke()}
  dot(nearFuel().rx,nearFuel().ry,'#2fae5b',15);const g=goalXY();if(g)dot(g[0],g[1],'#ffc62e',24);for(const r of S.rivals)if(!r.done)dot(r.x,r.y,r.col,17);for(const c of S.cops)dot(c.x,c.y,floor(S.t*6)%2?'#ff2030':'#2a62ff',18)
  MX.translate(P.x,P.y);MX.rotate(P.h);MX.fillStyle='#e2231a';MX.strokeStyle='#fff';MX.lineWidth=7;MX.beginPath();MX.moveTo(32,0);MX.lineTo(-20,20);MX.lineTo(-10,0);MX.lineTo(-20,-20);MX.closePath();MX.fill();MX.stroke()}
let hudT=0
function hud(dt){if((hudT-=dt)>0||S.state!='play'&&S.state!='jail')return;hudT=.1;path=route();const left=S.limit-max(0,S.t),leg=PLACES[mission.to[S.leg]];if(!leg)return
  $('gn').textContent=S.fs?S.fs.n:leg.n;const near_=S.fs?hypot(S.fs.rx-P.x,S.fs.ry-P.y):1e9,m=(near_<130?near_:path.d)/SC;$('gd').textContent=`${m>950?(m/1000).toFixed(1)+' км':Math.round(m/10)*10+' м'}${mission.race?` · ${1+S.place+S.rivals.filter(r=>!r.done&&left_(r)<path.d).length}-р байр`:S.near?.e.name?' · '+S.near.e.name:''}`
  $('clock').textContent=`${floor(left/60)}:${String(floor(left%60)).padStart(2,'0')}`;$('clock').className='sign'+(left<25?' low':'');$('bal').textContent=money(S.bal);$('fin').textContent=S.total?`Торгууль ${money(S.total)}`:'Торгуульгүй'
  $('kmh').textContent=Math.round(kmh(P.vf));$('speed').className='sign'+(kmh(P.vf)>LIMIT*1.1?' fast':'')
  navHud(m);lifeHud();mini()}
const left_=r=>{let d=-r.s;for(let i=r.i;i<r.path.length;i++)d+=i==r.path.length-1?r.path.end??r.path[i].e.len:r.path[i].e.len;return d}

/* ---------- input ---------- */
const MAPK={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right'}
addEventListener('keydown',e=>{const playing=S.state=='play';if(MAPK[e.code]){K[MAPK[e.code]]=1;if(playing)e.preventDefault()}else if(e.code=='Space'&&playing){e.preventDefault();if(!e.repeat)horn()}else if(e.code=='KeyM')muted=!muted;else if(e.code=='KeyP'&&playing){paused=!paused;msg(paused?'Түр зогссон. P дарж үргэлжлүүл':'Үргэлжиллээ')}})
addEventListener('keyup',e=>{if(MAPK[e.code])K[MAPK[e.code]]=0});addEventListener('blur',()=>{for(const k in K)K[k]=0})
for(const[id,k]of[['tl','left'],['tr','right'],['tb','down']]){const b=$(id);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);K[k]=1};b.onpointerup=b.onpointercancel=()=>K[k]=0}
$('th').onpointerdown=horn
$('list').innerHTML=MISSIONS.map((m,i)=>`<button data-i="${i}"><b>${m.t}</b>${m.p}<br>${money(m.pay)}</button>`).join('')
$('list').onclick=e=>{const b=e.target.closest('button');if(b){audio();start(MISSIONS[b.dataset.i])}}
$('when').onclick=()=>{nowMode=!nowMode;when()}
const when=()=>{$('when').setAttribute('aria-pressed',nowMode);$('when').textContent=nowMode?`Түгжрэл: УБ-ын одоогийн цагаар (${ubHour()} цаг)`:'Түгжрэл: даалгаврын цагаар'};when()
$('again').onclick=()=>start(mission);$('back').onclick=()=>{$('end').hidden=true;$('menu').hidden=false;S.state='menu'}

/* ---------- loop ---------- */
{const n=N[PLACES.dept.node];Object.assign(P,{x:n[0],y:n[1]+9,h:0})}let last=0
function frame(t){const dt=min(.033,(t-last)/1000||.016);last=t;if(!paused&&!document.hidden){step(dt);if(S.state=='menu'||S.state=='garage'){S.t+=dt;if(S.state=='menu')P.h+=dt*.03;traffic(dt,!S.cars.length);peds(dt)}}draw(dt);hud(dt);sounds(dt);requestAnimationFrame(frame)}
window.UB={S,P,K,E,N,MISSIONS,PLACES,start,step,route,at,laneOff,jam,light,fine,callCops,stops,endOf,nearRoad,horn,cams}
