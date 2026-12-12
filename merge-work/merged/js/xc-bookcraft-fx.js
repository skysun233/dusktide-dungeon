'use strict';
(() => {
const tau=2*Math.PI, cap=t=>Math.max(0,Math.min(1,t)), ease=t=>{t=cap(t);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const path=(c,...xy)=>{c.beginPath();c.moveTo(xy[0],xy[1]);for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);c.stroke();};
const oval=(c,x,y,rx,ry,fill=false,a=0,b=tau)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,a,b);if(fill)c.fill();else c.stroke();};
const rect=(c,x,y,w,h,ink)=>{c.fillStyle=ink;c.fillRect(Math.round(x),Math.round(y),w,h);};
const wing=(c,x,y,w,ink)=>{
  style(c,ink,1.2);
  for(const d of [-1,1]){
    const z=w*d;path(c,x,y+3,x+z*.35,y-5,x+z*.84,y-12,x+z,y-7,x+z*.74,y+1,x+z*.47,y-2,x+z*.19,y+7);
  }
};
const style=(c,ink,w=1)=>{c.strokeStyle=ink;c.lineWidth=w;};
const corner=(c,x,y,w,h,k=4)=>{
  for(const i of [-1,1])for(const j of [-1,1])path(c,x+i*(w-k),y+j*h,x+i*w,y+j*h,x+i*w,y+j*(h-k));
};
const paper=(c,x,y,a=0,k=1,ink='#f6d8a0')=>{
  c.save();c.translate(x,y);c.rotate(a);c.scale(k,k);c.fillStyle='#252238';style(c,ink);
  c.beginPath();c.moveTo(-5,-7);c.lineTo(3,-7);c.lineTo(5,-4);c.lineTo(5,7);c.lineTo(-5,7);c.closePath();c.fill();c.stroke();
  path(c,-3,-2,3,-2);path(c,-3,1,1,1);path(c,-3,4,3,4);c.restore();
};
const splitBook=(c,x,y,t,ink)=>{
  c.save();c.translate(x,y);const w=3+10*ease(t);style(c,ink,1.3);c.fillStyle='#222441';
  c.beginPath();c.moveTo(0,-5);c.lineTo(-w,-10);c.lineTo(-w,2);c.lineTo(0,7);c.lineTo(w,2);c.lineTo(w,-10);c.closePath();c.fill();c.stroke();
  path(c,0,-5,0,7);for(const side of [-1,1]){path(c,side*w*.29,-3,side*w*.82,-6);path(c,side*w*.29,1,side*w*.82,-2);}c.restore();
};
const ribbon=(c,a,b,t,ink,drop=-18)=>{
  c.save();style(c,ink,1);c.setLineDash([2,4]);c.beginPath();c.moveTo(a.x,a.y);c.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2+drop,b.x,b.y);c.stroke();c.setLineDash([]);
  for(let i=0;i<3;i++){
    const u=(t+i*.23)%1,x=mix(a.x,b.x,u),y=mix(a.y,b.y,u)+2*drop*u*(1-u);
    rect(c,x-1,y-1,i===0?3:2,2,ink);
  }
  c.restore();
};
function scan(c,z,time){
  const t=cap((time-z.start)/(z.end-z.start)),r=z.r;
  c.save();c.translate(z.q.x,z.q.y);
  c.fillStyle=z.weapon?'#28546549':'#194f552f';oval(c,0,0,r,r,true);
  style(c,z.weapon?'#a9fff0':'#75dacc',1.15);oval(c,0,0,r,r);
  c.globalAlpha=.48;style(c,'#94d8cd',.75);c.setLineDash([2,4]);oval(c,0,0,r-5,r-5);c.setLineDash([]);
  c.save();c.beginPath();c.arc(0,0,r-2,0,tau);c.clip();
  const y=mix(-r,r,t);
  rect(c,-r,y-8,r*2,8,'#98fbe827');style(c,'#a6ffe8',1.3);path(c,-r,y,r,y);
  for(let i=1;i<4;i++){const k=(i-2)*r*.42;style(c,'#a6ffe85c',.6);path(c,k,-r,k,r);}
  c.restore();c.globalAlpha=.98;style(c,'#cefff0',2);
  oval(c,0,0,r,r,false,-Math.PI/2,-Math.PI/2+tau*(1-t));
  const k=1-ease(t);
  style(c,'#afffee',1.1);corner(c,0,0,12+r*.31*k,8+r*.29*k,5);
  for(const side of [-1,1]){
    const a=side*(r-9), d=side*(4+5*k);
    path(c,a,-4,a-d,-4,a-d,4,a,4);
  }
  c.restore();
}
function capture(c,z,time){
  const t=cap((time-z.start)/(z.until-z.start)), u=ease(t);
  c.save();c.globalAlpha=(1-t)*.84;
  const from={x:z.from.x,y:z.from.y-9},to={x:z.b.x,y:z.b.y-13};
  ribbon(c,from,to,t,'#9efde9',-29);
  const x=mix(from.x,to.x,u),y=mix(from.y,to.y,u)-26*Math.sin(Math.PI*u);
  paper(c,x,y,-.27+u*.58,1.04,'#b7fff2');
  if(z.sprite){
    c.save();c.translate(x,y-5);c.scale(.65,.65);
    G.drawSpr(c,z.sprite,0,0,{alpha:1-t*.75});c.restore();
  }
  c.restore();
}
function print(c,f,q,time){
  const t=cap((time-f.start)/Math.max(.01,f.charge)), late=Math.max(0,time-f.start-f.charge);
  c.save();c.translate(q.x,q.y-12);c.globalAlpha=1-cap(late/.38);
  const a=f.a;
  style(c,'#93eee1',1);corner(c,0,0,17,11);
  c.save();c.rotate(a);
  const sp=f.weapon?.sprite;
  if(sp?.rows||sp?.kind==='atlas')G.drawSpr(c,sp,0,0,{held:true,alpha:(.38+t*.62)*(1-cap(late/.38))});
  else splitBook(c,0,0,t,'#b5fae9');
  c.restore();
  c.globalAlpha*=.86;style(c,'#caffed',1.15);path(c,-16,-9+18*t,16,-9+18*t);
  if(late>0){
    style(c,'#f1fffa',1.5);
    for(const side of [-1,1])path(c,side*18,-4,side*(19+late*20),-7,side*(22+late*20),-7);
  }
  c.restore();
}
function blank(c,f,time){
  const t=cap((time-f.start)/(f.until-f.start));
  c.save();c.globalAlpha=(1-t)*.83;style(c,'#95adaf',1);
  const r=f.r*(1-ease(t)*.86);
  c.setLineDash([3,5]);oval(c,f.q.x,f.q.y,r,r);c.setLineDash([]);
  paper(c,f.q.x,f.q.y-4-t*7,-t*.7,1-t*.6,'#bfd5cb');
  c.restore();
}
function summon(c,z,time){
  const p=cap((time-z.start)/(z.land-z.start)), out=cap((time-(z.landedAt??z.land))/.42);
  c.save();c.globalAlpha=(1-out)*.93;
  const b={x:z.b.x,y:z.b.y-13},q=z.q, ink=z.ranged?'#dec8ff':'#f5d0a0';
  ribbon(c,b,q,p,ink,-24);splitBook(c,b.x,b.y,p,ink);
  c.translate(q.x,q.y);style(c,ink,1.35);
  const w=8+12*ease(p)+out*12,h=4+4*p;
  oval(c,0,0,w,h);c.setLineDash([3,3]);oval(c,0,0,w+4,h+3);c.setLineDash([]);
  const top=-30*ease(p)+8*out;
  path(c,-w*.68,0,-w*.40,top,0,top-4,w*.40,top,w*.68,0);
  for(const side of [-1,1])paper(c,side*(w+3),-7-out*7,side*.25,.65,ink);
  if(z.ranged){path(c,-6,-12,5,-12,1,-16);path(c,5,-12,1,-8);}
  else{path(c,-5,-16,5,-16,4,-9,0,-6,-4,-9,-5,-16);}
  c.restore();
}
function phase(c,s,time,actors,star){
  const e=s.prepare;
  if(e?.kind!=='phase')return;
  const t=cap((time-e.until+.95)/.95);if(!t)return;
  c.save();c.globalAlpha=t*.87;
  for(const p of actors)if(!p.dead){
    const a={x:p.x,y:p.y-6},b={x:star.x,y:star.y-16};
    const ink='#a6e6ff';ribbon(c,a,b,t,ink,-23);
    const w=13+6*(1-t),h=16+6*(1-t),y=a.y-h+2*h*t;
    style(c,ink);corner(c,a.x,a.y,w,h,5);
    c.save();c.beginPath();c.rect(a.x-w,a.y-h,w*2,h*2);c.clip();
    for(let j=0;j<5;j++){
      const z=a.y-h+j*h*.42;
      if(z<y)rect(c,a.x-w+2,z,w*(j%2?1.40:1.67),1,'#9de9ff5c');
    }
    rect(c,a.x-w,y-3,w*2,6,'#9eeaff37');
    style(c,'#e0fbff',1.55);path(c,a.x-w,y,a.x+w,y);
    c.restore();
  }
  splitBook(c,star.x,star.y-17,t,'#bde3ff');c.restore();
}
function echo(c,e,time){
  const t=ease((time-e.xcPrintAt)/.49), a=1-t;
  c.save();c.globalAlpha=.37+a*.43;style(c,'#9ee3ff',1);oval(c,e.x,e.y+3,9+a*6,3+a*2);
  if(a>.01){
    const y=e.y+6-24*t;
    corner(c,e.x,e.y-5,12,13);path(c,e.x-11,y,e.x+11,y);
    for(const side of [-1,1])paper(c,e.x+side*(10+14*a),e.y-8-7*a,side*.6,.5,'#abdfff');
  }
  c.restore();return t;
}
function mantle(c,b,time){
  if(b.dead||b.status?.freeze?.t>0)return;
  const m=b.def.xc, cast=b.xcVisualCast, now=time-(cast?.start??time);
  const rest=cast&&G.xcVisuals.describe(cast,time)?cap((cast.until-time)/.35):0;
  if(m==='dragon'){
    const v=b.xcTravel, t=v?cap((time-v.start)/(v.end-v.start)):0;
    if(!v&&!rest)return;
    const facing=v?.a??b.heading??0, lift=b.form?17:9;
    const flap=b.form?(v?Math.sin(t*Math.PI):Math.sin(now*5)*.24+.26):0;
    c.save();c.translate(b.x,b.y-lift);c.rotate(facing*.22);
    c.globalAlpha=v?.24+.45*Math.sin(t*Math.PI):rest*.36;
    for(const side of [-1,1]){
      const w=(b.form?23:13)+flap*12, z=side*w, tip=-8-flap*8;
      style(c,side>0?'#c7b7f1':'#eef1ff',1.2);
      path(c,0,5,z*.35,-4,z*.85,tip-2,z,tip,z*.67,0,z*.42,-1,z*.22,6);
      style(c,'#c9e6ff',.7);path(c,z*.85,tip-2,z*.46,0,z*.26,6);
    }
    c.restore();
  }else if(m==='book'&&rest>0){
    const angle=cast?.a??0, center={x:b.x,y:b.y-13};
    c.save();c.globalAlpha=rest*.62;
    const near=cast.events?.find(e=>e.obj.source&&!e.obj.source.dead&&e.obj.boss===b)?.obj.source;
    if(near)ribbon(c,center,{x:near.x,y:near.y-6},now*2%1,'#e8bd89',-15);
    for(let i=0;i<3;i++){
      const a=angle+now*.87+i*tau/3;
      paper(c,center.x+Math.cos(a)*22,center.y+Math.sin(a)*7,.38*Math.sin(a),.51+.13*Math.sin(a));
    }
    c.restore();
  }
}
function legacy(c,f,time){
  const t=cap((time-f.start)/(f.until-f.start)), u=ease((time-f.go)/f.span);
  const isDragon=f.b.def.xc==='dragon', ink=isDragon?'#f1c788':'#d2c7ff';
  const from={x:f.q.x,y:f.q.y-11},to={x:f.b.x,y:f.b.y-14}, x=mix(from.x,to.x,u),y=mix(from.y,to.y,u)-20*Math.sin(u*Math.PI);
  c.save();c.globalAlpha=.94*(1-ease((t-.67)/.33));
  if(u<1)ribbon(c,from,to,t,ink,-32);
  if(isDragon)splitBook(c,x,y,Math.sin(t*Math.PI*.8),ink);
  else wing(c,x,y,10+6*Math.sin(t*Math.PI),ink);
  if(u>.60){
    const settle=ease((u-.60)/.40);
    style(c,ink);oval(c,to.x,to.y+15,12+12*settle,4+2*settle);
    if(isDragon){
      for(const side of [-1,1]){
        const dx=side*(17+10*settle);
        paper(c,to.x+dx,to.y+2-9*settle,side*(.38+.24*settle),.5+.25*settle,ink);
        path(c,to.x+side*5,to.y+12,to.x+dx,to.y+7,to.x+dx,to.y-2);
      }
    }else{
      wing(c,to.x,to.y-4,12+13*settle,ink);
      style(c,'#ffe7bc',.8);
      for(const side of [-1,1])path(c,to.x+side*7,to.y+7,to.x+side*(10+9*settle),to.y+2,to.x+side*(14+12*settle),to.y+3);
    }
  }
  c.restore();
}
G.xcBookcraft={ease,scan,capture,print,blank,summon,phase,echo,mantle,legacy};
})();
