'use strict';
(() => {
const TAU=Math.PI*2, cap=(x)=>Math.max(0,Math.min(1,x)), mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>{x=cap(x);return x*x*(3-2*x);};
const pulseAt=t=>smooth((t+.025)/.075)*(1-smooth((t-.05)/.23));
const palette={
 steel:['#8eb6ff','#e3efff'], amber:['#efad68','#fff1c8'], ink:['#ee838e','#ffe0c8'],
 frost:['#87d6ed','#e4fbff'], jade:['#73dbb7','#e1fff2'], violet:['#b696f5','#f1e8ff'],
 pearl:['#b7b5f6','#fff4ff'], paper:['#e8b77c','#fff0c5'], ember:['#eea68d','#ffedd7'],
};
const plans=new Map();
function group(prefix,rows) {
  for(const [i,row] of rows.trim().split('\n').entries()){
    const [motif,tone,beats]=row.trim().split(/\s+/);
    const id=prefix+String(i+1).padStart(2,'0');
    plans.set(id,{id,prefix,motif,ink:palette[tone][0],light:palette[tone][1],beats:beats.split(',').map(Number)});
  }
}
group('星',`
blade steel .55
cross violet .53,1.02
bolt steel .53,.77,1.01
shot amber .58
bolt violet .78
crack amber .78
return steel .55,1.22
guard steel .63,.94
fold violet .44
cross amber .47,.78,1.26
seal steel .65
imprint jade .68,1.16
dash steel .58,1.39
guard amber .62,1.60
cross violet .65,1.34
rail amber .71,1.16
rail violet .61,1.09,1.65
fall amber .68,.97,1.26
blade steel .58,1.11
shift violet .55,.98,1.36
imprint jade .79,1.08
rail violet .83,1.18
gap amber .86
stamp violet 1.04,1.55
return steel .57,1.47
fold jade .79,1.35
blade steel .62,1.30,1.70
crack amber .68,1.19,1.70
return violet .73,1.45
cross frost .62,1.54`);
group('龙',`
claw pearl .50,1.24
wing violet .66
tail pearl .57,1.14
dash violet .50,1.31
breath pearl .70
breath violet .64,1.17
rail pearl .72,1.20
crack pearl .81
wing frost .56
guard violet .63,1.30
tail violet .65
dash pearl .60,1.16
claw ember .53,1.14
fall pearl .79
dive pearl .72,1.22
guard violet .60,1.18
wing frost .65,1.22
lock pearl .66,1.15
claw pearl .34,.72
wing frost .34,.72
dive violet .34,.72
tail pearl .34,.72
guard frost .70
breath pearl .34,.72
ghost violet .34,.72
rail frost .34,.72
claw ember .34,.72
wing pearl .72
dash violet .34,.72
breath ember .34,.72`);
group('余',`
redline ink .62,1.08
stamp ink .76
screen paper .31
cut ink .31,.52
ghost paper .82
fold paper .73
pleat paper .55,.68,.81,.94,1.07,1.20
return paper .86
gap paper .57,.99,1.41
clamp amber .75
clock paper 1.11,1.37,1.63
index ink .70,1.06,1.42
shift paper .42
guard amber .87
stitch paper .79,1.23
return ember .68,1.42
rail ink .72,1.17
lock paper .91,1.37,2.51
gap paper .79
cut jade .79
pleat paper .79
index amber .79
fold paper .79
redline ink .79
clamp jade .79
stitch paper .79
shift violet .79
screen paper .79
stamp amber .79
return ink .79`);
group('合',`
cart paper .69,.99
ghost pearl .56,1.32
guard paper .55
breath ember 1.14,1.36,1.58
clock amber .23,.67,1.11,1.44
screen violet .83,1.53
tail paper .64,1.11
return violet .58,1.35
gap pearl .78
stamp ink .57,1.09
fall pearl .73,1.27
ghost violet .64,.90,1.36
clamp paper .81,1.19
clock violet .58,1.46,2.24,2.56
wing paper .78,.86
stitch violet .68,1.33
clamp amber .72,1.44
breath pearl .72,1.44
wing frost .72,1.44
screen paper .72,1.44`);
group('承龙',`
redline ember .68,1.12
rail violet .58,1.23
claw amber .54,1.15
guard paper .63,1.13
breath ember .68,1.24,1.75
tail violet .64,1.12
fall amber .72,1.32,1.92
breath pearl .79,1.57
dive paper .73,1.40
fold amber .72,1.31
wing paper .72,1.31
guard violet .72,1.31`);
group('承余',`
breath pearl .70,1.27
wing frost .55,1.36
stamp ember .67,1.21
fall violet .74,1.35
ghost pearl .66,1.23,1.78
rail ember .64,1.29
fold violet .73,1.32
redline ink .67,1.32
return pearl .73,1.40
stitch ember .79
wing frost .79
redline violet .79`);
group('武',`
blade steel .51,.85
blade steel .59
tail violet .57
blade steel .78
dash steel .59
cross frost .66
claw steel .52,1.04
dash amber .68
tail amber .57
claw amber .78
crack amber .78
stamp ember .59,.97
bolt steel .47
bolt amber .81
bolt steel .61,.85,1.09
bolt violet .81
shot amber .56,.77,.98
shot steel .56,.69,.82,.95,1.08,1.21
shot amber .63
rail steel .81
blade steel .47,.65,.83
return amber .58,1.22
dash steel .81
return jade .58,1.22
fall amber .99
crack ember .99
pleat frost .63
breath jade .69
guard steel .80
screen steel .90
claw amber .54,1.11
tail steel .57
blade steel .47,.90
blade steel .57
claw steel .62,1.14
dash amber .52,1.06
return violet .65,1.18
claw amber .59,1.06
crack amber .68,1.19
bolt steel .47,.90
shot steel .47,.68
rail frost .78
shot amber .57,.93
crack amber .68,1.19
bolt steel .47
bolt violet .61,.89,1.23,1.50
return amber .58,1.16
bolt jade .57,.93
return violet .65,1.18
stitch steel .59,1.06
crack ember .77
claw steel .62,1.14
fall jade .68,1.12
crack amber .68,1.19
blade ink .47,.90,1.31
fall ember .77
fall frost .68,1.12
return jade .58,1.16
shot amber .47,.68,.89,1.10
claw steel .62
crack ember .77
cross amber .62,1.14
stitch frost .59,1.06
return steel .65,1.18`);

const seg=(ctx,...xy)=>{
  ctx.beginPath();ctx.moveTo(xy[0],xy[1]);for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);ctx.stroke();
};
const box=(ctx,x,y,w,h,ink)=>{ctx.fillStyle=ink;ctx.fillRect(x,y,w,h);};
const poly=(ctx,ink,...xy)=>{
  ctx.beginPath();ctx.moveTo(xy[0],xy[1]);for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);ctx.closePath();ctx.fillStyle=ink;ctx.fill();ctx.stroke();
};
const round=(ctx,r,a0=0,a1=TAU)=>{if(r<=0)return;ctx.beginPath();ctx.arc(0,0,r,a0,a1);ctx.stroke();};
const page=(ctx,x,y,sz,ink,light,fold=1)=>{
  ctx.save();ctx.translate(x,y);ctx.scale(Math.max(.12,Math.abs(fold)),1);
  poly(ctx,ink,-sz,-sz,sz*.4,-sz,sz,-sz*.4,sz,sz,-sz,sz);
  ctx.strokeStyle=light;seg(ctx,sz*.4,-sz,sz*.4,-sz*.4,sz,-sz*.4);
  seg(ctx,-sz*.6,-sz*.08,sz*.56,-sz*.08);seg(ctx,-sz*.6,sz*.42,sz*.22,sz*.42);
  ctx.restore();
};
const shapes=[
 // Each silhouette has its own physical outline; its point/muzzle faces right.
 ['sword',9,2,0],['sword',18,2.4,0],['sword',13,3,4],['sword',16,5,0],
 ['pole',16,1,0],['pole',15,3,1],['pole',15,5,2],['pole',19,3,3],
 ['axe',7,4,0],['axe',9,6,1],['maul',7,5,0],['maul',7,4,1],
 ['bow',8,3,0],['bow',13,4,0],['bow',9,3,1],['bow',12,4,2],
 ['gun',8,2,0],['gun',12,2,1],['gun',13,4,2],['gun',17,2,3],
 ['sword',8,1.4,2],['axe',7,5,0],['pole',13,1,4],['boomerang',9,3,0],
 ['gun',11,4,4],['gun',16,5,5],['gun',12,4,6],['gun',16,3,7],
 ['shield',7,7,0],['shield',6,9,1],['fist',7,4,0],['club',14,2,0],
 ['sword',19,1,0],['sword',16,4,0],['sword',19,5,3],['gun',16,2,8],
 ['hook',18,7,0],['chain',15,5,0],['maul',11,5,1],['pole',13,2,0],
 ['gun',14,2,1],['gun',19,2,3],['gun',16,4,2],['maul',10,7,0],
 ['bow',7,2,1],['bow',11,3,2],['chain',12,5,1],['bow',12,3,3],
 ['hook',20,8,1],['chain',18,4,0],['gun',10,6,5],['axe',10,7,1],
 ['pole',15,6,5],['maul',8,6,1],['sword',13,3,5],['gun',7,4,4],
 ['axe',13,6,0],['bow',12,4,0],['gun',19,3,9],['saw',16,6,0],
 ['gun',13,6,5],['sword',19,3,4],['chain',20,4,1],['hook',19,5,1],
 ['lantern',7,8,0],['weight',8,4,0],
];
const starWeapon={星01:2,星02:2,星03:15,星04:19,星05:16,星06:11,星07:22,星08:29,星10:15,星13:2,星14:29,星15:15,星16:2,星17:20,星18:2,星19:3,星20:16};
const weaponMotion=[
  'jab','thrust','slice','cleave','lance','fork','hook','charge',
  'chop','cleave','crush','pound','draw','longbow','bolt','crank',
  'revolver','burst','scatter','rifle','throw','spin','javelin','curve',
  'lob','rocket','frost','beam','parry','wall','punch','club',
  'fence','slice','cleave','bayonet','hook','flail','pound','lance',
  'rifle','crank','scatter','crush','bolt','burst','sling','longbow',
  'hook','whip','cannon','chop','spade','pound','fence','flare',
  'pick','draw','burst','saw','cannon','slice','wire','hook',
  'still','still',
];
const weaponInk={
  jab:['#b7cbdc','#f5faff'],thrust:['#9eafcf','#f1f6ff'],slice:['#a6ddc3','#e8fff0'],
  cleave:['#929fc7','#e0ebff'],lance:['#95c5e6','#e6fbff'],fork:['#70cee1','#e1feff'],hook:['#a29bc4','#ece8ff'],
  charge:['#ccb48c','#fff1d7'],chop:['#bd8f80','#ffe0c8'],crush:['#a88a6e','#ffe1aa'],pound:['#d09567','#ffebae'],
  draw:['#caa36f','#fff0bc'],longbow:['#86bf99','#e4ffd3'],bolt:['#acb88a','#ffefb8'],crank:['#8b9ab9','#e9edff'],
  revolver:['#bc8b77','#ffe1a0'],burst:['#9ba88b','#fff2b7'],scatter:['#a38b73','#fff3bb'],rifle:['#829fba','#ecf4ff'],
  throw:['#acb1c4','#e6ecff'],spin:['#ccac7d','#fff3ba'],javelin:['#97bdd6','#eefbff'],curve:['#7ec8af','#e8fff1'],
  lob:['#9e9d78','#ffdc87'],rocket:['#9e8e83','#ffc780'],frost:['#6dbfd9','#d6faff'],beam:['#73d9c7','#dafff8'],
  parry:['#729fda','#f1e1a8'],wall:['#9fabc0','#eef3fc'],punch:['#b58da1','#ffe5e3'],club:['#ac845e','#f6d49c'],
  fence:['#9cc6e1','#f3faff'],bayonet:['#9ea9b6','#eff5fb'],flail:['#9a8b9c','#f6d9d9'],
  sling:['#c3a573','#ffe7b7'],whip:['#afa4d6','#eee4ff'],cannon:['#ac887a','#ffd09a'],
  spade:['#9ca6a8','#dbc7a2'],flare:['#c4816c','#ffcd85'],pick:['#9c9c9a','#d5e6e9'],
  saw:['#a4adb6','#eff9ff'],wire:['#9eb8c7','#d7f7ff'],
};
function weapon(ctx,index,ink,light){
  const def=shapes[index-1];if(!def)return false;
  const [kind,l,w,k]=def;
  ctx.lineWidth=1;ctx.strokeStyle='#181b32';
  if(kind==='sword'){
    poly(ctx,ink,-5,-w,l-5,-w-k*.45,l,-k*.95,l-4,w-k,-5,w);
    box(ctx,-10,-1.5,7,3,'#987057');box(ctx,-6,-w-2,2,w*2+4,light);
    ctx.strokeStyle=light;seg(ctx,-3,-.5,l-3,-k*.72);
  }else if(kind==='pole'){
    box(ctx,-l,-1.3,l*1.65,2.6,'#927765');
    if(k===1){for(const y of [-4,0,4])poly(ctx,ink,l-7,y-1,l,y,l-7,y+1);box(ctx,l-8,-4,2,9,light);}
    else if(k===2)poly(ctx,ink,l-10,-6,l-3,-6,l,-4,l-5,-1,l-1,4,l-8,3);
    else if(k===5)poly(ctx,ink,l-9,-w,l-3,-w,l,w*.2,l-3,w,l-9,w);
    else poly(ctx,ink,l-8,-w-1,l,w*.02,l-8,w+1);
    box(ctx,l-9,-1,l>15?5:3,2,light);
  }else if(kind==='axe'||kind==='maul'){
    box(ctx,-l,-1.3,l*1.45,2.6,'#9c785f');
    if(kind==='axe'){
      poly(ctx,ink,l-4,-w,l+1,-w-1,l+5,-w*.5,l+4,w*.2,l-4,1);
      if(k)poly(ctx,ink,l-4,1,l+4,1,l+2,w+1,l-3,w+1);
    }else{
      poly(ctx,ink,l-3,-w,l+3,-w,l+4,w,l-3,w);
      if(k)for(const y of [-4,0,4])poly(ctx,light,l+2,y-2,l+7,y,l+2,y+2);
    }
    box(ctx,l-2,-w+1,3,2,light);
  }else if(kind==='bow'){
    ctx.strokeStyle='#181b32';ctx.lineWidth=3;seg(ctx,1,-l,5,-l*.55,7,0,5,l*.55,1,l);
    ctx.strokeStyle=ink;ctx.lineWidth=1.7;seg(ctx,1,-l,5,-l*.55,7,0,5,l*.55,1,l);
    ctx.strokeStyle=light;ctx.lineWidth=.75;seg(ctx,1,-l,k?-.6:-4,0,1,l);
    if(k===3){for(const y of [-l,l]){ctx.beginPath();ctx.arc(1,y,2.5,0,TAU);ctx.stroke();}seg(ctx,1,-l,-2,0,1,l);}
    else if(k){box(ctx,-11,-w,19,2*w,'#4d4763');box(ctx,-7,-1,17,2,light);if(k===2)box(ctx,-6,-w-2,9,2,ink);}
  }else if(kind==='gun'){
    poly(ctx,ink,-l*.65,-w,l*.43,-w,l*.43,-w*.58,l,-w*.58,l,w*.35,-l*.35,w*.56,-l*.45,w+3,-l*.72,w+3,-l*.55,1);
    box(ctx,-l*.38,-w+1,l*.77,1,light);
    if(k===0)box(ctx,-3,-w+1,4,w+1,'#8e7290');
    if(k===1)box(ctx,-1,1,3,5,'#52597b');
    if(k===2||k===5)box(ctx,2,1,l-1,2,light);
    if(k===3)box(ctx,1,-w-3,6,2,'#252743');
    if(k===4||k===6)box(ctx,-4,1,5,4,k===6?'#c4f4ff':'#deb98a');
    if(k===7){box(ctx,1,-w-1,8,2,'#79ecc7');box(ctx,l-2,-2,3,4,light);}
    if(k===8)poly(ctx,light,l-2,1,l+7,1,l+2,3,l-2,3);
    if(k===9)for(const y of [1,3,5])box(ctx,-4,y,6,1,'#c39e64');
    if(index===17){ctx.fillStyle='#a79793';ctx.beginPath();ctx.arc(-2,-1,3.8,0,TAU);ctx.fill();box(ctx,2,-2,9,2,light);}
    if(index===19||index===43){box(ctx,2,-w-2,l-1,1.5,light);box(ctx,3,w*.5,l-2,1.5,'#5c5262');}
    if(index===25){box(ctx,-5,-2,8,7,'#716e57');box(ctx,1,-w,l-1,4,ink);}
    if(index===26||index===51||index===61){box(ctx,-l*.5,-w,l*1.35,w*1.65,'#596075');box(ctx,l-1,-w+1,4,w*1.48,ink);}
    if(index===59){for(const x of [-3,0,3])box(ctx,x,2,1.5,5,'#d4ac66');box(ctx,6,-w-1,11,1.2,light);}
  }else if(kind==='shield'){
    if(k)poly(ctx,ink,-l,-w,l*.8,-w,l,w*.56,0,w,-l,w*.56);
    else{ctx.beginPath();ctx.ellipse(0,0,l,w,0,0,TAU);ctx.fillStyle=ink;ctx.fill();ctx.stroke();}
    ctx.strokeStyle=light;seg(ctx,0,-w+2,0,w-2);seg(ctx,-l+2,0,l-2,0);box(ctx,-2,-2,4,4,light);
  }else if(kind==='hook'){
    box(ctx,-l,-1,l*1.7,2,'#927765');poly(ctx,ink,l-7,1,l-8,-w,l-2,-w-1,l+3,-w+1,l+5,-2,l+1,-3,l-2,-w*.5,l-3,2);
  }else if(kind==='chain'){
    box(ctx,-l,-1.5,6,3,'#927765');ctx.strokeStyle=light;
    for(let x=-l+7;x<l-2;x+=4){ctx.beginPath();ctx.ellipse(x,Math.sin(x*.3)*2,2.6,1.45,.35,0,TAU);ctx.stroke();}
    if(index===47){seg(ctx,l-5,-4,l,0,l-5,4);box(ctx,l-3,-1.6,3.5,3.2,light);}
    else if(index===50||index===63){seg(ctx,l-6,0,l+3,-1,l+7,-4);}
    else poly(ctx,ink,l-4,-2,l,-4,l+4,0,l,4,l-4,2);
  }else if(kind==='saw'){
    box(ctx,-l,-w,11,2*w,'#4d4763');box(ctx,-5,-w+1,l,2*w-2,ink);
    for(let x=-4;x<l-5;x+=3){poly(ctx,light,x,-w+1,x+2,-w-1,x+3,-w+1);poly(ctx,light,x,w-1,x+2,w+1,x+3,w-1);}
  }else if(kind==='lantern'){
    poly(ctx,'#956244',-7,-4,0,-8,7,-4,5,6,-5,6);box(ctx,-4,-3,8,7,'#ffbe59');box(ctx,-2,-1,4,5,'#fff2aa');box(ctx,-6,6,12,2,'#684636');
    ctx.strokeStyle=light;seg(ctx,-2,-8,-2,-10,2,-10,2,-8);
  }else if(kind==='weight'){
    poly(ctx,'#79cdb9',-8,0,7,0,8,3,5,5,-7,5,-9,3);
    poly(ctx,'#a5ecd4',-5,0,-4,-3,0,-4,3,-2,6,-2,7,1);
    box(ctx,1,-4,1,1,'#e4fff3');
  }else if(kind==='boomerang')poly(ctx,ink,-l,-w-2,l-3,-2,l,3,3,5,-5,2,4,1,-l,1);
  else if(kind==='fist'){
    poly(ctx,ink,-l,-w+1,0,-w,6,-w,8,-2,8,2,5,w,-l,w);
    for(let x=0;x<7;x+=3)box(ctx,x,-w+1,2,2,light);
  }else{
    poly(ctx,ink,-l,-1,l-4,-w,l,-w,l,w,l-4,w,-l,1);box(ctx,l-7,-1,7,1,light);
  }
  return true;
}
// Effects are tied to the actual cast and to the lifetime of their source.
let current=null;
function withCast(cast,fn){
  const prev=current;current=cast;
  try{return fn();}finally{current=prev;}
}
function begin(b,m,a,partner,attach=true){
  const plan=plans.get(m.id);if(!plan)return null;
  const start=G.st.time;
  const cast={plan,owner:b,partner,a,start,end:start+m.dur,until:start+m.dur+.48,epoch:b.xcEpoch||0,events:[]};
  if(attach){b.xcVisualCast=cast;if(partner)partner.xcVisualCast=cast;}
  return cast;
}
function tag(obj,type,delay=0){
  if(current){
    obj.xcVisual=current;
    if(type&&current.until>G.st.time){
      // Simultaneous volleys need one pose event, not one per pellet.
      const last=current.events.at(-1);
      if(type!=='shot'||last?.type!=='shot'||last.time!==G.st.time)
        current.events.push({type,obj,time:G.st.time+delay});
    }
  }
  return obj;
}
function valid(event){
  const o=event.obj;
  // A naturally expired short-lived field still gives its release beat.
  return !o.source?.dead&&!o.boss?.dead&&!o.xcOwner?.dead&&!(event.type==='prop'&&o.dead);
}
// A short field stops advancing its own clock when it expires. Its pose
// must still finish on world time (and a destroyed source cancels it).
const eventAge=(e,time)=>e.type==='field'&&!e.obj.dead?e.obj.t-e.obj.delay:time-e.time;
function beat(cast,time){
  const t=time-cast.start;
  if(cast.events.length)return cast.events.reduce((v,e)=>{
    const d=eventAge(e,time);
    return d>=-.025&&d<.28&&valid(e)?Math.max(v,pulseAt(d)):v;
  },0);
  return cast.plan.beats.reduce((v,b)=>Math.max(v,pulseAt(t-b*.65)),0);
}
function describe(cast,time){
  if(!cast||time>=cast.until||cast.owner.dead||(cast.owner.xcEpoch||0)!==cast.epoch)return null;
  const age=time-cast.start, pulse=beat(cast,time);
  const rec=time>=cast.end?cap((time-cast.end)/(cast.until-cast.end)):0;
  return {age,pulse,rec,phase:time>=cast.end?'recover':pulse>.18?'release':'prepare'};
}
function cueFor(cast,actor,time){
  let next=null;
  for(const e of cast.events){
    if(e.type!=='field'||!e.obj.dmg||eventOwner(e)!==actor||!valid(e)||e.obj.dead||e.obj.t>=e.obj.delay)continue;
    if(!next||e.obj.delay-e.obj.t<next.obj.delay-next.obj.t)next=e;
  }
  if(next)return cap(next.obj.t/Math.max(.01,next.obj.delay));
  // Attack plans without a damaging ground field still announce their first
  // discharge (arrows, familiar summons, counters and control).
  if(cast.events.some(e=>e.type==='field'&&e.obj.dmg&&eventOwner(e)===actor))return 0;
  const first=cast.plan.beats[0]||.7;
  return cap((time-cast.start)/Math.max(.19,first*.65*(G.st.xc?.rules?.windup||1)));
}
// A joint cast retains one combat clock. Render each half from its own events
// so the other actor can visibly wind up while the first one releases.
const eventOwner=e=>e.obj.boss??e.obj.xcOwner??e.obj.actor;
function actorPulse(cast,actor,time,fallback){
  if(!cast.partner)return fallback;
  return cast.events.reduce((v,e)=>{
    if(eventOwner(e)!==actor||!valid(e)||e.type==='field'&&!e.obj.dmg)return v;
    const d=eventAge(e,time);
    return d>=-.025&&d<.28?Math.max(v,pulseAt(d)):v;
  },0);
}
function mark(ctx,motif,size,ink,light,t=0){
  const s=size;ctx.strokeStyle=light;ctx.lineWidth=.8;ctx.lineJoin='round';
  if(['wing','tail','dive','breath','claw'].includes(motif)){
    if(motif==='claw'){
      for(const x of [-s*.64,0,s*.64])seg(ctx,x-s*.42,s*.7,x,s*.02,x+s*.43,-s*.7);
    }else if(motif==='breath'){
      poly(ctx,ink,-s,s*.54,-s*.4,-s*.08,-s*.15,s*.18,s*.58,-s*.85,s*.90,s*.19,s*.6,s*.58,-s*.12,s*.82);
    }else if(motif==='tail'){
      seg(ctx,-s,s*.58,-s*.28,s*.25,s*.43,-s*.18,s*.81,-s*.61,s*.21,-s*.49);
    }else{
      poly(ctx,ink,-s,-s*.64,-s*.54,-s*.42,0,s*.35,s*.54,-s*.42,s,-s*.64,s*.75,s*.33,s*.36,s*.14,0,s*.70,-s*.36,s*.14,-s*.75,s*.33);
    }
  }else if(['blade','cross','bolt','dash','rail','redline','stitch','pleat','gap','return'].includes(motif)){
    if(motif==='cross'){seg(ctx,-s,-s*.68,s,s*.68);seg(ctx,-s,s*.68,s,-s*.68);}
    else if(motif==='redline'){seg(ctx,-s,.28*s,s,.28*s);seg(ctx,-s,.68*s,s,.68*s);seg(ctx,-s*.46,0,s*.64,-s*.84);}
    else if(motif==='stitch'){seg(ctx,-s,0,s,0);for(const i of [-.66,0,.66])seg(ctx,i*s,-s*.54,i*s,s*.54);}
    else if(motif==='pleat'||motif==='gap'){for(const i of [-1,0,1])if(i||motif!=='gap')seg(ctx,-s,i*s*.58,s*.76,i*s*.58);}
    else if(motif==='return'){seg(ctx,s*.85,s*.55,s*.7,-s*.36,0,-s*.58,-s,-s*.31,-s*.5,-s*.76);seg(ctx,-s,-s*.31,-s*.44,s*.08);}
    else{
      if(motif==='rail')seg(ctx,-s,-s*.42,s,-s*.42);
      seg(ctx,-s,0,s,0,s*.46,-s*.56);seg(ctx,s,0,s*.46,s*.56);
      if(motif==='dash')seg(ctx,-s*.75,-s*.56,-s*.22,0,-s*.75,s*.56);
    }
  }else if(['fold','screen','clamp','ghost','cut','cart','shift'].includes(motif)){
    if(motif==='ghost'){
      ctx.globalAlpha*=.6;page(ctx,-s*.46,-s*.34,s*.58,ink,light);ctx.globalAlpha/=.6;
      page(ctx,s*.4,s*.3,s*.6,ink,light,Math.cos(t));
    }else if(motif==='shift'||motif==='clamp'){
      page(ctx,-s*.58,0,s*.42,ink,light);page(ctx,s*.58,0,s*.42,ink,light);
      if(motif==='clamp')seg(ctx,-s*.34,s*.69,s*.34,s*.69);
      else seg(ctx,-s*.66,s*.65,s*.7,s*.65,s*.28,s);
    }else{
      page(ctx,0,0,s*.8,ink,light,motif==='fold'?Math.cos(t):1);
      if(motif==='cut')seg(ctx,-s,s*.55,s,-s*.55);
      if(motif==='cart')for(const x of [-s*.57,s*.57])box(ctx,x-1,s*.70,2.5,2.5,light);
    }
  }else if(['lock','guard','seal','imprint'].includes(motif)){
    for(const x of [-1,1])for(const y of [-1,1]){
      seg(ctx,x*s,y*s*.42,x*s,y*s*.80,x*s*.52,y*s*.80);
    }
    if(motif==='guard')poly(ctx,ink,-s*.55,-s*.53,s*.55,-s*.53,s*.45,s*.32,0,s*.78,-s*.45,s*.32);
    else if(motif==='lock'){seg(ctx,-s*.28,0,-s*.28,-s*.48,s*.28,-s*.48,s*.28,0);box(ctx,-s*.42,-s*.03,s*.84,s*.55,light);}
    else if(motif==='imprint'){box(ctx,-s*.46,-s*.35,s*.35,s*.7,ink);box(ctx,s*.11,-s*.35,s*.35,s*.7,ink);}
    else poly(ctx,ink,-s*.48,0,0,-s*.49,s*.48,0,0,s*.49);
  }else if(['index','clock','stamp'].includes(motif)){
    if(motif==='clock'){round(ctx,s*.79);seg(ctx,s*.56*Math.cos(t),s*.56*Math.sin(t),0,0,-s*.24,s*.43);}
    else if(motif==='index'){
      for(const [i,w] of [.55,.82,1].entries()){box(ctx,-s,-s*.65+i*s*.57,s*w,1.35,i===2?light:ink);}
    }else{
      ctx.strokeRect(-s*.65,-s*.65,s*1.3,s*1.3);seg(ctx,-s*.42,0,-s*.03,s*.33,s*.44,-s*.34);
    }
  }else if(motif==='shot'){
    for(const d of [-.62,0,.62])seg(ctx,-s*.66,0,s*.79,d*s);
  }else{
    seg(ctx,-s,-s*.40,-s*.35,-s*.05,-s*.62,s*.48,-s*.04,s*.16,s*.18,s*.67,s*.37,s*.02,s,s*.28);
    if(motif==='fall')seg(ctx,-s*.31,-s*.78,0,-s*.38,s*.31,-s*.78);
  }
}
// Shared staging for the full catalog; the motifs and actual event clocks retain skill identity.
function pressureState(s,time){
  const actors=[G.st.boss,...(s.duo||[]),...(s.finale||[])].filter((b,i,all)=>b&&!b.dead&&all.indexOf(b)===i);
  return actors.map(b=>({b,cast:b.xcVisualCast,q:describe(b.xcVisualCast,time)})).filter(o=>o.q);
}
function presence(ctx,s,time){
  if(s.prepare||s.done)return 0;
  const active=pressureState(s,time),r=s.room;if(!r)return 0;
  ctx.save();ctx.beginPath();ctx.rect(r.px,r.py,r.pw,r.ph);ctx.clip();
  for(const {b,cast,q} of active){
    const p=cast.plan,role=b.def.xc,ink=p.ink;
    const cue=cueFor(cast,b,time),release=actorPulse(cast,b,time,q.pulse);
    const energy=cap(q.age/.28)*(1-q.rec)*(.35+.65*Math.max(cue,release));
    if(energy<=0)continue;
    ctx.strokeStyle=ink;ctx.fillStyle=ink;ctx.lineWidth=.7;
    // Source-height silhouettes establish the cast's mass without drawing a false floor hitbox.
    ctx.save();ctx.translate(b.x,b.y-(role==='dragon'&&b.form?17:13));
    ctx.globalAlpha=energy*(.12+.13*cue);ctx.lineWidth=1;
    if(role==='dragon'){
      const reach=(b.form?45:29)*(1+.16*release);
      for(const side of [-1,1]){
        ctx.beginPath();ctx.moveTo(side*5,3);ctx.lineTo(side*reach,-11);
        ctx.lineTo(side*(reach*.85),-29);ctx.lineTo(side*(reach*.68),-17);
        ctx.lineTo(side*(reach*.42),-34);ctx.lineTo(side*(reach*.31),-14);
        ctx.lineTo(side*8,-6);ctx.closePath();ctx.fill();ctx.stroke();
        ctx.globalAlpha=energy*.38;
        seg(ctx,side*8,-6,side*(reach*.68),-17,side*(reach*.85),-29);
        ctx.globalAlpha=energy*(.12+.13*cue);
      }
    }else{
      const spread=role==='book'?26:23;
      for(const side of [-1,1]){
        ctx.beginPath();ctx.moveTo(0,4);ctx.lineTo(side*spread,-5);
        ctx.lineTo(side*(spread+3),-34);ctx.lineTo(side*4,-26);ctx.closePath();ctx.fill();ctx.stroke();
        ctx.globalAlpha=energy*.36;
        for(let j=0;j<3;j++)seg(ctx,side*7,-18+j*6,side*(spread-4),-24+j*6);
        ctx.globalAlpha=energy*(.12+.13*cue);
      }
      if(role==='star'){
        ctx.globalAlpha=energy*.5;ctx.strokeStyle=p.light;
        mark(ctx,p.motif,5,p.ink,p.light,q.age*.4);
      }
    }
    ctx.restore();
    // Low-contrast edge currents sit below all hazard footprints.
    ctx.globalAlpha=energy*.14;
    const y=G.clamp(b.y,r.py+12,r.py+r.ph-12);
    for(const edge of [r.px+2,r.px+r.pw-2]){
      ctx.beginPath();ctx.moveTo(edge,y-32);
      ctx.quadraticCurveTo(edge+(edge<r.px+r.pw/2?7:-7),y,edge,y+32);ctx.stroke();
    }
    ctx.globalAlpha=energy*.55;
    const angle=cast.a,ca=Math.cos(angle),sa=Math.sin(angle);
    if(role==='dragon'){
      // Dorsal scales climb before the wing snaps; no extra ground hit area.
      for(const side of [-1,1])for(let j=0;j<3;j++){
        const x=b.x-ca*(13+j*8)-sa*side*(13+j*3), y=b.y-sa*(13+j*8)+ca*side*(13+j*3);
        seg(ctx,x-ca*5-sa*side*3,y-sa*5+ca*side*3,x,y,x-ca*2+sa*side*2,y-sa*2-ca*side*2);
      }
    }else{
      for(const side of [-1,1]){
        const a=angle+side*(1.15+.18*(1-cue)),d=19+7*(1-cue);
        const x=b.x+Math.cos(a)*d,y=b.y+Math.sin(a)*d-9;
        if(role==='book')page(ctx,x,y,3+release,p.ink,p.light,a*.2);
        else{seg(ctx,x-3,y+2,x,y-3,x+3,y+2);box(ctx,x-.7,y-.7,1.4,1.4,p.light);}
      }
    }
    // A brief radial scar marks an actual release, not a second attack or warning.
    if(release>.04){
      ctx.globalAlpha=release*.36;
      const radius=13+13*(1-release);
      for(let j=0;j<6;j++){
        const a=j*TAU/6+(role==='book'?.3:0);
        seg(ctx,b.x+Math.cos(a)*radius,b.y+Math.sin(a)*radius*.36,
          b.x+Math.cos(a)*(radius+5),b.y+Math.sin(a)*(radius+5)*.36);
      }
    }
  }
  ctx.restore();return active.length;
}
function pose(e,mode,time){
  const q=describe(e.xcVisualCast,time);
  if(!q||e.dead)return {lift:0,lean:0,scale:1};
  const c=e.xcVisualCast, p=c.plan,dir=Math.sign(Math.cos(c.a))||1;
  const pulse=actorPulse(c,e,time,q.pulse);
  const recoil=['shot','bolt','breath','rail'].includes(p.motif);
  const air=['wing','dive','fall','dash'].includes(p.motif);
  const low=['guard','lock','crack','stamp','claw'].includes(p.motif);
  const lead=Math.sin(Math.PI*cap(q.age/.32))*(1-pulse);
  const wings=mode==='dragon'&&e.form;
  return {lift:(mode==='book'?4:air?3.6:1.1)*pulse+(low?-1:1.35)*lead,
    lean:dir*(mode==='book'?-1.6:recoil?-3.6:3.1)*pulse-dir*1.1*lead,
    bank:mode==='dragon'?dir*((air||wings)?.12:.08)*pulse-dir*.04*lead:mode==='book'?-dir*.11*pulse:0,
    scale:1-(low?.065:.025)*lead+pulse*(air?.058:.035)};
}
function caster(ctx,e,x,y,mode,time){
  const cast=e.xcVisualCast,q=describe(cast,time);if(!q||e.dead)return null;
  if(cast.partner&&q.phase!=='recover'){
    q.pulse=actorPulse(cast,e,time,q.pulse);q.phase=q.pulse>.18?'release':'prepare';
  }
  const p=cast.plan,{ink,light,motif}=p, n=cap(q.age/.29);
  const strike=actorPulse(cast,e,time,q.pulse);
  ctx.save();ctx.translate(x,y-(mode==='dragon'&&e.form?16:11));
  const pressureCue=cueFor(cast,e,time),power=cap(q.age/.22)*(1-q.rec);
  ctx.strokeStyle=ink;ctx.globalAlpha=power*(.22+.35*pressureCue);ctx.lineWidth=.8;
  if(mode==='dragon'){
    for(const side of [-1,1]){
      ctx.beginPath();ctx.moveTo(side*7,2);ctx.quadraticCurveTo(side*(22+strike*6),-10,side*(18+strike*8),-22);
      ctx.lineTo(side*(11+strike*2),-11);ctx.stroke();
    }
  }else if(mode==='book'){
    for(const side of [-1,1]){
      ctx.beginPath();ctx.moveTo(0,3);ctx.quadraticCurveTo(side*(13+pressureCue*5),-7,side*15,-20);
      ctx.lineTo(side*7,-18);ctx.stroke();
    }
  }else{
    for(const side of [-1,1])seg(ctx,side*(15+pressureCue*4),0,side*(18+pressureCue*4),-8,side*(13+pressureCue*4),-17);
  }
  if(strike>.05){
    ctx.globalAlpha=strike*.78;ctx.strokeStyle=light;ctx.lineWidth=1.5;
    const a=cast.a+Math.PI*.5;
    seg(ctx,-Math.cos(a)*8,-Math.sin(a)*8,Math.cos(a)*8,Math.sin(a)*8);
  }
  ctx.restore();
  const dir=Math.cos(cast.a)>=0?1:-1, pitch=mode==='dragon'&&e.form?22:17;
  ctx.save();ctx.translate(x,y-pitch);
  ctx.globalAlpha=cap(q.age/.075)*(1-q.rec)*.93;
  const cue=cueFor(cast,e,time);
  if(q.phase==='prepare'&&cue>0){
    // Two framing marks converge toward the actual next beat; these are
    // shoulder-height signals, not a floor hazard or an extra hit.
    ctx.save();ctx.globalAlpha*=.46+cue*.26;
    const w=8+(1-smooth(cue))*10+(e.form?5:0),h=mode==='book'?4:5;
    ctx.strokeStyle=ink;ctx.lineWidth=1.06;
    for(const side of [-1,1]){
      if(mode==='dragon')seg(ctx,side*w,-h,side*(w-4),0,side*w,h);
      else if(mode==='book')seg(ctx,side*(w-3),-h,side*w,-h,side*w,h,side*(w-3),h);
      else {seg(ctx,side*w,-h,side*(w-3),0,side*w,h);box(ctx,side*w-.8,-.8,1.6,1.6,light);}
    }
    ctx.restore();
  }
  if(q.phase==='recover'){
    // Close, tuck, or fold toward the caster; no new floor warning.
    if(mode==='dragon'){
      ctx.translate(-dir*q.rec*3,q.rec*5);ctx.scale(1-q.rec*.65,1-q.rec*.45);
      mark(ctx,'wing',6,ink,light);
    }else{
      page(ctx,-4*(1-q.rec),q.rec*4,3.7,ink,light,1-q.rec);
      page(ctx,4*(1-q.rec),q.rec*4,3.7,ink,light,1-q.rec);
    }
  }else{
    const offset=dir*(9+q.pulse*8);
    const w=p.prefix==='武'&&mode!=='star'?Number(p.id.slice(1)):0;
    ctx.translate(offset,-2*n-q.pulse*2);
    if(w){
      ctx.scale(.66+q.pulse*.10,.66+q.pulse*.10);ctx.rotate(dir*(1-n)*-.38);ctx.scale(dir,1);
      weapon(ctx,w,ink,light);
    }else if(mode==='star'){
      page(ctx,-dir*(9+q.pulse*2),3,3.8,'#40517f',light,1-n*.5);
      mark(ctx,motif,6+q.pulse*1.9,ink,light,q.age*4);
      // Star gathers three registration points before opening the recipe.
      if(p.prefix==='星')for(let i=0;i<3;i++){
        const a=q.age*(2.3+i*.12)+i*TAU/3,r=(6+4*n)*(1+q.pulse*.42);
        ctx.save();ctx.translate(Math.cos(a)*r,Math.sin(a)*r*.67);ctx.rotate(Math.PI/4);
        box(ctx,-.9,-.9,1.8,1.8,i===0?light:ink);ctx.restore();
      }
    }else if(mode==='book'){
      const spread=3+q.pulse*5, turn=q.age*5;
      for(const side of [-1,1])
        page(ctx,side*spread,2-q.pulse*4,3.4,'#7a4f58',light,.52+.45*Math.abs(Math.cos(turn+side)));
      ctx.strokeStyle=ink;ctx.lineWidth=1;seg(ctx,-8,7,0,8+q.pulse*3,8,7);
      if(q.pulse>.2)mark(ctx,motif,4.4,ink,light,turn);
    }else{
      ctx.scale(1+q.pulse*.19,1+q.pulse*.12);
      mark(ctx,mode==='dragon'&&cast.partner&&e===cast.owner?'wing':motif,6.5,ink,light,q.age*5);
      if(!e.form&&['claw','dash','shift'].includes(motif)){
        ctx.strokeStyle=light;ctx.lineWidth=1;
        for(const k of [-1,1])seg(ctx,-dir*7,k*4,-dir*2,k*(6+q.pulse*3),dir*5,k*4);
      }
    }
    if(q.pulse>.03){
      ctx.globalAlpha*=q.pulse;
      for(const k of [-1,1])box(ctx,k*(11+q.pulse*2),-4+q.pulse*3,2,1.5,light);
    }
    if(e.legacy){
      ctx.globalAlpha=cap(q.age/.1)*.78;
      if(mode==='dragon')page(ctx,-dir*14,3,3,'#765782','#ffe5a9',.83);
      else{ctx.translate(-dir*14,3);mark(ctx,'wing',4,'#a78bdd','#fff1ff');}
    }
  }
  if(q.phase==='release'&&q.pulse>.33){
    ctx.save();ctx.strokeStyle=light;ctx.globalAlpha=q.pulse*.67;ctx.lineWidth=1;
    const spread=(1-q.pulse)*6;
    for(const side of [-1,1])seg(ctx,side*(8+spread),-6,side*(11+spread),-8);
    ctx.restore();
  }
  ctx.restore();return q.phase;
}
function link(ctx,cast,time){
  if(!cast.partner||cast.partner.dead||cast.owner.dead)return;
  const q=describe(cast,time);if(!q)return;
  const {owner:b,partner:o,plan}=cast;
  if(plan.prefix==='并'){
    const beats=cast.events.filter(e=>e.type==='field'&&e.obj.beat&&valid(e));
    const next=beats.find(e=>e.obj.beat>1&&!e.obj.dead&&e.obj.t<e.obj.delay);
    const previous=next&&beats.find(e=>e.obj.beat===next.obj.beat-1);
    const from=previous&&eventOwner(previous),to=next&&eventOwner(next);
    if(!from||!to||from===to)return;
    const u=cap(next.obj.t/Math.max(.01,next.obj.delay)),fade=Math.sin(Math.PI*u);
    ctx.save();ctx.strokeStyle=to.def.xc==='dragon'?'#e4c8ff':'#a5e1fc';ctx.lineWidth=.9;ctx.globalAlpha=.59*fade;
    ctx.setLineDash([2,4]);ctx.beginPath();ctx.moveTo(from.x,from.y-12);
    ctx.quadraticCurveTo((from.x+to.x)*.5,(from.y+to.y)*.5-38,to.x,to.y-12);ctx.stroke();ctx.setLineDash([]);
    for(const k of [0,.12,.24]){
      const t=cap(u-k),x=mix(from.x,to.x,t),y=mix(from.y,to.y,t)-12-52*t*(1-t);
      box(ctx,x-1,y-1,2,2,plan.light);
    }
    ctx.restore();return;
  }
  const ready=cast.events.find(e=>e.type==='field'&&e.obj.dmg&&eventOwner(e)===o&&valid(e)&&e.obj.t<e.obj.delay);
  const lead=ready?cap(ready.obj.t/Math.max(.01,ready.obj.delay)):0;
  if(q.age>.52&&(!ready||lead>.72))return;
  const u=ready?cap(lead/.72):cap(q.age/.52), forward=!!ready;
  const from=forward?b:o,to=forward?o:b;
  ctx.save();ctx.globalAlpha=Math.sin(Math.PI*u)*.88;
  for(let i=0;i<3;i++){
    const t=cap(u-i*.14);
    const x=mix(from.x,to.x,t),y=mix(from.y,to.y,t)-18-Math.sin(t*Math.PI)*16;
    if(forward&&i===0)page(ctx,x,y,4.1,'#ad7850','#fff0be',.6+.3*Math.sin(t*8));
    else{
      ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI/4);box(ctx,-1.4,-1.4,2.8,2.8,plan.light);ctx.restore();
    }
  }
  ctx.restore();
}
const starFields=[
  'point','twin','notches','pellets','sight','fracture','return','shield','fold','twin',
  'seal','imprint','dash','shield','twin','gate','rail','fall','scissor','shift',
  'lantern','tear','corridor','bookmark','return','tear','point','rings','hook','relay',
];
const fieldKinds={
  jab:'point',thrust:'point',lance:'point',fork:'fork',charge:'dash',fence:'point',bayonet:'point',
  slice:'edge',cleave:'edge',chop:'edge',club:'edge',hook:'hook',flail:'chain',whip:'chain',wire:'chain',
  crush:'fracture',pound:'rings',spade:'fracture',pick:'fracture',saw:'saw',punch:'dash',
  draw:'notches',longbow:'notches',bolt:'notches',crank:'sight',rifle:'sight',revolver:'sight',
  scatter:'pellets',burst:'pellets',beam:'rail',frost:'frost',lob:'fall',rocket:'fall',cannon:'fall',flare:'flare',
  throw:'point',spin:'return',javelin:'point',curve:'return',sling:'return',parry:'shield',wall:'shield',
};
const starColor={imprint:'#82ead7',tear:'#ba94e9',corridor:'#e9bb77',bookmark:'#cd9ddd',rings:'#e5ac67',hook:'#c3a7ed',relay:'#a8dcec'};
function starDetail(ctx,f,style,linear,sector,a0,a1,hot,u,fade,accent,light){
  const r=f.r, t=f.t, L=f.length||0, inner=f.inner||0;
  ctx.globalAlpha=hot?.83*fade+.14:.58+u*.33;
  ctx.strokeStyle=hot?light:accent;ctx.lineWidth=hot?1.75:1;
  if(linear){
    const lead=L*(hot?1:u), front=L*(hot?Math.min(1,.12+1.42*(1-fade)):u);
    if(style==='point'||style==='fork'||style==='dash'){
      const spread=style==='fork'?[0,-r*.43,r*.43]:[0];
      for(const y of spread){
        seg(ctx,0,y,front,y,Math.max(0,front-9),y-r*.42);
        seg(ctx,front,y,Math.max(0,front-9),y+r*.42);
      }
      if(style==='dash')for(let x=10;x<lead;x+=13)seg(ctx,x-5,-r*.67,x,0,x-5,r*.67);
    }else if(style==='notches'||style==='sight'||style==='relay'){
      seg(ctx,0,0,lead,0);
      for(let x=10;x<lead;x+=style==='notches'?12:21){
        if(style==='notches')seg(ctx,x-4,-r*.45,x,0,x-4,r*.45);
        else{seg(ctx,x,-r*.68,x,r*.68);if(style==='relay')seg(ctx,x-4,-r*.4,x+4,-r*.4);}
      }
    }else if(style==='rail'||style==='tear'||style==='corridor'){
      for(const y of [-r*.61,r*.61])seg(ctx,0,y,lead,y);
      for(let x=13;x<lead;x+=15){
        const dir=style==='corridor'?-1:1;seg(ctx,x-3,-r*.46*dir,x+4,r*.46*dir);
      }
      if(hot){ctx.lineWidth=2.8;seg(ctx,0,0,front,0);}
    }else if(style==='hook'||style==='chain'||style==='return'){
      for(let x=3;x<lead;x+=8){ctx.beginPath();ctx.ellipse(x,Math.sin(x*.24+t*7)*r*.35,3.3,Math.min(2,r*.35),x*.06,0,TAU);ctx.stroke();}
      if(style==='hook')seg(ctx,front,-r*.72,front,r*.64,Math.max(0,front-9),r*.64);
      if(style==='return')seg(ctx,front,0,Math.max(0,front-9),-r*.6,Math.max(0,front-16),0);
    }else if(style==='gate'||style==='twin'||style==='scissor'||style==='shift'||style==='shield'){
      seg(ctx,0,-r*.38,lead,-r*.38);seg(ctx,0,r*.38,lead,r*.38);
      const gap=style==='scissor'?12:19;
      for(let x=10;x<lead;x+=gap){
        if(style==='scissor')seg(ctx,x-3,-r*.6,x+4,r*.6,x+4,-r*.6,x-3,r*.6);
        else{seg(ctx,x-3,-r*.6,x,r*.08,x+4,-r*.6);if(style==='gate')seg(ctx,x-5,r*.65,x+5,r*.65);}
      }
    }else if(style==='fracture'||style==='rings'){
      seg(ctx,0,0,lead,0);
      for(let x=8;x<lead;x+=11){
        const sign=Math.floor(x/11)%2?1:-1;seg(ctx,x-4,0,x,sign*r*.62,x+5,sign*r*.47);
      }
    }else seg(ctx,0,0,lead,0);
    return;
  }
  if(sector){
    const step=mix(a0,a1,hot?1:u);
    if(['pellets','frost','notches','sight'].includes(style)){
      for(let j=0;j<=6;j++){
        const a=mix(a0,a1,(j+.5)/7);if(!hot&&a>step+.15)continue;
        ctx.save();ctx.rotate(a);
        const x=r*(hot?.44+.48*(1-fade):.64);
        if(style==='frost'){
          seg(ctx,x-4,0,x,0,x+3,-2);seg(ctx,x,0,x+3,2);
        }else{seg(ctx,inner+r*.15,0,x,0);box(ctx,x,-.9,2.8,1.8,light);}
        ctx.restore();
      }
    }else if(style==='chain'||style==='hook'){
      const n=Math.max(4,Math.ceil((a1-a0)*r/9));
      for(let j=0;j<n;j++){const a=mix(a0,step,j/n);ctx.save();ctx.rotate(a);ctx.beginPath();ctx.ellipse(r*.82,0,2,3.7,0,0,TAU);ctx.stroke();ctx.restore();}
    }else if(style==='saw'){
      const n=Math.max(7,Math.ceil((a1-a0)*r/5));
      for(let j=0;j<n;j++){const a=mix(a0,step,(j+.6)/n);ctx.save();ctx.rotate(a);seg(ctx,r*.84,-2.2,r*.95,.4,r*.84,2.2);ctx.restore();}
      round(ctx,r*.72,a0,step);
    }else{
      for(const fraction of [.72,.88]){
        const edge=inner+(r-inner)*fraction;round(ctx,edge,a0,step);
      }
      const a=mix(a0,a1,hot?1-fade:u);seg(ctx,Math.cos(a)*inner,Math.sin(a)*inner,Math.cos(a)*r,Math.sin(a)*r);
    }
    return;
  }
  if(style==='imprint'||style==='bookmark'||style==='seal'||style==='tear'){
    for(let j=0;j<4;j++){ctx.save();ctx.rotate(j*Math.PI/2);seg(ctx,r*.58,-5,r*.74,-5,r*.74,5);ctx.restore();}
    if(!inner){
      if(style==='bookmark')poly(ctx,accent,-3,-7,3,-7,3,7,0,4,-3,7);
      else page(ctx,-3,0,4,accent,light,style==='imprint'?1-u*.55:1);
      if(style==='imprint')page(ctx,3,0,4,accent,light,.48+u*.52);
    }
    round(ctx,r-2,-Math.PI/2,-Math.PI/2+TAU*(hot?1:u));
  }else if(['fracture','rings','fall','flare'].includes(style)){
    const reach=inner+(r-inner)*(hot?.28+.71*(1-fade):.65+.30*u);
    round(ctx,reach);
    const n=style==='rings'?12:style==='flare'?6:8;
    for(let j=0;j<n;j++){
      ctx.save();ctx.rotate(j*TAU/n);
      const base=Math.max(inner+1,reach*(style==='fracture'?.26:.77));
      if(style==='fracture')seg(ctx,base,0,mix(base,reach,.5),2,reach,-1.3);
      else seg(ctx,base,0,reach,0);
      ctx.restore();
    }
    if(!inner&&style==='fall')seg(ctx,-5,-5,0,2,5,-5);
  }else{
    round(ctx,r-2,-Math.PI/2,-Math.PI/2+TAU*(hot?1:u));
  }
}
// Surface marks are drawn only after the caller clips to the live hitbox.
// Decorative motion cannot enlarge it or fill the safe gap inside a ring.
function surface(ctx,kind,motif,L,r,hot,progress,ink,light,inner=0){
  const t=cap(progress),strength=hot?.88-.32*t:.35+.39*t;
  ctx.save();ctx.globalAlpha=strength;ctx.strokeStyle=light;
  ctx.lineWidth=hot?1.3:.8;ctx.lineCap='round';
  const lane=L>0, n=lane?Math.max(1,Math.min(9,Math.floor(L/13))):6;
  if(lane){
    if(kind==='book'){
      // Paragraph lines turn into square stitches, starting at the source.
      for(let i=0;i<n;i++){
        const x=(i+.5)*L/n, h=r*.59, on=hot?i/n<=t+.38:i/n<t+.24;
        if(on){
          if(['redline','cut'].includes(motif)){
            seg(ctx,x-5,-h,x+5,-h);seg(ctx,x-4,h*.5,x+4,h*.5);seg(ctx,x-3,h,x+3,-h);
          }else if(['screen','fold','window'].includes(motif)){
            seg(ctx,x-4,h,x-4,-h,x+4,-h,x+4,h);
            seg(ctx,x+4,-h,x,h*.12,x-4,-h);
          }else seg(ctx,x-4,-h,x+4,-h,x+4,0,x-2,0,x-2,h,x+4,h);
          if(hot)box(ctx,x-1,-1,2,2,ink);
        }
      }
    }else if(kind==='star'){
      // Cyan facets open inwards like an aperture, rather than using speed lines.
      for(let i=0;i<n;i++){
        const x=(i+.5)*L/n,y=r*(hot?.37+.29*Math.sin((i/n-t)*TAU):.57*(1-t));
        if(['tripwire','tether','hinge'].includes(motif)){
          seg(ctx,x-5,-r*.53,x,y*.24,x+5,-r*.53);
          seg(ctx,x-5,r*.53,x,-y*.24,x+5,r*.53);
        }else if(['prismGrid','facets','ribbonGate'].includes(motif)){
          seg(ctx,x-5,y,x+1,-y,x+5,y);seg(ctx,x-3,0,x+3,0);
        }else seg(ctx,x-4,0,x,y,x+4,0,x,-y,x-4,0);
        if(hot)box(ctx,x-.9,-.9,1.8,1.8,light);
      }
    }else{
      // Rushes leave feathered air, breath leaves tongues that ride the lane.
      for(let i=0;i<n;i++){
        const x=(i+.54)*L/n, y=r*.77, shift=hot?Math.sin((i/n-t)*TAU)*r*.2:0;
        if(motif==='breath'){
          for(const s of [-1,1])seg(ctx,x-5,s*y*.34,x-1,s*y*.82+shift,x+6,shift);
        }else if(motif==='claw'){
          for(const d of [-3,0,3])seg(ctx,x-3+d,y,x+3+d,-y);
        }else seg(ctx,x-6,-y+shift,x+3,shift,x-6,y+shift);
      }
    }
  }else{
    for(let i=0;i<n;i++){
      const a=i*TAU/n+(kind==='book'?0:t*(kind==='star'?-.35:.9));
      const h=inner+(r-inner)*(.21+.38*(hot?t:1-t)), edge=inner+(r-inner)*.88;
      ctx.save();ctx.rotate(a);
      if(kind==='book'){
        ctx.translate(edge-2,0);ctx.rotate(Math.PI/2);
        ctx.strokeRect(-2.4,-2,4.8,4);
        if(['stamp','lock','index'].includes(motif))seg(ctx,-1.6,0,-.4,1,1.7,-1);
        else seg(ctx,-1.1,0,1.1,0);
      }else if(kind==='star'){
        if(['contract','stamp','dice'].includes(motif)){
          seg(ctx,h,-2,edge,-2,edge,2,h,2);
          if(motif==='dice')box(ctx,h+2,-.7,1.4,1.4,light);
        }else seg(ctx,h,0,edge-3,-2,edge,0,edge-3,2,h,0);
        if(hot)box(ctx,edge-2,-.8,1.6,1.6,ink);
      }else seg(ctx,h,-2,edge-3,1,edge,0,edge-2,-3);
      ctx.restore();
    }
  }
  ctx.restore();
}
function field(ctx,f){
  if(G.xcHit.expired(f))return false;
  const p=f.xcVisual?.plan||{prefix:'',motif:'rail',ink:f.color,light:'#fff2f1'};
  const hot=f.t>=f.delay, u=cap(f.t/Math.max(f.delay,.01)), fade=1-cap((f.t-f.delay)/Math.max(.03,f.duration));
  // Art always clips against the source hitbox and room; no painted hazard in safe gaps.
  const visualOnly=f.dmg<=0, shape=G.xcHit.kind(f), sector=shape==='sector', linear=shape==='line';
  const r=f.r, a0=sector?-f.arc/2:0, a1=sector?f.arc/2:TAU;
  const w=f.starWeapon||(p.prefix==='武'?Number(p.id.slice(1)):0);
  const style=f.comboStyle||(w?fieldKinds[weaponMotion[w-1]]:p.prefix==='星'?starFields[Number(p.id.slice(1))-1]:null);
  const accent=w?(weaponInk[weaponMotion[w-1]]?.[0]||f.color||p.ink):starColor[style]||f.color||p.ink;
  const m=f.dragonStyle==='breath'?'breath':f.dragonStyle==='script'?'stitch':f.starStyle==='imprint'?'imprint':p.motif;
  ctx.save();
  const room=f.boss.room;
  ctx.beginPath();ctx.rect(room.px,room.py,room.pw,room.ph);ctx.clip();
  ctx.translate(f.x,f.y);ctx.rotate(G.xcHit.angle(f));
  if(f.returnPath){
    const {speed,curve,duration}=f.returnPath, rr=speed/curve, arc=curve*duration;
    ctx.globalAlpha=hot?.45:.58+u*.31;ctx.strokeStyle=G.xcHit.cue;ctx.lineWidth=1.25;
    ctx.setLineDash([3,3]);ctx.beginPath();
    for(let j=0;j<=32;j++){
      const theta=arc*j/32,x=rr*Math.sin(theta),y=rr*(1-Math.cos(theta));
      if(!j)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    const x=rr*Math.sin(arc),y=rr*(1-Math.cos(arc));ctx.lineTo(0,0);ctx.stroke();
    ctx.setLineDash([]);ctx.fillStyle=p.light;
    for(const [xx,yy] of [[x,y],[x*.56,y*.56]])ctx.fillRect(xx-1.3,yy-1.3,2.6,2.6);
    ctx.restore();return true;
  }
  G.xcHit.trace(ctx,f);
  if(visualOnly){
    ctx.strokeStyle=G.xcHit.cue;ctx.fillStyle=G.xcHit.cue;
    ctx.globalAlpha=hot?.55:.66;ctx.lineWidth=1;ctx.setLineDash([2,4]);
    if(linear&&!f.slow){seg(ctx,0,0,f.length,0);ctx.setLineDash([]);seg(ctx,f.length-5,-3,f.length,0,f.length-5,3);}
    else ctx.stroke();
    ctx.setLineDash([]);ctx.font='8px sans-serif';
    ctx.translate(linear?Math.min(f.length*.45,27):0,linear?-5:-r*.64);ctx.rotate(-G.xcHit.angle(f));
    ctx.fillText(f.guide||(f.slow?'减速':linear?'移动':'演出'),0,0);
    ctx.restore();return true;
  }
  ctx.fillStyle=accent;ctx.globalAlpha=hot?.14+fade*.24:.12+u*.13;
  G.xcHit.fillDanger(ctx);ctx.clip();
  ctx.globalAlpha=hot?.61+fade*.27:.72+u*.22;
  ctx.strokeStyle=hot?p.light:accent;ctx.lineWidth=hot?2.5:1.55;
  ctx.setLineDash(hot?[]:[4,2.5]);ctx.stroke();ctx.setLineDash([]);
  G.bossArt.boundary(ctx,'star',hot,u,fade);
  if(linear&&!(f.length<=18))G.bossArt.directionTrail(ctx,{x:0,y:0},{x:f.length,y:0},r,u,'star',hot);
  if(hot&&linear)G.bossArt.released(ctx,'star',{x:f.length*.64,y:0,w:Math.min(94,f.length),h:r*1.68,life:1-fade,asset:p.ink==='#8cd8ff'?'ice':undefined});
  if(style)starDetail(ctx,f,style,linear,sector,a0,a1,hot,u,fade,accent,p.light);
  else if(f.dragonStyle==='impact'&&!linear&&!sector){
    const t=hot?1-fade:u;
    // An inward iris points out the landing during descent, then becomes
    // an outward ground shock without changing the hit time or reach.
    const k=r*(hot?.28+.68*t:.90-.59*t);
    ctx.globalAlpha=hot?.89-.48*t:.47+.34*t;ctx.strokeStyle=hot?'#fff2f2':'#dfccff';
    ctx.lineWidth=hot?2.4:1.2;
    for(let i=0;i<6;i++){
      ctx.save();ctx.rotate(i*TAU/6);
      seg(ctx,k-4,-4,k,0,k-4,4);
      if(hot){
        const crack=Math.min(r*.94,k+8);
        seg(ctx,Math.max(0,k-9),0,k-5,-3,k-2,2,crack,0);
      }
      ctx.restore();
    }
    round(ctx,k);
    if(hot&&t<.30){ctx.globalAlpha=.8*(1-t/.30);ctx.strokeStyle='#fff7e4';round(ctx,r*(.50+t));}
  }
  else if(m==='stitch'&&linear){
    surface(ctx,'book',m,f.length,r,hot,hot?1-fade:u,accent,'#ffe2ad');
  }
  else if(linear&&f.length>0){
    const head=f.length*(hot?1:u);
    if(hot&&!visualOnly){
      // Keep the persistent boundary visible while the impact travels within it.
      const front=f.length*Math.min(1,(1-fade)*1.55+.10);
      ctx.globalAlpha=fade*.79;ctx.strokeStyle=p.light;ctx.lineWidth=1.15;
      if(m==='breath'){
        const width=r*(.48+.38*fade), tip=Math.max(0,front);
        ctx.globalAlpha=fade*.64;ctx.strokeStyle='#d9c2fa';ctx.fillStyle='#aa82df';
        ctx.beginPath();ctx.moveTo(0,0);
        for(let x=0;x<tip;x+=7)ctx.lineTo(x,Math.min(width,1+x*.12)*(1+.20*Math.sin(x*.22-f.t*34)));
        ctx.lineTo(tip,0);
        for(let x=tip;x>0;x-=7)ctx.lineTo(x,-Math.min(width,1+x*.12)*(1+.19*Math.cos(x*.22-f.t*36)));
        ctx.closePath();ctx.fill();ctx.stroke();
        ctx.globalAlpha=fade*.95;ctx.strokeStyle='#fff5e6';ctx.lineWidth=2.1;
        ctx.beginPath();
        for(let x=0;x<tip;x+=5)ctx.lineTo(x,Math.sin(x*.17-f.t*28)*width*.23*Math.min(1,x/14));
        ctx.stroke();
      }else if(m==='rail'){
        for(const d of [-1,1])seg(ctx,0,d*r*.34,front,d*r*.28);
      }else if(['blade','cross','claw','tail','dash'].includes(m)){
        for(const d of [-1,1])seg(ctx,Math.max(0,front-35),d*r*.49,front,0,Math.max(0,front-7),-d*r*.55);
      }else{
        for(const d of [-1,1])seg(ctx,Math.max(0,front-25),d*r*.55,front,d*r*.32);
      }
    }
    ctx.strokeStyle=hot?p.light:accent;ctx.lineWidth=hot?1.55:.8;
    seg(ctx,0,0,head,0);
    const interval=Math.max(13,f.length/9);
    for(let x=7;x<f.length;x+=interval){
      const progress=x/head;
      if(!hot&&progress>1.12)continue;
      ctx.globalAlpha=hot?(.31+fade*.58):.38+.31*u;
      if(m==='breath'&&hot&&!visualOnly){
        for(const d of [-1,1]){
          const y=Math.sin(x*.18+f.t*30+d*.8)*r*.65;
          seg(ctx,x-6,y+d*1.8,x,y+d*.6,x+4,y-d*.5);
        }
      }else{
        ctx.save();ctx.translate(x,0);mark(ctx,m,Math.min(4.1,r*.77),accent,p.light,f.t*6+x*.15);ctx.restore();
      }
    }
  }else{
    ctx.strokeStyle=hot?p.light:accent;ctx.lineWidth=hot?1.7:1;
    const inner=Math.max(f.inner||0,r-(hot?2:3));
    round(ctx,inner,a0,mix(a0,a1,hot?1:u));
    if(hot&&!visualOnly){
      const ring=(f.inner||0)+(r-(f.inner||0))*(.32+.68*(1-fade));
      ctx.globalAlpha=fade*.76;round(ctx,ring,a0,a1);
      if(sector){
        ctx.lineWidth=1.4;
        for(let i=0;i<3;i++){
          const r2=(f.inner||0)+(r-(f.inner||0))*(.50+i*.17);
          round(ctx,r2,mix(a0,a1,(1-fade)*.6),mix(a0,a1,.46+(1-fade)*.54));
        }
      }else if(['crack','fall','dive','stamp'].includes(m)){
        const k=(f.inner||0)+(r-(f.inner||0))*(.50+(1-fade)*.47);
        ctx.lineWidth=1.35;
        for(let i=0;i<7;i++){
          ctx.save();ctx.rotate(i*TAU/7+.19);
          seg(ctx,k*.40,0,k*.61,-1.8,k*.79,.9,k,0);ctx.restore();
        }
      }
    }
    if(shape==='sector'){
      for(const a of [mix(a0,a1,.24),mix(a0,a1,.50),mix(a0,a1,.76)]){
        ctx.save();ctx.rotate(a);ctx.translate(r*.68,0);mark(ctx,m,Math.min(4.2,r*.15),accent,p.light,f.t*5);ctx.restore();
      }
    }else if(!f.inner){
      ctx.globalAlpha=hot?.81:.62;mark(ctx,m,Math.min(7,r*.45),accent,p.light,u*TAU);
    }
  }
  if(!visualOnly&&!hot){
    ctx.globalAlpha=.65;ctx.strokeStyle=p.light;ctx.lineWidth=1;
    if(linear){
      const edge=r*.79,x=f.length*u;
      for(const d of [-1,1])seg(ctx,Math.max(0,x-5),d*edge,x,d*edge,x,d*(edge-3));
    }else{
      const a=mix(a0,a1,u);
      const r0=Math.max(f.inner||0,r-5);
      seg(ctx,Math.cos(a)*r0,Math.sin(a)*r0,Math.cos(a)*(r-1),Math.sin(a)*(r-1));
    }
  }
  if(f.beat){
    const x=linear?7:0, y=linear?0:-r*.46;
    ctx.translate(x,y);if(linear)ctx.rotate(-f.angle);
    ctx.globalAlpha=1;box(ctx,-4,-4,8,8,'#211f36');
    ctx.fillStyle='#fff0d9';ctx.font='bold 7px sans-serif';ctx.textAlign='center';ctx.fillText(String(f.beat),0,2.3);
  }
  ctx.restore();return true;
}
function object(ctx,o,time){
  const cast=o.xcVisual;if(!cast)return;
  const age=time-o.xcVisualBorn, u=cap(age/.28), late=cap((o.until-time)/.24);
  const p=cast.plan,r=o.r;
  ctx.save();ctx.translate(o.x,o.y);
  if(o.boss?.def.xc==='book'&&(o.xcType==='page'||o.xcType==='screen')){
    const active=cast.events.some(e=>e.type==='field'&&!e.obj.dead&&e.obj.source===o);
    if(active){
      // Four open corners are an interaction marker, not a warning ring.
      const d=r+3+(1-smooth(u))*5,h=o.xcType==='screen'?22:14;
      ctx.globalAlpha=(o.flashT>0?1:.68)*late;ctx.strokeStyle='#ffda93';ctx.lineWidth=1;
      for(const k of [-1,1]){
        seg(ctx,k*(d-4),-h,k*d,-h,k*d,-h+4);
        seg(ctx,k*(d-4),2,k*d,2,k*d,-2);
      }
    }
  }
  if(o.motion){
    ctx.globalAlpha=.48;ctx.rotate(o.motion.a);ctx.strokeStyle=p.ink;
    for(const y of [-r*.43,r*.43])seg(ctx,-r-8,y,-r-1,y);
  }else if(u<1||late<1){
    const t=u<1?u:late;
    ctx.globalAlpha=Math.sin(t*Math.PI)*.77;
    for(const dir of [-1,1]){
      page(ctx,dir*(2+r*.83*(1-t)),-5-5*t,Math.max(2.5,r*.32),p.ink,p.light,.2+.8*t);
    }
  }
  ctx.restore();
}
function projectile(ctx,b){
  const cast=b.xcVisual;if(!cast||b.delay>0)return false;
  const p=cast.plan,w=b.starWeapon||(p.prefix==='武'?Number(p.id.slice(1)):0);
  const size=b.size, paperShot=b.shape==='diamond'&&b.xcOwner.def.xc==='book';
  const frozen=w===27;
  if(b.team==='e'&&(frozen||b.xcOwner?.def.xc==='star'&&[15,16,45,46].includes(w))&&
     G.bossArt.tracer(ctx,b,'star',frozen?'ice':'comet'))return true;
  const arrowW=[13,14,15,16,45,46,48,58].includes(w);
  const brass=[17,18,19,20,36,41,42,43,59].includes(w);
  const thrown=w===21||w===22||w===23||w===24||p.id==='星07';
  const wind=b.shape==='diamond'&&!thrown&&!paperShot;
  const tail=Math.min(23,Math.max(3,b.speed*.085),b.speed*b.t);
  const r=Math.max(1.45,size), returnSpin=thrown&&w!==23?b.t*14:0;
  ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.ang);
  ctx.globalAlpha=.58;ctx.strokeStyle=p.ink;ctx.lineWidth=paperShot?.9:1.5;
  seg(ctx,-tail,0,-r*.65,0);
  if(wind||frozen||paperShot){seg(ctx,-tail*.64,-r*.52,-r*.5,-r*.52);seg(ctx,-tail*.64,r*.52,-r*.5,r*.52);}
  if(tail>5){
    const pulse=.60+.40*Math.sin(b.t*28);
    ctx.globalAlpha=.36+pulse*.19;ctx.strokeStyle=paperShot?'#ffeab2':p.light;ctx.lineWidth=.65;
    if(paperShot||wind){
      seg(ctx,-tail*.92,-r*.44,-tail*.59,0,-tail*.92,r*.44);
    }else{
      const x=-tail*(.42+pulse*.18);seg(ctx,x-2,0,x-.4,0);
      if(brass)seg(ctx,x-3,r*.36,x-1,r*.36);
    }
  }
  ctx.globalAlpha=1;ctx.lineWidth=.75;ctx.strokeStyle='#222038';
  if(paperShot){
    ctx.rotate(Math.sin(b.t*17)*.30);page(ctx,0,0,r*.86,b.color,p.light,.70+.28*Math.cos(b.t*17));
  }else if(thrown){
    ctx.rotate(returnSpin);ctx.scale(.42,.42);
    weapon(ctx,w||22,b.color,p.light);
  }else if(w===47){
    ctx.fillStyle='#b4a493';ctx.beginPath();ctx.arc(0,0,r*.8,0,TAU);ctx.fill();ctx.stroke();
    box(ctx,-r*.36,-r*.42,r*.55,1.2,'#fff0c5');
  }else if(arrowW){
    const cross=[15,16,45,46].includes(w), length=r*(cross?2.7:3.5);
    ctx.strokeStyle=cross?'#e2cda7':'#f5d297';seg(ctx,-length,0,r,0);
    poly(ctx,'#e9f0f2',r*1.28,0,r*.18,-r*.42,r*.18,r*.42);
    seg(ctx,-length,-r*.36,-length+r*.85,0,-length,r*.36);
  }else if(brass){
    const scatter=w===19||w===43, tracer=w===20||w===42;
    ctx.globalAlpha=tracer?.65:.29;ctx.strokeStyle=tracer?'#bff4ff':'#ffce79';ctx.lineWidth=1.05;
    seg(ctx,-tail*(tracer?1.65:.69),0,0,0);
    ctx.globalAlpha=1;box(ctx,-r*.7,-r*(scatter?.35:.23),r*(scatter?1.05:1.65),r*(scatter?.7:.46),'#fff0b3');
  }else if(wind||frozen){
    poly(ctx,b.color,-r,-r*.80,r*.98,0,-r,r*.80,-r*.31,0);
    ctx.strokeStyle=p.light;seg(ctx,-r*.25,-r*.32,r*.70,0,-r*.25,r*.32);
  }else if(b.shape==='arrow'){
    poly(ctx,b.color,-r*1.55,-r*.29,r*.35,-r*.32,r*1.18,0,r*.35,r*.32,-r*1.55,r*.29);
    box(ctx,r*.33,-.49,r*.60,.98,p.light);
  }else{
    poly(ctx,b.color,-r,-r*.45,r*.55,-r*.68,r*.98,0,r*.55,r*.68,-r,r*.45);
    box(ctx,-r*.19,-.58,r*.80,1.16,p.light);
  }
  ctx.restore();return true;
}
function floating(ctx,f,q,lift,life){
  const p=f.xcVisual?.plan;if(!p||!['sword','axe','hammer','gun','bow','rocket','shield','lantern','paperweight'].includes(f.kind))return false;
  const id=p.id, w=f.arsenalIndex||(p.prefix==='武'?Number(id.slice(1)):
    f.kind==='gun'?(id==='星04'?19:20):f.kind==='sword'?2:f.kind==='shield'?29:
    f.kind==='rocket'?26:f.kind==='bow'?(starWeapon[id]||15):starWeapon[id]);
  if(!w)return false;
  const style=weaponMotion[w-1], colors=weaponInk[style]||[p.ink,p.light];
  const ahead=f.charge?cap((G.st.time-f.start)/f.charge):cap(life*3);
  const cutting=['slice','cleave','chop','hook','flail','whip','wire','club','saw'].includes(style);
  const striking=['crush','pound','spade','pick'].includes(style);
  const poking=['jab','thrust','lance','fork','charge','fence','bayonet','javelin','punch'].includes(style);
  const ranged=['draw','longbow','bolt','crank','revolver','burst','scatter','rifle','beam','frost','cannon','flare'].includes(style);
  const n=G.st.time, release=f.field
    ?pulseAt(f.field.t-f.field.delay)
    :f.xcVisual.events.reduce((v,e)=>{
      if(e.type!=='shot'&&e.type!=='field'||!valid(e))return v;
      const o=e.obj,d=eventAge(e,n), at=o.xcStart||o;
      return Math.hypot(at.x-f.q.x,at.y-f.q.y)<34?Math.max(v,pulseAt(d)):v;
    },0);
  const flight=f.go!=null&&n>=f.go, set=smooth(ahead), sgn=(w%2?1:-1);
  let tilt=(1-set)*-.24, dx=0, dy=0;
  if(cutting)tilt=sgn*(-1.18*set+release*2.12);
  if(poking)dx=-set*8+release*16;
  if(striking){tilt=-1.38*set+release*1.8;dy=-13*set+18*release;}
  if(ranged){dx=-release*(style==='cannon'?11:style==='scatter'?9:5);tilt=-release*(style==='revolver'?.48:.13);}
  if(style==='parry'||style==='wall'){dx=8*set+release*7;tilt=style==='wall'?0:-.40+release*.7;}
  if(style==='sling'||style==='curve'||style==='spin')tilt=life*(style==='sling'?TAU:2.2);
  if(style==='lob')tilt=-.65*(1-set)+.55*release;
  if(style==='rocket')tilt=-Math.sin(Math.PI*life)*.2;
  if(flight&&f.kind!=='rocket'){tilt=0;dx=0;dy=0;}
  ctx.save();ctx.translate(q.x,q.y-7-lift+dy);ctx.rotate(w>=65?0:f.a+tilt);ctx.translate(dx,0);
  const scale=w>=65?1:(f.arsenalSlot===0?1.10:.89)+set*.16;
  ctx.scale(scale,scale);
  if(cutting&&release>.05&&!flight){
    ctx.globalAlpha=release*.61;ctx.strokeStyle=colors[1];ctx.lineWidth=style==='whip'||style==='wire'?.85:2.4;
    round(ctx,shapes[w-1][1]+5,sgn>0?-1.12:-.15,sgn>0?.14:1.12);
  }
  ctx.globalAlpha=(.64+.36*cap(life*9))*(.48+.52*smooth((1-life)/.17));
  weapon(ctx,w,colors[0],colors[1]);
  if(['draw','longbow','bolt','crank'].includes(style)&&!flight){
    ctx.strokeStyle=colors[1];ctx.lineWidth=1;
    seg(ctx,-9*set,-1,5,0);ctx.fillStyle=colors[1];ctx.fillRect(4,-.6,3,1.2);
    if(style==='crank'){ctx.beginPath();ctx.arc(-7,1,3,-1,3.7*set);ctx.stroke();}
  }else if(ranged&&release>.12){
    const x=shapes[w-1][1]+1;
    const r=style==='scatter'||style==='cannon'?8:style==='beam'?10:5;
    ctx.globalAlpha=release*.92;ctx.strokeStyle=colors[1];
    for(const j of [-1,0,1])seg(ctx,x,0,x+r,j*r*.45);
    box(ctx,-4,-8*release-1,2,1.5,'#f2bb68');
  }
  if(flight&&f.kind==='rocket'){
    ctx.fillStyle=colors[1];ctx.fillRect(-12-3*Math.sin(life*35),-1,5,2);
  }
  ctx.restore();return true;
}
function lock(ctx,e,phase,t){
  const p=e.xcVisual?.plan;if(!p)return;
  ctx.save();ctx.translate(e.player.x,e.player.y+2);
  ctx.globalAlpha=(phase==='release'?.92:.64);
  if(e.seal){
    ctx.strokeStyle=p.ink;ctx.setLineDash([2,3]);seg(ctx,0,0,e.seal.x-e.player.x,e.seal.y-e.player.y-2);ctx.setLineDash([]);
    for(const d of [-1,1])page(ctx,d*(phase==='release'?10:19-8*t),-1,6,p.ink,p.light,d*(.68+t*.32));
  }else if(e.hiddenControl){
    const r=phase==='release'?15:24-9*t;
    ctx.strokeStyle=p.light;ctx.lineWidth=1.35;
    for(const d of [-1,1]){
      ctx.save();ctx.scale(d,1);seg(ctx,0,6,r,-3,r+7,-11,r+3,4,r-3,9,0,6);ctx.restore();
    }
    mark(ctx,'claw',4,p.ink,p.light,t*TAU);
  }else for(let i=0;i<4;i++){
    ctx.rotate(Math.PI/2);ctx.save();ctx.translate(0,-(phase==='release'?12:17-t*5));
    mark(ctx,'lock',2.9,p.ink,p.light,t*TAU);ctx.restore();
  }
  ctx.restore();
}
function slot(b,i,time){
  const side=i%2?1:-1, row=i>>1, t=time*2.1+i*1.16;
  return {x:b.x+side*(21+row*12+2.5*Math.cos(t)),y:b.y-4-row*15+3.4*Math.sin(t),
    rot:side*(.46+row*.27)+Math.sin(t)*.16,side,row};
}
function holstered(ctx,b,i,time,sealed,weaponId,position=slot(b,i,time)){
  const {x,y,rot,row}=position;
  const ink=sealed?'#c8b7fb':row?'#83bfef':'#a2b4ff';
  ctx.save();
  ctx.globalAlpha=.30;ctx.strokeStyle=ink;ctx.lineWidth=.8;
  seg(ctx,b.x+(x-b.x)*.54,b.y-7,x,y-3);
  ctx.translate(x,y-2);ctx.rotate(rot);ctx.globalAlpha=sealed?.76:.90;
  if(typeof weaponId==='string'&&G.xcStarCombos.items[weaponId]){
    ctx.rotate(-rot);G.xcStarCombos.draw(ctx,{device:weaponId,parked:true,arsenalSlot:i},{x:0,y:6},time);
  }else{
    ctx.scale(.76,.76);
    weapon(ctx,typeof weaponId==='number'?weaponId:[2,15,20,5][i],ink,'#f0f4ff');
  }
  ctx.restore();
}
G.xcVisuals={holstered,slot,weapon,plans,begin,tag,withCast,active:()=>current,describe,caster,pose,link,field,object,projectile,floating,lock,surface,presence,pressureState};
})();
