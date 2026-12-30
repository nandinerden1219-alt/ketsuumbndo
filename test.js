// Self-check. In the running page's console: (await import('./test.js')).default()
// A law-abiding autopilot drives every mission; then the fine, chase and jail rules are forced.
const {S,P,K,E,N,MISSIONS,start,step,route,at,light,stops,callCops,fine,horn,CARS,GAR,STN,buyCar,anger,findFuel,loadCar}=window.UB
const ok=(c,m)=>{if(!c)throw Error('FAIL '+m)}
let lane=0
// the player's own savings and cars are put back after every run
const guard=fn=>(...a)=>{const old=['ub-bal','ub-car'].map(k=>[k,localStorage.getItem(k)]),bal=S.bal;try{return fn(...a)}finally{for(const[k,v]of old)v==null?localStorage.removeItem(k):localStorage.setItem(k,v);S.bal=bal;for(const k in K)K[k]=0;loadCar()}}
export function pilot(vcap){P.fuel=P.tank;if(S.foe?.k=='fight'&&Math.random()<.15)horn();const r=route();if(!r.length)return
  const pt=a=>{let s=r.s+a,i=0;while(i<r.length-1&&s>r[i].e.len){s-=r[i].e.len;i++}const g=r[i],q=at(g.e,g.d,s),o=Math.max(g.e.one?-g.e.hw+1.5:1.3,Math.min(g.e.hw-1.5,lane));return[q[0]-q[3]*o,q[1]+q[2]*o,q[2],q[3]]}
  // weave like a person: pick the clearest line across our side of the road
  const g0=r[0],q0=at(g0.e,g0.d,r.s),my=(P.y-q0[1])*q0[2]-(P.x-q0[0])*q0[3];P.think=(P.think||0)-1
  if(P.think<=0){P.think=10;let b=-1e9;const lo=g0.e.one?-g0.e.hw+1.5:1.3;for(let o=lo;o<=g0.e.hw-1.4;o+=.9){let m=34;for(const k of[...S.cars,...S.rivals]){const dx=k.x-P.x,dy=k.y-P.y,f=dx*q0[2]+dy*q0[3],l=my+dy*q0[2]-dx*q0[3];if(f>-1&&f<34&&Math.abs(l-o)<(k.w+P.w)/2+.25)m=Math.min(m,Math.max(0,f-5)+(k.v||0)*.8)}
    const v=m-Math.abs(o-my)*1.3;if(v>b){b=v;lane=o}}}
  const L=pt(5+Math.abs(P.vf)*.55),c=Math.cos(P.h),s=Math.sin(P.h);let a=Math.atan2(L[1]-P.y,L[0]-P.x)-P.h;a=Math.atan2(Math.sin(a),Math.cos(a))
  K.left=a<-.05;K.right=a>.05;const far=pt(20);let vt=Math.min(vcap,Math.abs(a)>.35?7:99,far[2]*c+far[3]*s<.7?7:99)
  for(const o of[...S.cars,...S.peds,...S.rivals]){const dx=o.x-P.x,dy=o.y-P.y,f=dx*c+dy*s,l=Math.abs(dy*c-dx*s);if(f>0&&f<26&&l<(o.len?(P.wait>120?1.55:1.9):2.6)&&!o.hit)vt=Math.min(vt,Math.max(0,(f-(o.len||1)/2-3.6)*.9))}
  const g=r[0],rem=g.e.len-r.s-4;if(stops(g.e,g.d)&&rem>0){const q=at(g.e,g.d,g.e.len);if(light(q[2],q[3])!='g')vt=Math.min(vt,Math.max(0,(rem-3)*.8))}
  if(S.atStop)vt=0
  P.wait=Math.abs(P.vf)<.4?(P.wait||0)+1:Math.max(0,(P.wait||0)-1);if(P.wait>8)horn();K.up=P.vf<vt-.3;K.down=P.vf>vt+.8&&P.vf>.2}
export const drive=guard(function(i,vcap=12,ms=9000){S.bal=1e8;start(MISSIONS[i]);const t0=performance.now(),dt=1/40;let n=0;while(S.state!='end'&&performance.now()-t0<ms){pilot(vcap);step(dt);n++}
  for(const k in K)K[k]=0;S.bal=1e6;return{i,state:S.state,t:+S.t.toFixed(0),limit:S.limit,place:S.place,leg:S.leg,at:[P.x|0,P.y|0],fines:JSON.stringify(S.fines),msStep:+((performance.now()-t0)/n).toFixed(2),cars:S.cars.length}})
