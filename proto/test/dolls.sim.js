const fs=require('fs');const src=['phys.js','ai.js','peds.js','dolls.js'].map(f=>fs.readFileSync(__dirname+'/../'+f,'utf8')).join('\n');
const T=new Function(src+';return {makeCar,solid,stepWorld,EV,makePeds,stepPeds,DLINK,inside,toLocal,pose,DP}')();
T.solid('box',34,0,1,7,0,0,3.2,3.2);
for(const V of [7,10,14,18,24,30,44])for(const off of [0,.7]){const c=T.makeCar('muscle',0,[-6,0,0],0,V);c.sim=c.driver=c.sturdy=true;const ped=T.makePeds(1,[0,0,99])[0];Object.assign(ped,{x:0,z:off,a:3.1,state:'walk'});
 let H=0,deep=0,str=0,again=0,slept=-1,vm=0;const tr=[];for(let t=0;t<120*9;t++){c.in.brk=t>40?1:0;T.stepWorld([c],1/120);T.stepPeds([ped],[c],c,1/120,()=>{},()=>again++);const d=ped.doll;if(!d)continue;
  T.pose(c);let y=d.p[7];H=Math.max(H,y);for(let i=0;i<T.DP;i++){const o=T.inside(c,T.toLocal(c,[d.p[i*3],d.p[i*3+1],d.p[i*3+2]]),[0,0,0],0,false,0,0);if(o)deep=Math.max(deep,o.depth)}
  for(const [a,b,l,k] of T.DLINK)if(k==1)str=Math.max(str,Math.abs(Math.hypot(d.p[a]-d.p[b],d.p[a+1]-d.p[b+1],d.p[a+2]-d.p[b+2])/l-1));if(d.sleep&&slept<0)slept=t/120;if(t%12==0&&t<200)tr.push(d.p[6].toFixed(1)+'/'+y.toFixed(1))}
 console.log('v',V,'off',off,'maxH',H.toFixed(2),'deep',deep.toFixed(2),'stretch',str.toFixed(2),'sleep',slept.toFixed(1),'end',ped.x.toFixed(1),'car',c.p[0].toFixed(1),'again',again,tr.slice(0,14).join(' '))}
// 32 тела разом
{const c=T.makeCar('muscle',0,[-30,0,0],0,18);c.sim=c.driver=true;const P=T.makePeds(32,[0,0,99]);P.forEach((p,i)=>Object.assign(p,{x:-24+i%8,z:-1+(i>>3)*.6,a:3,state:'walk'}));let ms=0,n=0,mx=0;for(let t=0;t<480;t++){T.stepWorld([c],1/120);const a=performance.now();T.stepPeds(P,[c],c,1/120,()=>{},()=>{});const e=performance.now()-a;if(t>30){ms+=e;n++;mx=Math.max(mx,P.filter(p=>p.doll&&!p.doll.sleep).length)}}console.log('awake max',mx,(ms/n).toFixed(3)+'ms/step')}
