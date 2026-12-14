'use strict';
(() => {
  const H=G.hero6, TAU=Math.PI*2;
  const palettes={
    steel:['#cdd6e3','#c75b66','#e8b85c'],
    ice:['#a8d8ff','#927ad1','#e4fbff'],
    clock:['#54d1c0','#1c827d','#9af5e0'],
    arrow:['#7aa85a','#cfe3a8','#f0d060'],
    rivet:['#e8b84b','#5577a0','#7ec8ff'],
    steam:['#c84b4b','#ff8a5a','#ffe9cf'],
    note:['#d6a8e0','#8a5aa0','#ffd86b'],
    wok:['#f0c050','#fa7146','#f8f4ec'],
  };
  const rect=(ctx,x,y,w,h)=>ctx.fillRect(Math.round(x-w/2),Math.round(y-h/2),w,h);
  function line(ctx,x,y,u,v){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();}
  function ring(ctx,r,from=0,to=TAU){ctx.beginPath();ctx.arc(0,0,r,from,to);ctx.stroke();}
  function diamond(ctx,r){
    ctx.beginPath();ctx.moveTo(r,0);ctx.lineTo(0,r*.52);ctx.lineTo(-r,0);ctx.lineTo(0,-r*.52);ctx.closePath();ctx.stroke();
  }
  function snow(ctx,r){
    for(let i=0;i<6;i++){
      ctx.rotate(TAU/6);
      line(ctx,0,0,r,0);
      ctx.beginPath();ctx.moveTo(r*.65,-r*.19);ctx.lineTo(r*.81,0);ctx.lineTo(r*.65,r*.19);ctx.stroke();
    }
  }
  function note(ctx,x,y){
    rect(ctx,x-1,y+1,4,3);
    rect(ctx,x+1,y-2,1,6);
    rect(ctx,x+2,y-4,3,1);
  }
  function sparks(ctx,shape,r,q,n=8){
    const color=palettes[shape];
    for(let i=0;i<n;i++){
      const angle=(i+.2)*TAU/n+q*.95,reach=r*(.34+.52*q+(i%3)*.09);
      ctx.fillStyle=color[i%color.length];
      rect(ctx,Math.cos(angle)*reach,Math.sin(angle)*reach,i%3===0?3:1.5,1.5);
    }
  }
  function cue(ctx,z,q,shape){
    const color=palettes[shape],r=z.radius, expansion=r*(.55+.45*q);
    const hold=z.skin==='holdCue';
    ctx.strokeStyle=color[1];ctx.fillStyle=color[2];
    ctx.lineWidth=hold?1.35:.9;
    ctx.rotate(z.ang||0);
    switch(shape){
      case 'steel':
        ctx.strokeStyle=color[0];
        for(let i=0;i<3;i++){
          ring(ctx,expansion*(.72+.14*i),-.75-i*.09,.75+i*.09);
          rect(ctx,expansion*.7,-10+i*10,2,2);
        }
        break;
      case 'ice':
        ctx.strokeStyle=color[2];
        ctx.rotate(q*.35);
        snow(ctx,expansion);
        break;
      case 'clock':
        ctx.strokeStyle=color[0];
        diamond(ctx,expansion);
        ctx.rotate(Math.PI*.5);diamond(ctx,expansion*.54);
        line(ctx,0,0,expansion*.85,-expansion*.2);
        break;
      case 'arrow':
        ctx.strokeStyle=color[2];
        for(let i=0;i<3;i++){
          const l=expansion*(.28+i*.25);
          ctx.beginPath();ctx.moveTo(l*.42,-l*.45);ctx.lineTo(l,0);ctx.lineTo(l*.42,l*.45);ctx.stroke();
        }
        break;
      case 'rivet':
        ctx.strokeStyle=color[2];
        diamond(ctx,expansion*.91);
        for(let i=0;i<4;i++){ctx.rotate(Math.PI/2);line(ctx,expansion*.7,0,expansion*.98,0);}
        break;
      case 'steam':
        ctx.strokeStyle=color[1];
        for(let i=-1;i<=1;i++){
          ctx.beginPath();ctx.moveTo(-2,i*4);ctx.quadraticCurveTo(expansion*.46,i*9-expansion*.25,expansion,i*10);ctx.stroke();
          rect(ctx,expansion*(.45+q*.3),i*8,2,2);
        }
        break;
      case 'note':
        ctx.strokeStyle=color[0];
        for(let i=0;i<3;i++){
          const x=expansion*.35+i*4;
          note(ctx,x,-5+i*4);ring(ctx,x,-.86,.86);
        }
        break;
      case 'wok':
        ctx.strokeStyle=color[2];ring(ctx,expansion,-.9,.9);
        for(let i=-2;i<=2;i++){
          const a=i*.28;
          rect(ctx,Math.cos(a)*expansion*.77,Math.sin(a)*expansion*.77,2,2);
        }
        break;
    }
    if(hold)sparks(ctx,shape,r,q,9);
  }
  function branch(ctx,z,q,shape){
    const color=palettes[shape],r=z.radius,k=H.ease(Math.min(1,q*3));
    const alternate=z.variant===1;
    ctx.strokeStyle=color[2];ctx.fillStyle=color[1];
    ctx.globalAlpha=(.82+.18*k)*(1-H.ease(Math.max(0,(q-.38)/.62)));
    ctx.lineWidth=2;
    if(shape==='rivet'&&alternate){
      const dx=z.x2-z.x,dy=z.y2-z.y;
      ctx.rotate(Math.atan2(dy,dx));
      const span=Math.hypot(dx,dy)*k;
      for(const y of [-4,4])line(ctx,0,y,span,y);
      for(let x=5;x<span;x+=9)line(ctx,x,-4,x+4,4);
      return;
    }
    ctx.rotate(z.ang||0);
    switch(shape){
      case 'steel':
        if(alternate){
          for(let i=-2;i<=2;i++){
            const y=i*8,x=10+7*k-Math.abs(i)*2;
            ctx.strokeRect(x-6,y-3,12,6);
            rect(ctx,x+3,y,2,2);
          }
        }else{
          for(let i=-1;i<=1;i++){
            const y=i*r*.42,head=(.52+k*.43)*r;
            line(ctx,head-r*.43,y-r*.15,head,y);
            line(ctx,head,y,head-r*.43,y+r*.15);
            rect(ctx,head+r*.12*q,y,2,2);
          }
        }
        break;
      case 'ice':
        if(alternate){
          ctx.scale(.75,1.16);
          diamond(ctx,r*(.66+.28*k));
          diamond(ctx,r*.47);
          line(ctx,0,-r*.86,0,r*.85);
          line(ctx,-r*.56,0,r*.56,0);
        }else{
          for(let i=-2;i<=2;i++){
            const y=i*r*.25,x=Math.sqrt(1-(y/r)**2)*r;
            line(ctx,-x*k,y,x*k,y);
            for(let j=0;j<3;j++)rect(ctx,(j-1)*x*.59,y-2,2,2);
          }
        }
        break;
      case 'clock':
        if(alternate){
          for(let i=-2;i<=2;i++){
            const x=i*r*.29,y=Math.abs(i)*4;
            ctx.strokeRect(x-6,y-10*k,12,20*k);
            rect(ctx,x,y,2,10*k);
          }
        }else{
          for(let i=0;i<3;i++){
            const x=(-.48+i*.38)*r+k*r*.36;
            ctx.strokeRect(x-5,-7+i*4,10,9);
            line(ctx,x-2,-3+i*4,x+2,-3+i*4);
          }
        }
        break;
      case 'arrow':
        for(const side of alternate?[-1,1]:[z.edge||1]){
          ctx.beginPath();
          ctx.moveTo(-r*.75,side*r*.52);
          ctx.quadraticCurveTo(-r*.08,side*r*(alternate?.08:.78),r*k*.81,alternate?0:side*r*.64);
          ctx.stroke();
          for(let i=1;i<=4;i++)rect(ctx,(i/5-.5)*r,side*(alternate?4+i:6+i*2),2,1.5);
        }
        break;
      case 'rivet':{
        const target=Number.isFinite(z.x2)?Math.atan2(z.y2-z.y,z.x2-z.x)-(z.ang||0):0;
        ctx.rotate(target);
        const x=r*(.45+.35*k);
        for(let i=-1;i<=1;i++)line(ctx,0,0,x,i*r*.26);
        ctx.strokeRect(x-4,-4,8,8);
        break;
      }
      case 'steam':
        for(let i=-2;i<=2;i++){
          const sign=alternate?1:-1,start=sign*5,end=sign*r*(.24+.65*k)*(1-Math.abs(i)*.12);
          ctx.beginPath();ctx.moveTo(start,i*3);
          ctx.quadraticCurveTo(end*.62,i*13,end,i*r*(alternate?.075:.18));ctx.stroke();
          rect(ctx,end,i*r*(alternate?.075:.18),2+2*q,2);
        }
        break;
      case 'note':
        ctx.strokeStyle=ctx.fillStyle=['#ff886b','#a8dcff','#b8e77f'][z.variant];
        for(let i=-2;i<=2;i++){
          const x=i*r*.31,y=Math.sin(i*1.4+q*7)*(7+k*9);
          line(ctx,x-9,y,x+9,y);note(ctx,x,y);
          if(z.variant===1)snowAt(ctx,x,y-9,4);
          else if(z.variant===2)rect(ctx,x+6,y-7,3,3);
          else line(ctx,x-3,y-5,x-6,y-12*k);
        }
        break;
      case 'wok':
        for(let i=-2;i<=2;i++){
          const x=i*r*.21;
          ctx.beginPath();ctx.moveTo(x,11);
          ctx.quadraticCurveTo(x+i*5,-8,x*(alternate?1.62:1.12),-r*k*(alternate?.62:.42)+Math.abs(i)*5);
          ctx.stroke();
          if(alternate)rect(ctx,x*1.62,-r*k*.62+Math.abs(i)*5,3,3);
        }
        if(!alternate){
          ctx.beginPath();ctx.ellipse(0,12,r*.48,5,0,0,TAU);ctx.stroke();
          ctx.beginPath();ctx.ellipse(0,17,r*.37,4,0,0,Math.PI);ctx.stroke();
        }
        break;
    }
  }
  function snowAt(ctx,x,y,r){
    ctx.save();ctx.translate(x,y);snow(ctx,r);ctx.restore();
  }
  function overlay(ctx,z,q,shape){
    const r=z.radius,color=palettes[shape];
    ctx.save();
    if(z.skin==='weaponBranch'){
      branch(ctx,z,q,shape);ctx.restore();return true;
    }
    if(z.skin==='impactCue'){
      ctx.globalAlpha=(1-q)**1.5;
      cue(ctx,{...z,radius:r*(.6+.4*q),ang:(z.ang||0)+Math.PI},q,shape);
      ctx.restore();return true;
    }
    if(z.skin==='followCue'){
      ctx.globalAlpha=1-q;cue(ctx,z,q,shape);ctx.restore();return true;
    }
    if(z.skin==='attackCue'||z.skin==='holdCue'){
      ctx.globalAlpha=1-q;
      cue(ctx,z,q,shape);
      ctx.restore();return true;
    }
    if(z.skin==='iceMeteor'){
      const fall=H.ease(q/.72),drop=(1-fall)*r*1.8;
      const body=r*(.28+.2*fall);
      ctx.globalAlpha=.30*(1-q);ctx.strokeStyle='#e4fbff';ctx.lineWidth=1;
      ctx.beginPath();ctx.ellipse(0,0,r*(.34+.36*fall),r*.22,0,0,TAU);ctx.stroke();
      ctx.translate(0,-drop);ctx.globalAlpha=Math.min(1,.36+q);
      ctx.fillStyle='#a8d8ff';ctx.strokeStyle='#e4fbff';ctx.lineWidth=1.25;
      ctx.beginPath();ctx.moveTo(0,-body);ctx.lineTo(body*.64,0);ctx.lineTo(body*.28,body*.72);
      ctx.lineTo(-body*.36,body*.68);ctx.lineTo(-body*.63,-body*.1);ctx.closePath();ctx.fill();ctx.stroke();
      for(let i=-1;i<=1;i++){rect(ctx,i*body*.4,-body-3-i*i*3,2,body*(.5+fall*.38));}
      ctx.restore();return true;
    }
    if(z.skin==='returnWok'){
      const ease=H.ease(q);
      const dx=z.x2-z.x,dy=z.y2-z.y;
      ctx.globalAlpha=.38*(1-q);ctx.strokeStyle=color[1];ctx.lineWidth=1.5;
      line(ctx,dx*Math.max(0,ease-.2),dy*Math.max(0,ease-.2),dx*ease,dy*ease);
      ctx.translate(dx*ease,dy*ease);ctx.rotate(ease*TAU*1.25);
      ctx.globalAlpha=.94;ctx.fillStyle=color[1];rect(ctx,0,0,12,6);
      ctx.fillStyle='#353142';rect(ctx,0,1,10,3);
      ctx.fillStyle=color[2];rect(ctx,-6,0,3,2);rect(ctx,6,0,3,2);
      ctx.restore();return true;
    }
    const age=z.t, spin=age*.6, long=z.dur>1;
    ctx.globalAlpha=long?.61*H.ease(age/.20)*H.ease((z.dur-age)/.24):H.ease(q/.12)*(1-q*.85);
    ctx.strokeStyle=color[2]; ctx.fillStyle=color[0];ctx.lineWidth=1.2;
    switch(z.skin){
      case 'fortress':
        for(let i=0;i<6;i++){
          ctx.rotate(TAU/6);
          ctx.strokeStyle=color[0];line(ctx,r*.72,-4,r*.94,-4);line(ctx,r*.72,4,r*.94,4);
          ctx.fillStyle=color[2];rect(ctx,r*.9,0,4,3);
        }
        ring(ctx,r*.91+Math.sin(age*4)*1.5);
        break;
      case 'quake':case 'spark':{
        const expand=r*(.22+.78*H.ease(q));
        ctx.rotate(spin-.4);
        for(let i=0;i<8;i++){
          ctx.rotate(TAU/8);
          ctx.beginPath();ctx.moveTo(expand*.24,0);ctx.lineTo(expand*.55,-4);
          ctx.lineTo(expand*.68,3);ctx.lineTo(expand*.95,0);ctx.stroke();
          ctx.fillStyle=color[i%3];rect(ctx,expand*.8-(i%2)*3,6,3,2);
        }
        break;
      }
      case 'steamBurst':case 'heat':{
        const expand=r*(long?.9:.28+.69*H.ease(q));
        for(let i=0;i<7;i++){
          const a=i*TAU/7+.22;
          const x=Math.cos(a)*expand,y=Math.sin(a)*expand*.72;
          const lift=long?4+(1+Math.sin(age*8+i))*4:4+q*19;
          ctx.strokeStyle=color[i%3];ctx.beginPath();ctx.moveTo(x*.78,y);
          ctx.quadraticCurveTo(x-3,y-lift*.60,x,y-lift);ctx.stroke();
          rect(ctx,x,y-lift-2,2,2);
        }
        break;
      }
      case 'frost':case 'iceFloor':case 'snow':{
        const zoom=r*(long?1:.5+.5*q);
        if(z.skin==='iceFloor'){
          for(let i=-2;i<=2;i++){
            const y=i*r*.28,d=r*Math.sqrt(1-(y/r)**2);
            line(ctx,-d*.85,y,d*.85,y);
            for(let j=-2;j<=2;j++)rect(ctx,j*d*.31+Math.sin(age*2+i)*3,y-2,2,2);
          }
          break;
        }
        ctx.rotate(spin);
        for(let i=0;i<6;i++){
          ctx.rotate(TAU/6);rect(ctx,zoom*.87,0,5,2);
          rect(ctx,zoom*.78,4,2,3);
        }
        if(z.skin==='snow'){ctx.globalAlpha*=.6;ring(ctx,zoom*.8);}
        break;
      }
      case 'time':
        ctx.rotate(-Math.PI/2);
        ctx.lineWidth=2;ring(ctx,r*.93,0,TAU*(1-q));
        for(let i=0;i<12;i++){ctx.rotate(TAU/12);rect(ctx,r*.97,0,3,1.5);}
        break;
      case 'stamp':case 'ghost':
        ctx.rotate(.6*age);diamond(ctx,r*.79);
        for(let i=0;i<4;i++){ctx.rotate(TAU/4);rect(ctx,r*.8,0,4,2);}
        break;
      case 'windEye':
        ctx.rotate(z.ang||0);
        for(const sign of [-1,1])for(let i=1;i<=3;i++){
          const x=(i/3-.56)*r,y=sign*r*(.29+i*.13);
          ctx.beginPath();ctx.moveTo(x-12,y);
          ctx.quadraticCurveTo(x+Math.sin(age*8+i)*6,y*.9,x+10,y*.56);ctx.stroke();
        }
        break;
      case 'windRing':
        for(let i=0;i<4;i++){
          ctx.rotate(TAU/4);
          const reach=r*(long?.67:.35+.65*q);
          ring(ctx,reach,spin+i*.07,spin+i*.07+.55);
          rect(ctx,Math.cos(spin+.52)*reach,Math.sin(spin+.52)*reach,2,2);
        }
        break;
      case 'tower':case 'bee':case 'sentryBee':case 'part':
        ctx.fillStyle=color[2];rect(ctx,r*.1,-r*.32,3,3);
        ctx.fillStyle=color[0];rect(ctx,0,r*.43,Math.max(3,r*.60),2);
        ctx.strokeStyle=color[1];line(ctx,-r*.7,r*.45,-r*.28,r*.6);
        line(ctx,r*.7,r*.45,r*.28,r*.6);
        break;
      case 'coil':
        ring(ctx,r*(.42+.5*q));
        sparks(ctx,shape,r,q,10);
        break;
      case 'stage':
        for(const side of [-1,1]){
          for(let i=0;i<3;i++){
            const x=side*r*(.74+i*.035);
            line(ctx,x,-r*.38,x,r*.38);
            rect(ctx,x,Math.sin(age*9+i*.9)*r*.32,2,6);
          }
        }
        break;
      case 'chord':case 'afterBeat':
        for(let i=0;i<8;i++){
          ctx.rotate(TAU/8);
          ctx.fillStyle=color[i%3];note(ctx,r*.82*(long?1:.44+.56*q),Math.sin(i+age*8)*3);
        }
        break;
      case 'banquet':case 'oilSplash':case 'oil':case 'meal':{
        const k=r*(long?1:.35+.65*q);
        for(let i=0;i<9;i++){
          const a=TAU*i/9,dx=Math.cos(a)*k*.72,dy=Math.sin(a)*k*.49;
          ctx.fillStyle=color[i%3];rect(ctx,dx,dy,3,2);
          if(z.skin==='banquet'){
            ctx.strokeStyle=color[2];ctx.beginPath();ctx.moveTo(dx,dy-3);
            const rise=(age*12+i*5)%14;
            ctx.quadraticCurveTo(dx+Math.sin(age*5+i)*5,dy-rise*.55,dx,dy-rise);ctx.stroke();
          }
        }
        break;
      }
      case 'slash':case 'saw':
        ctx.rotate(z.ang||0);
        for(let i=-1;i<=1;i++){
          const a=.34*i+.28*q;
          rect(ctx,Math.cos(a)*r*.83,Math.sin(a)*r*.83,3,1.5);
        }
        break;
    }
    ctx.restore();return false;
  }
  function trail(ctx,shape,b){
    const r=b.size, age=b.t||0, kind=palettes[shape]||palettes[b.shape==='hero6-pear'?'ice':'steel'];
    ctx.save();ctx.fillStyle=b.color;ctx.strokeStyle=kind[2];
    if(b.speed===0){
      ctx.globalAlpha=.44;diamond(ctx,r*(1.25+.18*Math.sin(age*8)));
      ctx.restore();return;
    }
    for(let i=0;i<4;i++){
      ctx.globalAlpha=.44-i*.09;
      const x=-r*(1.3+i), wave=Math.sin(age*19+i),y=wave*r*.48;
      switch(shape){
        case 'ice':case 'pear':
          rect(ctx,x,y,2.2,Math.max(1,2.5-i*.5));rect(ctx,x,-y+r*.7,1,2);
          break;
        case 'clock':rect(ctx,x,0,r*.58,1.5);break;
        case 'arrow':line(ctx,x,0,x-r*1.5,0);rect(ctx,x-r*.3,i%2?r*.42:-r*.42,2,1);break;
        case 'rivet':line(ctx,x+r*.3,-r*.45,x-r*.25,0);line(ctx,x-r*.25,0,x+r*.3,r*.45);break;
        case 'note':rect(ctx,x,y,2,3);rect(ctx,x-2,-y,2,1);break;
        case 'wok':rect(ctx,x,y,Math.max(1,4-i),2);break;
        default:rect(ctx,x,y,r*.75,1);break;
      }
    }
    ctx.restore();
  }
  function held(ctx,p,v,x,y,shape,rot){
    const palette=palettes[shape];
    if(!palette)return;
    const q=G.clamp(p.charge||0,0,1);
    if(q<=0&&shape!=='steam'&&shape!=='rivet')return;
    const age=H.now();
    ctx.save();ctx.translate(x,y);
    if(q>0){
      const r=5+q*5;
      ctx.save();
      ctx.globalAlpha=.22+.55*q;
      cue(ctx,{skin:'chargePreview',radius:r,ang:rot},q,shape);
      if(q===1)sparks(ctx,shape,r,.65+.15*Math.sin(age*8),4);
      ctx.restore();
    }
    if(shape==='steam'&&v.pressure>=50){
      ctx.fillStyle=palette[2];ctx.globalAlpha=.2+.25*(v.pressure/100);
      for(let i=0;i<3;i++){
        const rise=(age*14+i*3)%9;
        rect(ctx,-3+Math.sin(age*4+i),-4-rise,2+rise*.15,2);
      }
    }
    if(shape==='rivet'){
      ctx.fillStyle=palette[2];ctx.globalAlpha=v.ammoFree?.92:.45;
      rect(ctx,5+Math.sin(age*27)*2,-6,3,1);
      rect(ctx,5-Math.sin(age*27)*2,-5,2,2);
    }
    ctx.restore();
  }
  const pose={
    steel:[[3,.19,0],[5,-.16,0],[-3,-.32,-1]],
    ice:[[-1,-.12,0],[-2,-.35,-1],[-2,-.58,-3]],
    clock:[[-2,-.16,0],[-4,.09,2],[-1,.24,0]],
    arrow:[[-2,.05,0],[4,-.09,0],[-3,-.16,-1]],
    rivet:[[-2,-.05,0],[-2,-.24,1],[-3,-.3,-1]],
    steam:[[3,.23,0],[5,.12,1],[-5,.37,0]],
    note:[[1,.28,1],[2,.58,2],[-1,-.47,-2]],
    wok:[[3,.36,1],[5,-.43,-2],[1,.56,-3]],
  };
  H.art={overlay,trail,held,pose};
})();
