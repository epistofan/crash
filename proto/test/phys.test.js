const fs=require('fs');const src=fs.readFileSync(__dirname+'/../phys.js','utf8');
const T=new Function(src+';return {makeCar,solids,solid,stepWorld,KINDS,setT:v=>simT=v,EV,qrot,hypot}')();
const ref=fs.readFileSync(__dirname+'/ref.txt','utf8').trim().split('\n').map(l=>l.split(' '));
const R={},D={};for(const r of ref){if(r[0]=='D')D[r[1]]=r.slice(2).map(Number);else R[r.slice(0,3).join()]=r.slice(3).map(Number)}
const cols=['x','y','z','vx','vy','vz','up','bend','health'];
for(let sc=0;sc<8;sc++){T.solids.length=0;T.setT(0);let cars=[],N=240;const mk=(k,i,p,y,v,g)=>{const c=T.makeCar(k,i,p,y,v,g);c.sim=true;c.driver=true;c.gear=3;cars.push(c);return c};
 if(sc<3){T.solid('box',10,0,1,8,0,0,3,3);mk('muscle',0,[5,0,.2],0,[10,20,30][sc],7)}
 if(sc==3){mk('muscle',0,[-6,0,0],0,20,7);mk('sedan',1,[0,0,.4],Math.PI/2,0,8).in.hand=true}
 if(sc==4)mk('muscle',0,[0,3,0],0,12,7);
 if(sc==5){T.solid('cyl',9,.3,.45,.45,0,0,4,4);mk('muscle',0,[3,0,0],0,22,9)}
 if(sc==6){N=600;T.solid('wedge',40,0,6,4,0,0,0,2.2);const c=mk('muscle',0,[0,0,0],0,0,9);c.in.thr=1;c.gear=1}
 if(sc==7){N=480;mk('muscle',0,[0,0,0],0,25,9).in.thr=.6}
 const worst=cols.map(()=>[0,0]);let br='ok';const t0=performance.now();
 for(let t=0;t<N;t++){if(sc==7){cars[0].in.steer=t>60&&t<300?1:0;cars[0].in.hand=t>120&&t<200}
  T.stepWorld(cars,1/120);
  if(t%12==11)for(const c of cars){let S=0;for(let i=0;i<252;i+=3)S+=Math.hypot(c.d[i],c.d[i+1],c.d[i+2]);const o=[...c.p,...c.v,T.qrot(c.q,[0,1,0])[1],S,c.health],r=R[[sc,t,c.id]];
   o.forEach((v,i)=>{const e=Math.abs(v-r[i]);if(e>worst[i][0])worst[i]=[e,t]});if((c.broken>>>0)!=r[9])br='diff@'+t+' '+c.id+' '+c.broken+' vs '+r[9]}}
 const ms=(performance.now()-t0)/N;let nd=0;cars[0].d.forEach((v,i)=>nd=Math.max(nd,Math.abs(v-D[sc][i])));
 console.log(sc,br,'node',nd.toFixed(4),ms.toFixed(3)+'ms/step',worst.map((w,i)=>cols[i]+'='+w[0].toFixed(4)+'@'+w[1]).join(' '))}
