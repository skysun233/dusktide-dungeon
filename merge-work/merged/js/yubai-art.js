'use strict';
(() => {
const tau=2*Math.PI, cap=t=>Math.max(0,Math.min(1,t)), ease=t=>{t=cap(t);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const path=(c,...xy)=>{c.beginPath();c.moveTo(xy[0],xy[1]);for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);c.stroke();};
const oval=(c,x,y,rx,ry,fill=false,a=0,b=tau)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,a,b);if(fill)c.fill();else c.stroke();};
const rect=(c,x,y,w,h,ink)=>{c.fillStyle=ink;c.fillRect(Math.round(x),Math.round(y),w,h);};
const style=(c,ink,w=1)=>{c.strokeStyle=ink;c.lineWidth=w;};
const paper=(c,x,y,a=0,k=1,ink='#f6d8a0')=>{
  c.save();c.translate(x,y);c.rotate(a);c.scale(k,k);c.fillStyle='#252238';style(c,ink);
  c.beginPath();c.moveTo(-5,-7);c.lineTo(3,-7);c.lineTo(5,-4);c.lineTo(5,7);c.lineTo(-5,7);c.closePath();c.fill();c.stroke();
  path(c,-3,-2,3,-2);path(c,-3,1,1,1);path(c,-3,4,3,4);c.restore();
};
const ribbon=(c,a,b,t,ink,drop=-18)=>{
  c.save();style(c,ink,1);c.setLineDash([2,4]);c.beginPath();c.moveTo(a.x,a.y);c.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2+drop,b.x,b.y);c.stroke();c.setLineDash([]);
  for(let i=0;i<3;i++){
    const u=(t+i*.23)%1,x=mix(a.x,b.x,u),y=mix(a.y,b.y,u)+2*drop*u*(1-u);
    rect(c,x-1,y-1,i===0?3:2,2,ink);
  }
  c.restore();
};
const seg=(ctx,...xy)=>{
  ctx.beginPath();ctx.moveTo(xy[0],xy[1]);for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);ctx.stroke();
};
const box=(ctx,x,y,w,h,ink)=>{ctx.fillStyle=ink;ctx.fillRect(x,y,w,h);};
const poly=(ctx,ink,...xy)=>{
  ctx.beginPath();ctx.moveTo(xy[0],xy[1]);for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);ctx.closePath();ctx.fillStyle=ink;ctx.fill();ctx.stroke();
};
function drawSword(ctx){
  ctx.lineWidth=1;ctx.strokeStyle='#181b32';
  poly(ctx,'#909fcb',-5,-2.4,13,-2.4,18,0,14,2.4,-5,2.4);
  box(ctx,-10,-1.5,7,3,'#987057');box(ctx,-6,-4.4,2,8.8,'#f5dfac');
  ctx.strokeStyle='#f5dfac';seg(ctx,-3,-.5,15,0);
}
function drawGateSection(ctx,seed,born,time){
  const T=tau,line=seg,v=seed%7,tower=v===0||v===4,broken=v===2||v===5;
  const height=(tower?30+(seed%3)*4:14+(seed%4)*3)*ease((time-born)/.38);
  const edge='#9de8ed',wall='#635580',dark='#234751',light='#a08cbb';
  ctx.save();
  // The plinth, not the upper silhouette, marks the real ground footprint.
  ctx.globalAlpha=.45;ctx.fillStyle='#0d0b20';
  ctx.beginPath();ctx.ellipse(2,5,10,5,0,0,T);ctx.fill();
  ctx.globalAlpha=1;ctx.fillStyle=dark;ctx.fillRect(-8,-8,16,16);
  ctx.strokeStyle=edge;ctx.globalAlpha=.70;ctx.lineWidth=.6;ctx.strokeRect(-7.5,-7.5,15,15);ctx.globalAlpha=1;
  const face=(color,...xy)=>{ctx.beginPath();ctx.moveTo(xy[0],xy[1]);for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);ctx.closePath();ctx.fillStyle=color;ctx.fill();};
  // A rear face, a lit crown and a side face give each section actual visual thickness.
  face(wall,-7,2,-7,-height,4,-height-3,8,-height+1,8,3,2,6);
  face(dark,2,6,2,-height+3,8,-height+1,8,3);
  face(light,-7,-height,4,-height-3,8,-height+1,2,-height+3);
  ctx.strokeStyle=edge;ctx.lineWidth=.8;
  line(ctx,-6,0,-6,-height+2,2,-height+5,7,-height+2);
  ctx.globalAlpha=.6;
  line(ctx,-5,-5,1,-3,1,-height+6);
  for(let j=8;j<height-3;j+=7)line(ctx,-6,-j,1,-j+2);
  ctx.globalAlpha=1;
  if(tower){
    // Uneven book towers and copper arches break the repeated horizontal strip.
    const peak=height+8;
    face(dark,-8,-height+4,-8,-height-2,-4,-height-6,2,-height-4,6,-height,6,-height+7);
    face(edge,-8,-height-2,-4,-peak,2,-height-4,0,-height+1);
    ctx.fillStyle=wall;ctx.fillRect(-5,-height-1,5,7);
    ctx.fillStyle='#18273d';ctx.fillRect(-5,-height+7,5,9);
    ctx.fillStyle=seed%2?'#f8d596':'#a3effc';ctx.fillRect(-4,-height+8,3,6);
    ctx.strokeStyle=edge;line(ctx,-6,-height+6,-3,-height+3,0,-height+7);
    ctx.fillStyle=light;ctx.fillRect(3,-height+4,2,9);
  }else{
    ctx.strokeStyle=edge;ctx.lineWidth=1.1;
    for(let i=-4;i<=2;i+=3)line(ctx,i,-height+6,i,0);
    ctx.strokeStyle='#d8bb8c';line(ctx,-6,-height+8,4,-height+10,-5,-4);
  }
  if(broken){
    ctx.strokeStyle='#1b1732';ctx.lineWidth=1.2;
    line(ctx,-3,-height+4,0,-height+10,-3,-height+13,1,-5);
    face(edge,-7,3,-4,-1,-1,4);
  }
  // Dislodged leaves orbit the tall crowns; they are small ornament, not collision.
  if(tower&&seed%2){
    const phase=time*.5+seed,x=Math.sin(phase)*6,y=-height-14+Math.cos(phase)*2;
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(phase)*.25);ctx.globalAlpha=.63;
    ctx.fillStyle='#eadbc5';ctx.fillRect(-2,-2,4,5);
    ctx.strokeStyle='#8a6eae';ctx.lineWidth=.5;line(ctx,-1,-1,1,-1,-1,1,1,1);ctx.restore();
  }
  ctx.restore();
}
const book={
  "pal": {
    "0": "#f5ecd7",
    "1": "#decfbf",
    "2": "#cabaae",
    "3": "#b0a9a7",
    "4": "#9c989f",
    "5": "#918590",
    "6": "#7d7b83",
    "7": "#676572",
    "8": "#4b576b",
    "9": "#51516c",
    "a": "#524475",
    "b": "#404566",
    "c": "#3c3e59",
    "d": "#343b61",
    "e": "#303759",
    "f": "#2e355b",
    "g": "#293356",
    "h": "#2b3053",
    "i": "#2d2753",
    "j": "#1e2440",
    "k": "#06060c",
    "l": "#00007d",
    "m": "#000000"
  },
  "rows": [
    "...............................",
    "...............................",
    ".......96.............77.......",
    "......h4016j........6103c7h....",
    ".....00122119.....920221006....",
    "....3210001216...7011000124j...",
    "..3146742100117.9110012577533..",
    "..5453797763112j3113679973555..",
    "...6cchdb8897527257988bdecc6...",
    "...49bgghhdbb9797bbbdhhgf9c5...",
    "...7egdddfghjb465chhfddbdgh9...",
    "....gddjbbdfdj94cjdfdbdjedfj...",
    "....efajkjbbdjb4hhdb9jkjbff....",
    "....dfbbjdjbbhb9jhbbjikbagg....",
    "....eddaeaikbfe9hhakjah7bfe....",
    ".....hfb79bhcec4cgchb97bfg.....",
    ".....6hfd999bh95chba99dfh94....",
    ".....499fdffdgh9hhdffffbc5.....",
    ".....56ehfffdgh9hhdffdgh75.....",
    "......457gegfhh7ejffhhc665.....",
    ".........geeehc5cjgg999........",
    "............dhc69he67c.........",
    "...............45....a.........",
    ".....................6.........",
    "...............................",
    "...............................",
    "..............................."
  ]
};
G.yubaiArt={book,ease,paper,ribbon,drawSword,drawGateSection};
})();
