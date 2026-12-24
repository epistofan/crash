const fs=require('fs');const src=['phys.js','ai.js','peds.js','dolls.js'].map(f=>fs.readFileSync(__dirname+'/../'+f,'utf8')).join('\n');
const T=new Function(src+';return {makeCar,solid,stepWorld,EV,makePeds,stepPeds,makeAI,runRival,PERS,armOf,qrot,dot}')();const {solid}=T;
solid('box',34,0,1,7,0,0,3.2,3.2);solid('wedge',-6,24,6,3,0,0,0,2);solid('cyl',12,-19,.45,.45,0,0,4,4);solid('cyl',24,-24,.45,.45,0,0,4,4);
for(const [x,z,a,b] of [[0,-42,60,1],[0,42,60,1],[-60,0,1,42],[60,0,1,42]])solid('box',x,z,a,b,0,0,1.7,1.7);
const DT=1/120;let sum=[];
for(let run=0;run<12;run++){
 const G=[[-44,-2.7],[-44,0],[-44,2.7],[-51,-2.7],[-51,2.7]],K=[['muscle','devil'],['sedan','brawler'],['suv','heavy'],['muscle','ghoul'],['sedan','dandy']];
 const me=T.makeCar('muscle',0,[-51,0,0]);const F=[me];me.pers=T.PERS.dandy;K.forEach(([k,p],i)=>{const c=T.makeCar(k,i+1,[G[i][0],0,G[i][1]]);c.pers=T.PERS[p];F.push(c)});
 F.forEach(c=>{c.sim=c.driver=c.sturdy=true;c.ai=T.makeAI();c.ai.mode='launch';c.ai.t=1.8+Math.random()*.8;c.ai.sw=(c.p[2]&&Math.random()<.9?-Math.sign(c.p[2]):Math.random()<.5?-1:1)*c.pers.sw;c.v[0]=2+Math.random()*4});
 const P=[[4.2,24,1.57],[6.6,24,1.57],[9,24,1.57],[2,-14,.5],[22,14,-2.2],[-14,-10,1.1]].map(([x,z,y],i)=>T.makeCar('sedan',10+i,[x,0,z],y));const cars=[...F,...P],peds=T.makePeds(70,me.p);
 let first=0,c10=0,big10=0,tot=0,ms=0,mx=0,deaths=[],n=0,kills=0,spread=0;
 for(let t=0;t<120*120;t++){const s=t*DT,a=performance.now();
  F.forEach((c,i)=>{c.hp=c.health;if((t+i)%4==0){if(c.health>0)T.runRival(c,F,me,peds,cars.filter(o=>!o.driver||o.health<=0),DT*4);else{c.in.thr=0;c.driver=false}}});
  T.EV.length=0;T.stepWorld(cars,DT);
  for(const e of T.EV)if(e.t=='crash'&&e.c.sturdy){e.c.arm=T.armOf(e,true);e.c.armT=.35;if(e.foe&&e.foe.sturdy&&e.c.id<e.foe.id&&e.bang>2){if(!first)first=s;tot++;if(s<10){c10++;if(e.bang>6)big10++}}}
  for(const c of F){if((c.armT=(c.armT||0)-DT)>0&&c.health<c.hp)c.health=Math.max(0,c.hp-(c.hp-c.health)*(1-c.arm));if(c.hp>0&&c.health<=0)deaths.push(s|0)}
  T.stepPeds(peds,cars,me,DT,()=>kills++,()=>{});
  const e=performance.now()-a;ms+=e;n++;mx=Math.max(mx,e);if(F.some(c=>c.p.some(isNaN)))throw 'nan'}
 console.log('first',first.toFixed(1),'hits<10s',c10,'hard',big10,'total90',tot,'deaths',deaths.join(),'zombies',kills,'ms',(ms/n).toFixed(2),'max',mx.toFixed(1))}
