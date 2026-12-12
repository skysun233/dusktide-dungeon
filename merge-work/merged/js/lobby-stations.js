'use strict';
(() => {
  const stations = [
    ['vendor',47,75,'局外升级','老乔的工坊','#d0985b'],
    ['altar',93,75,'献祭祭台','金币升级角色','#c293c7'],
    ['fishMarket',47,123,'鱼缸证券所','行情、委托与兑换','#7dc7b8'],
    ['teamStation',93,123,'AI 协同战','招募一位队友','#bacd91'],
    ['bellArena',47,171,'沉钟斗技场','观战与预测','#d9ab6d'],
    ['lobbyMage',93,171,'大法师','月夜晚星 · 开局祝福','#a994c3'],
    ['codexStand',307,75,'武器图鉴','武器与首领','#e3c68f'],
    ['heroCodex',353,75,'角色图鉴','查看当前角色','#8dacbf'],
    ['records',307,123,'战绩石碑','查看冒险记录','#9daeb1'],
    ['ach',353,123,'成就','查看勋章','#d8b872'],
    ['difficultyStation',307,171,'难度石碑','切换普通或困难','#8fb8a6'],
    ['exitLobby',353,171,'返回主菜单','离开大厅','#8aabbc'],
    ['daily',135,64,'每日挑战','开启每日冒险','#d8ac6a'],
    ['trialStation',200,64,'试炼之地','开启首领试炼','#ae8ec4'],
    ['continue',265,64,'继续上一局','继续未结束的冒险','#d0ae72'],
    ['portal',200,203,'出发冒险','进入地穴','#9ac5ac'],
  ];

  G.lobbyStations = (coop, hasSave) => stations
    .filter(([kind]) => !(coop && ['fishMarket','teamStation','bellArena','continue'].includes(kind)))
    .map(([kind,x,y,label,desc,color]) => ({
      kind,x,y,label:coop && kind==='exitLobby'?'退出联机':label,desc,color,
      hide:kind==='continue'?()=>!hasSave():null,
    }));

  const brass = '#b7945c', lamp = '#f1ce88', shade = '#171c1a';
  G.drawLobbyStation = (ctx, {kind,x,y,color}, focused) => {
    const r = (ink,dx,dy,w,h) => {ctx.fillStyle=ink;ctx.fillRect(x+dx,y+dy,w,h);};
    const arch = (inside,top=-26) => {
      r(shade,-12,top+6,24,-top-4);
      r('#46554a',-10,top+3,20,-top-2);
      r('#667163',-7,top,14,5);
      r('#889180',-7,top,13,1);
      r('#202c29',-7,top+6,14,-top-6);
      r(inside,-5,top+8,10,-top-9);
      r('#939680',-11,top+10,3,2);
      r('#939680',8,top+10,3,2);
      r(lamp,-13,top+15,2,3);
      r(lamp,11,top+15,2,3);
    };
    r('#0d13128e',-17,3,35,5);
    r(shade,-15,0,30,5);
    r('#655d48',-14,-1,28,2);
    r('#383d31',-12,1,24,2);
    r(focused?lamp:color,-12,3,24,1);

    switch(kind) {
      case 'portal':
        arch('#244b43',-14);
        r('#498577',-5,-9,10,2);
        r('#78ad8e',-3,-7,8,2);
        r('#bad8a8',-2,-5,5,1);
        r('#446450',-8,-2,16,2);
        break;
      case 'trialStation':
      case 'exitLobby':
        arch(kind==='trialStation'?'#48384f':'#302923');
        if(kind==='trialStation'){
          r(color,-1,-16,2,10); r(color,-4,-12,8,2);
          r('#dfcaf2',0,-13,1,2);
        } else {
          for(const dx of [-4,-1,2]) r('#5a4933',dx,-17,2,16);
          r(lamp,3,-9,2,2);
        }
        break;
      case 'vendor':
        G.drawTerrainObject(ctx,'brazier',x-9,y+1,15,16);
        G.drawTerrainObject(ctx,'weaponForge',x+6,y+1,23,23);
        break;
      case 'fishMarket':
        r(shade,-14,-19,28,20); r(brass,-13,-18,26,2);
        r('#254848',-11,-16,22,10); r('#347b74',-10,-14,20,7);
        r('#91ba91',-10,-8,20,2); r('#c6d997',-1,-11,6,2);
        r(lamp,2,-12,4,1); r('#204743',-8,-10,2,3);
        r('#99d6c4',-7,-14,1,1); r('#a68960',-12,-6,24,3);
        break;
      case 'teamStation':
        r('#593f2d',-8,-21,2,22);
        r('#333f31',-6,-22,15,12); r('#6c845a',-5,-21,13,10);
        r('#a6b77b',-5,-21,12,1); r(lamp,-1,-19,5,1);
        r('#d9cd91',1,-18,1,5); r('#a7a893',8,-10,1,8);
        r('#76684d',4,-8,9,2);
        break;
      case 'bellArena':
        r('#343630',-12,-24,3,25); r('#343630',9,-24,3,25);
        r('#665944',-13,-24,26,4); r(brass,-12,-24,24,1);
        r(lamp,-2,-19,4,2); r('#9c6b40',-5,-17,10,8);
        r('#c69957',-4,-16,6,6); r('#e0b977',-7,-10,14,2);
        r('#755338',-2,-8,4,3);
        break;
      case 'codexStand':
        r('#554332',-9,-13,18,13); r('#967455',-12,-14,24,4);
        r('#3e342d',-1,-10,2,9);
        r('#c9b58e',-10,-18,9,5); r('#e4d6a7',1,-18,9,5);
        r('#845d45',-1,-17,2,6);
        r('#8b806a',-8,-16,6,1); r('#a39172',3,-16,5,1);
        r(color,2,-14,1,4);
        break;
      case 'heroCodex':
        r('#443b32',-10,-22,20,22);
        r('#a18355',-9,-21,18,15);
        r('#263d45',-7,-19,14,11);
        r(color,-2,-17,4,4); r('#c1d0cd',-4,-12,8,3);
        r('#6e563d',-12,-6,24,3);
        break;
      case 'records':
      case 'difficultyStation':
      case 'altar':
        r('#343b36',-9,-18,18,17);
        r('#555d51',-8,-21,16,18);
        r('#737b68',-5,-23,10,3); r('#8a8b73',-7,-20,14,1);
        r('#3b4941',-5,-17,10,10);
        r(color,-1,-16,2,7); r(color,-4,-14,8,2);
        for (const [dx,dy] of [[-7,-8],[-7,-12],[5,-16],[6,-7]]) r('#90917a',dx,dy,2,1);
        r('#726447',-11,-4,22,3);
        if(kind==='altar'){
          r('#6b5d48',-12,-9,2,5); r('#6b5d48',10,-9,2,5);
          r(lamp,-12,-11,2,2); r(lamp,10,-11,2,2);
        }
        break;
      case 'ach':
      case 'daily':
        r('#4b3930',-11,-22,22,22);
        r(brass,-10,-21,20,2);
        r('#77634a',-8,-17,16,12);
        r(kind==='daily'?'#b9a786':'#53483e',-7,-16,14,10);
        if(kind==='daily'){
          for(const dx of [-5,0,5])for(const dy of [-13,-10])r('#736a53',dx,dy,2,1);
          r('#b65b4c',-5,-13,2,2);
        } else {
          r(lamp,-2,-15,4,7);r(brass,-5,-13,10,3);r(lamp,-4,-8,8,1);
        }
        break;
      case 'continue':
        G.drawTerrainObject(ctx,'closedChest',x,y+2,24,24);
        break;
    }
  };

  G.drawLobbySign = (ctx,{x,y,label,color},focused) => {
    ctx.save();
    ctx.textAlign='center';ctx.font='bold 6px "Microsoft YaHei",sans-serif';
    const w=Math.ceil(ctx.measureText(label).width)+7;
    ctx.fillStyle='#141916';ctx.fillRect(x-w/2,y+6,w,9);
    ctx.fillStyle=focused?lamp:'#6d6346';ctx.fillRect(x-w/2,y+6,w,1);
    ctx.fillStyle=focused?'#fff1cb':color;ctx.fillText(label,x,y+13);
    ctx.restore();
  };

  G.drawLobbyHud = (ctx,hero) => {
    const plaque=(x,w,label,textColor)=>{
      ctx.fillStyle='#1b241fe8';ctx.fillRect(x,10,w,25);
      ctx.fillStyle='#897652';ctx.fillRect(x,10,w,1);
      ctx.textAlign='center';ctx.font='bold 13px "Microsoft YaHei",sans-serif';
      ctx.fillStyle=textColor;ctx.fillText(label,x+w/2,27);
    };
    ctx.save();
    G.hudBegin(ctx,'gems');plaque(16,101,'宝石 '+G.save.gems,'#c5e1eb');ctx.restore();
    G.hudBegin(ctx,'bank');plaque(124,112,'金币 '+(G.save.coinBank||0),'#f2cf87');ctx.restore();
    G.hudBegin(ctx,'selected');plaque(G.W/2-79,158,'出战 · '+hero.name,'#f0d8a5');ctx.restore();
    ctx.restore();
  };

  G.drawLobbyPrompt = (ctx,label,desc) => {
    ctx.save();
    ctx.textAlign='center';ctx.font='bold 16px "Microsoft YaHei",sans-serif';
    const title=G.touchMode?label:'[ E ]  '+label;
    ctx.font='13px "Microsoft YaHei",sans-serif';
    const subWidth=ctx.measureText(desc).width;
    ctx.font='bold 16px "Microsoft YaHei",sans-serif';
    const w=Math.max(ctx.measureText(title).width,subWidth)+32;
    const x=(G.W-w)/2,y=G.H-43;
    ctx.fillStyle='#181e1bf2';ctx.fillRect(x,y,w,42);
    ctx.fillStyle=brass;ctx.fillRect(x,y,w,1);
    ctx.fillStyle='#ffe8b0';ctx.fillText(title,G.W/2,y+17);
    ctx.font='13px "Microsoft YaHei",sans-serif';ctx.fillStyle='#d1d9c7';ctx.fillText(desc,G.W/2,y+34);
    ctx.restore();
  };
})();
