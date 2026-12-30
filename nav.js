// Turn-by-turn directions: what the driver must do next, read from the route in `path`.
const heading=(g,s)=>{const q=at(g.e,g.d,s);return atan2(q[3],q[2])}
// up to two turns ahead: {a: angle, right is positive; m: metres to it; name}
function turns(p){const list=[];if(!p.length)return list
  if(S.near&&!S.near.e.one&&S.near.dot*p[0].d<-.3)return[{a:PI,m:0,name:''}]
  let d=(p.length>1?p[0].e.len:p.end??p[0].e.len)-p.s
  for(let i=1;i<p.length&&list.length<2;i++){const A=p[i-1],B=p[i],last=i==p.length-1,len=last?p.end??B.e.len:B.e.len
    // look a little past the corner, across very short links between the two carriageways
    let k=i,s=14;while(k<p.length-1&&s>p[k].e.len){s-=p[k].e.len;k++}
    const a=wrap(heading(p[k],min(s,p[k].e.len))-heading(A,A.e.len-8)),ways=out[endOf(A.e,A.d)].filter(o=>o.e!=A.e).length
    if(abs(a)>.6&&(ways>1||abs(a)>.9)){list.push({a,m:d/SC,name:p[k].e.name});while(i<k){d+=p[i].e.len;i++}}
    d+=i==p.length-1?p.end??p[i].e.len:p[i].e.len}
  return list}
const metres=m=>m>950?(m/1000).toFixed(1)+' км':Math.max(10,Math.round(m/10)*10)+' м'
const word=a=>abs(a)>2.4?'Буцаж эргэ':(a>0?'Баруун':'Зүүн')+' тийш эргэ'
const ARROW={up:'M32 58V14M14 30 32 10 50 30',right:'M18 58V34Q18 22 30 22H52M38 8 54 22 38 36',back:'M46 58V26Q46 10 32 10T18 26V50M6 38 18 54 30 38'}
let toldGoal=null
function navHud(m){const [a,b]=turns(path),el=$('turn'),near_=m<60,far=!a||a.m>600,k=near_||far?'up':abs(a.a)>2.4?'back':'right'
  $('ta').setAttribute('d',ARROW[k]);$('ts').style.transform=k=='right'&&a.a<0?'scaleX(-1)':''
  $('tm').textContent=near_?'Ирлээ':k=='up'?'Чигээрээ':a.m?metres(a.m):'Буцаж эргэ'
  $('tn').textContent=near_?mission.stop&&!S.fs?'Энд зогсоорой':'Яг урд чинь байна':a&&!a.m?'Буруу зүг рүү явж байна':k=='up'?metres(a?a.m:m)+' шулуун яв':word(a.a)+(a.name?` · ${a.name}`:'')+(b&&b.m-a.m<110?`, дараа нь ${b.a>0?'баруун':'зүүн'}`:'')
  el.classList.toggle('soon',k!='up'&&a.m<90)
  const g=S.fs||S.f[S.leg];if(g!=toldGoal){toldGoal=g;if(!S.fs)msg(`Очих газар: ${PLACES[mission.to[S.leg]].n}. Шар сумыг дага`)}}
// the point on the route about 24 units ahead, for the arrow over the car
function ahead(p,m=24){let s=p.s+m,i=0;while(i<p.length-1&&s>p[i].e.len){s-=p[i].e.len;i++}const g=p[i];if(!g)return null;if(i==p.length-1&&p.end!=null)s=min(s,p.end);return at(g.e,g.d,s)}
const goalXY=()=>S.fs?[S.fs.rx,S.fs.ry]:S.f?.[S.leg]&&[S.f[S.leg].x,S.f[S.leg].y]