export default guard(function(){
  ok(!matchMedia('(pointer:coarse)').matches,'run this with a mouse: on touch screens the car drives by itself')
  for(const k in K)K[k]=0;S.bal=1e6;P.fuel=P.tank;start(MISSIONS[0]);S.t=1;const key=(t,c)=>dispatchEvent(new KeyboardEvent(t,{code:c}));key('keydown','KeyW');for(let i=0;i<40;i++)step(1/60);key('keyup','KeyW');ok(P.vf>4,'W drives');key('keydown','ArrowDown');for(let i=0;i<20;i++)step(1/60);key('keyup','ArrowDown');ok(P.vf<4,'down brakes')
  S.bal=1e6;start(MISSIONS[0]);S.t=1;const b=S.bal;fine('Улаан гэрлээр орсон',100000,3);fine('Улаан гэрлээр орсон',100000,3);ok(S.bal==b-100000,'one fine per cooldown')
  callCops();ok(S.cops.length==2,'two police cars');let n=0;while(S.state=='play'&&n++<4000)step(1/60);ok(S.state=='jail','standing still gets you jailed');ok(S.fines['Хүн мөргөсөн'][0]==1,'jail fine')
  const T=S.t;while(S.state=='jail')step(1/60);ok(S.state=='play'&&S.t-T>11,'released after 12 s and the clock kept running')
  S.t=S.limit+1;step(1/60);ok(S.state=='end','late means failed')
  start(MISSIONS[0]);S.t=1;fine('x',1e12);ok(S.state=='end'&&S.bal==1e6,'broke: licence lost, money reset')
  start(MISSIONS[3]);S.t=1;for(const r of S.rivals){r.i=r.path.length-1;r.s=r.path[r.i].e.len+1}step(1/60);ok(S.place==3&&S.rivals.every(r=>r.done&&r.x>1e5),'finished rivals leave the road')
  // every stop of every mission is reachable, announces itself, and crashes cut the pay where they should
  for(const m of MISSIONS){ok((m.got||[]).length==m.to.length-1,m.t+': one message per stop');S.bal=1e6;start(m);S.t=1;ok(S.limit>60&&S.limit<1000,m.t+': limit '+S.limit);const crash=m.cut?2:0;for(let i=0;i<crash;i++)fine('Машин мөргөсөн',50000,-1)
    for(let i=0;i<m.to.length;i++){const g=S.f[i];P.x=g.x;P.y=g.y;P.vf=m.stop?10:0;P.vl=0;S.cars=[];S.peds=[];step(1/60)
      if(m.stop){ok(S.leg==i,m.t+': driving past does not count');K.down=1;for(let n=0;n<150&&S.leg==i&&S.state=='play';n++){S.cars=[];S.peds=[];step(1/60)}K.down=0;ok(S.leg==i+1,m.t+': holding the brake completes stop '+i)}}
    ok(S.state=='end',m.t+': ends at the last stop');ok(Math.abs(S.bal-(1e6-S.total+m.pay*(1-crash*(m.cut||0))))<1,m.t+': pay '+S.bal)}
  const run=(n,f)=>{for(let i=0;i<n;i++){S.peds=[];if(f)f();step(1/60)}}
  for(let i=0;i<4;i++)start(MISSIONS[0]);ok(S.cars.length>60,'streets stay full after restarts: '+S.cars.length)
  // garage
  GAR.own=[0];GAR.cur=0;S.bal=1e6;ok(!buyCar(1)&&S.bal==1e6&&GAR.own.length==1,'cannot buy without the money');S.bal=1e7;ok(buyCar(5)&&S.bal==1e7-CARS[5].price&&P.vmax==CARS[5].vmax,'buying takes the price and changes the car');buyCar(0);const b2=S.bal;buyCar(5);ok(S.bal==b2,'an owned car is free to take');loadCar();ok(GAR.own.includes(5)&&GAR.cur==5,'cars survive a reload')
  localStorage.setItem('ub-car','{"own":[99,"x"],"cur":7,"fuel":-5}');loadCar();ok(GAR.own.join()=='0'&&GAR.cur==0&&P.fuel==P.tank/2,'a broken save falls back to the first car')
  // petrol: runs out, a canister comes, a station queues, fills and charges
  start(MISSIONS[0]);S.t=1;P.fuel=.001;P.vf=10;K.up=1;S.bal=1e6;run(60,()=>{S.cars=[]});ok(P.fuel==0,'the tank runs dry');const v0=P.vf;run(120,()=>{S.cars=[]});ok(P.vf<v0,'no petrol, no drive');K.up=0;run(900,()=>{S.cars=[]});ok(P.fuel>0&&S.bal<=1e6-60000,'the canister arrives and costs money')
  for(const st of STN){start(MISSIONS[0]);S.t=1;P.x=st.rx;P.y=st.ry;P.vf=0;P.fuel=5;S.bal=1e6;run(1,()=>{S.cars=[]});ok(S.q&&!S.q.done,st.n+': queue starts');let n=0;while(!S.q?.done&&n++<3000)run(1,()=>{S.cars=[]});ok(S.q?.done,st.n+': still at the pump, state '+S.state+' '+Math.hypot(P.x-st.rx,P.y-st.ry));ok(P.fuel>P.tank-.1,st.n+': full tank');ok(Math.abs(1e6-S.bal-(P.tank-5)*2600)<3000,st.n+': price '+(1e6-S.bal))}
  start(MISSIONS[0]);S.t=1;P.x=STN[0].rx;P.y=STN[0].ry;P.fuel=5;S.bal=26000;run(1500,()=>{S.cars=[]});ok(S.bal>=0&&P.fuel<16,'no more petrol than you can pay for')
  start(MISSIONS[0]);S.t=1;findFuel();ok(S.fs&&route().length&&route().at(-1),'GPS leads to a station');findFuel();ok(!S.fs,'and back')
  // the angry driver: shove, pay or run
  const crash=()=>{start(MISSIONS[0]);S.t=1;S.bal=1e6;P.fuel=P.tank;const c=S.cars[0];S.cars=[c];c.x=P.x+5;c.y=P.y;c.kx=c.ky=0;let n=0;while(!anger(c)&&n++<99);ok(S.foe,'a driver gets out');return c}
  const hold=c=>()=>{S.cars=[c]};let c=crash();n=0;while(S.foe&&S.foe.k!='fight'&&n++<900)run(1,hold(c));ok(S.foe?.k=='fight','they reach a standing car');n=0;while(S.foe?.k=='fight'&&n++<600)run(1,hold(c));ok(S.bal==9e5,'doing nothing costs 100 000')
  c=crash();n=0;while(S.foe.k!='fight'&&n++<900)run(1,hold(c));for(let i=0;i<9;i++){horn();run(4,hold(c))}ok(S.foe?.k=='down'&&S.bal==1e6,'shoving wins');n=0;while(S.foe&&n++<3000)run(1,hold(c));ok(!S.foe,'they go back to their car')
  c=crash();run(1);P.x+=60;P.vf=20;n=0;while(S.foe&&S.foe.k!='back'&&n++<900){P.vf=20;run(1,hold(c))}ok(S.bal==1e6,'driving off costs nothing')
  return'ok'})
// Longer balance run: no time limit, reports how long each mission takes and where the route jumped.
export const balance=guard(function(i,v,cap=700){S.bal=1e8;start(MISSIONS[i]);const lim=S.limit;S.limit=cap;let n=0,pd=0,pn='';const jumps=[],riv={},slow={};while(S.state!='end'&&n++<40*cap){pilot(v);step(1/40);const d=route().d;if(n>5&&d>pd+40)jumps.push(`${S.t|0}s ${pd|0}>${d|0} ${pn}>${S.near.e.name}`);pd=d;pn=S.near.e.name;for(const r of S.rivals)if(r.done&&!riv[r.name])riv[r.name]=S.t|0
    if(Math.abs(P.vf)<.5&&S.t>0){const k=(P.x/20|0)*20+','+(P.y/20|0)*20;slow[k]=(slow[k]||0)+1/40}}
  for(const k in K)K[k]=0;S.bal=1e6;return JSON.stringify({m:MISSIONS[i].t,v,t:S.t|0,lim,left:pd|0,leg:S.leg,jumps,riv,slow:Object.entries(slow).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,v])=>k+':'+(v|0)),f:Object.entries(S.fines).map(([k,v])=>k+v[0]).join()})})
