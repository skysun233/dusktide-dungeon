'use strict';
(() => {
  const hiddenRows={
    boss11:[
      [['熊卫震地','quake'],['裂音扫射','noteSweep'],['追谱落铃','rain'],['急救铃 · 呼唤小羊','heal']],
      [['交错音墙','noteWalls'],['回响 · 弹幕潮','noteTide'],['雾步背刺','backstab'],['双旋回音','doubleSpiral']],
      [['召唤小马 · 缎带冲锋','horse'],['玩偶屋列阵','houses'],['提屋投掷','houseThrow'],['终章 · 暮金弹幕潮','noteTide']],
    ],
    boss_meng:[
      [['屑 · 散星归杖','returnStars','梦01'],['结 · 留门','dreamGate','梦02'],['解 · 剪结','crescent','梦03'],['屑 · 截路三拍','dreamTriplet','梦33']],
      [['结 · 三角梦网','dreamWeb','梦10'],['解 · 旋剪游丝','dreamRotor','梦30'],['星环 · 微睡换环','sleep','梦37'],['梦行 · 无界','dreamStep','梦38']],
      [['解 · 松开闭环','broken','梦25'],['屿 · 潮汐换席','dreamExchange','梦31'],['结 · 双结换廊','dreamGateTurn','梦34'],['环 · 十二星落','dreamSpokes','梦36']],
    ],
    boss_lunordia:[
      [['伞尖试探','spear'],['巡星交错','cross'],['量轨狙击','moonTrack'],['迎星疏环','moonRing']],
      [['断章一线','riftSlice'],['缺月回刃','crescent'],['快慢刀','double'],['内外裂环','rift']],
      [['月下织庭','dreamWeb'],['星轨折射','moonReflect'],['错轨坠星','rain'],['万缕归一·月落星倾','moonFinal']],
    ],
    boss_wanxing:[
      [['朔月·藏迹','moonHide'],['弦月·偏轨','double'],['星墨·再画一笔','ink'],['满月·星陨','rain']],
      [['星墨·再画一笔','ink'],['弦月·偏轨','double'],['朔月·藏迹','moonHide'],['满月·星陨','rain']],
      [['满月·星陨','moonFinal'],['星墨·再画一笔','ink'],['弦月·偏轨','double'],['朔月·藏迹','moonHide']],
    ],
    boss_suzu:[
      [['fish','fish'],['skid','skid'],['prints','pawTrail'],['bank','fishBank'],['step','backstab']],
      [['zipper','zipper'],['jelly','jellySplit'],['return','fishBack'],['cans','canBomb'],['prism','jellyPrism']],
      [['bell','bellLanes'],['orbit','jelly'],['flash','flash'],['shear','tails'],['eclipse','eclipse']],
    ],
    boss_wunai:[
      [['far','riftSlice'],['scepter','scepter'],['candles','candles'],['cross','scar']],
      [['sweep','scythe'],['triangle','triangle'],['double','doubleRift'],['hooks','hooks'],['choir','choir']],
      [['rail','rail'],['stepSeal','stepSeal'],['closingRing','closingToll'],['fracture','cross'],['closingRing','closingToll']],
    ],
  };
  const stars=[
    [[1,'mirrorLane'],[2,'pinch'],[4,'starFan'],[6,'staggerRings'],[7,'returnStars']],
    [[16,'mirrorLane'],[17,'relay'],[18,'stamps'],[21,'starLantern'],[23,'corridor']],
    [[22,'book'],[25,'returnStars'],[27,'pinch'],[28,'staggerRings'],[30,'moonReflect']],
  ];
  const weapons=['w_carbine_brass','w_shotgun_popcorn','w_rifle_rivet','w_wand_mint','w_freezer_yueping',
    'w_shuriken_ninja','w_rapier_parry','w_spray_bug'];
  const asMove=([name,action,skillId])=>({name,action,skillId,cd:2.35});
  const suyan=[
    ['刺01','刺03','盾01','钩01','钩02','杖01','杖02','复01'],
    ['叶01','叶02','叶03','页02','页03','灵01','灵02','灵03','录01','伞01'],
    ['热01','连03','白01','注01','页04','锚01','墨01','签02','签01','护01'],
  ];
  function rows(id) {
    if(id==='boss12'&&G.sy?.labels)return suyan.map(deck=>deck.map(skillId=>
      asMove([G.sy.labels[skillId],'suyanCard',skillId])));
    if(id==='boss_lanyu'&&G.lanyu?.decks){
      return G.lanyu.decks.map((deck,i)=>[...deck,...i===2?G.lanyu.finale:[]].map(key=>{
        const [name,pose,steps]=G.lanyu.cards[key];
        return {name,action:'lanyuCard',cd:2.6,cardKey:key,pose,steps};
      }));
    }
    if(id==='boss_xc_dragon'||id==='boss_xc_book'){
      const catalog=G.xc?.catalog, key=id==='boss_xc_book'?'book':'dragon';
      const base=Object.values(catalog?.[key]??{}).filter(m=>m.hiddenMode);
      const legacy=Object.values(catalog?.[key+'Legacy']??{}).filter(m=>m.hiddenMode);
      if(base.length) return [base.slice(0,5),base.slice(5,10),[...base.slice(10),...legacy]].map(deck=>
        deck.map(m=>({...asMove([m.name,'xcPattern',m.id]),mode:m.hiddenMode})));
    }
    if(id==='boss_xingchen')return stars.map(deck=>deck.map(([n,action])=>
      asMove([G.xcStarCombos.rows[n][0],action,'星'+String(n).padStart(2,'0')])));
    if(!hiddenRows[id])return null;
    const lookup=id==='boss_suzu'?G.suzu?.names:id==='boss_wunai'?G.wunai?.names:null;
    return hiddenRows[id].map(deck=>deck.map(([name,...rest])=>asMove([lookup?.[name]??name,...rest])));
  }
  G.arenaSkills={rows,weapons};
})();
