'use strict';
(() => {
  function describe(d,boss){
    return boss ? (G.trialBossGuide(d) || G.nativeBossGuide(d)) : G.weaponGuide(d);
  }
  function appendParagraph(detail,text){
    const p=document.createElement('p');
    const label=/^([^。！？；：]{1,20}?)(?:：|｜| · )(.+)$/u.exec(text);
    if(label){
      const bold=document.createElement('b');
      bold.textContent=label[1];p.append(bold,document.createTextNode(label[2]));
    }else p.textContent=text;
    detail.append(p);
  }
  function drawStand(ctx,x,y){
    ctx.save();ctx.translate(x,y);
    const slab=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
    slab('#26313c',-12,3,25,5);slab('#697982',-11,2,22,3);slab('#475361',-7,-6,14,9);slab('#8a9a9c',-6,-6,3,9);
    slab('#313e4d',-14,-7,28,4);slab('#a3a99b',-13,-9,26,3);
    for(const side of [-1,1]){ctx.save();ctx.scale(side,1);ctx.fillStyle='#814b32';ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(1,-14);ctx.lineTo(11,-16);ctx.lineTo(12,-11);ctx.closePath();ctx.fill();ctx.fillStyle='#f0dda8';ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(1,-15);ctx.lineTo(10,-17);ctx.lineTo(11,-12);ctx.closePath();ctx.fill();slab('#bb996e',3,-14,5,1);ctx.restore();}
    slab('#a94541',2,-12,2,5);ctx.restore();
  }
  function open(onClose, initialId, returnLabel){
    if(document.getElementById('dungeon-catalog'))return;
    const root=document.createElement('section');root.id='dungeon-catalog';root.setAttribute('role','dialog');root.setAttribute('aria-label','暮潮图鉴');
    root.innerHTML='<header><strong>暮潮图鉴</strong><nav><button>武器</button><button>首领</button><button>隐藏首领</button><button>5.5星武器</button></nav><button class="leave">返回大厅</button></header><main><aside></aside><article></article></main>';
    document.body.append(root);
    const tabs=[...root.querySelectorAll('nav button')],list=root.querySelector('aside'),detail=root.querySelector('article');
    const close=()=>{G.hiddenBossCodex.stop();root.remove();document.removeEventListener('keydown',key,true);onClose();};
    // 武器实验室入口:六星武器(5.5 档及以上)可以直接进图鉴里的打靶场。
    function openLab(id){
      const lab=G.hero6&&G.hero6.lab;
      if(!lab||typeof lab.open!=='function')return false;
      if(typeof lab.available==='function'&&!lab.available())return false;
      const scene=(G.mainAPI&&G.mainAPI.getScene)?G.mainAPI.getScene():null;
      const reopen=()=>{
        if(scene&&G.mainAPI&&G.mainAPI.setScene)G.mainAPI.setScene(scene);
        G.dungeonCatalog.open(onClose,id,returnLabel);
      };
      close();                                  // 先收起图鉴,免得挡住实验室
      if(!lab.open(id,reopen))reopen();
      return true;
    }
    function key(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}}
    document.addEventListener('keydown',key,true);
    root.querySelector('.leave').onclick=close;
    if(returnLabel)root.querySelector('.leave').textContent=returnLabel;
    function selectTab(boss,selectedId,hiddenOnly=false,halfOnly=false){
      G.hiddenBossCodex.stop();
      list.replaceChildren();list.scrollTop=0;
      tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===(halfOnly?3:hiddenOnly?2:Number(boss)))));
      const defs=halfOnly
        ? (G.halfStarWeapons?G.halfStarWeapons().slice():[])
        : Object.values(boss?G.reg.bosses:G.reg.weapons).filter(d=>(boss||d.id!==G.moonAscension.weaponId)&&(!hiddenOnly||G.arenaMonsters.bossTier(d)==='隐藏首领'));
      if(!boss)defs.sort((a,b)=>(a.rarity||1)-(b.rarity||1));
      let active,initial;
      for(const d of defs){
        const btn=document.createElement('button');btn.textContent=d.name;list.append(btn);if(d.id===selectedId)initial=btn;
        btn.onclick=()=>{
          active?.removeAttribute('aria-current');active=btn;btn.setAttribute('aria-current','true');
          G.hiddenBossCodex.stop();detail.replaceChildren();detail.scrollTop=0;
          const tag=document.createElement('small');tag.textContent=boss?d.title||'地穴首领':(G.weaponStars?G.weaponStars(d):'★'.repeat(d.rarity||1));detail.append(tag);
          const title=document.createElement('h2');title.textContent=d.name;detail.append(title);
          if(boss)G.hiddenBossCodex.mount(detail,d);
          for(const line of describe(d,boss))appendParagraph(detail,line);
          if(!boss&&d.hero6&&G.hero6&&G.hero6.lab&&!d.noDrop&&(d.rarity||0)>=5.5&&
             (!G.hero6.lab.available||G.hero6.lab.available())){
            const labBtn=document.createElement('button');
            labBtn.type='button';labBtn.textContent='进实验室';
            labBtn.style.marginTop='1em';labBtn.style.borderColor='#64736d';
            labBtn.onclick=()=>openLab(d.id);
            detail.append(labBtn);
          }
        };
      }
      (initial||list.firstElementChild)?.click();
      if(initial)initial.scrollIntoView({block:"nearest"});
    }
    tabs[0].onclick=()=>selectTab(false);tabs[1].onclick=()=>selectTab(true);tabs[2].onclick=()=>selectTab(true,undefined,true);tabs[3].onclick=()=>selectTab(false,undefined,false,true);selectTab(!!G.reg.bosses[initialId],initialId);
  }
  G.dungeonCatalog={open,drawStand,describe};
})();
