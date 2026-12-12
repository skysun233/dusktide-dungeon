'use strict';
(() => {
  const qinyin=['交错音墙','召唤熊卫','折影换位','裂音扫射','追谱落铃','召唤兔刺客','铃音指令','玩偶屋列阵','提屋投掷',
    '回响 · 弹幕潮','召唤羊牧师','双旋回音','急救铃 · 呼唤小羊','召唤小马 · 缎带冲锋'];
  const calls={
    boss_xingchen:['star','weapons','finalStar','finalPair'],
    boss_xc_dragon:['dragon','dragonLegacy','duo','finalDragon','finalPair'],
    boss_xc_book:['book','bookLegacy','duo','finalBook'],
  };
  function list(def){
    const id=def.id;
    const entry=(key,name,phase,extra)=>({key,name,phase,...extra});
    if(id==='boss11'){
      const unique=[...new Set(def.phases.flatMap(p=>p.moves))];
      let legacyIndex=0;
      return [
        ...unique.map((m,i)=>entry(String(i),m.name||qinyin[legacyIndex++],def.phases.findIndex(p=>p.moves.includes(m)))),
        entry(String(unique.findIndex(m=>m.id==='noteTide')),'终章 · 暮金弹幕潮',2,{group:'finale'}),
        entry('backbeat','间拍音符',null,{description:'两次主招式之间发出的音符散射'}),
      ];
    }
    if(id==='boss12')return G.sy.skills.map(key=>entry(key,G.sy.labels[key],null));
    if(id==='boss_meng')return G.meng.moves.map(m=>entry(m.id,m.name,m.phase,
      {description:m.response,seconds:Math.max(9,Math.ceil(m.duration+3))}));
    if(id==='boss_lanyu'){
      const kit=G.lanyu;
      return [
        ...Object.entries(kit.cards).map(([key,[name]])=>entry(key,name,
          kit.finale.includes(key)?2:kit.decks.findIndex(deck=>deck.includes(key)))),
        ...Object.entries(kit.previewGlyphs).map(([key,phase])=>entry(key,'成字·'+kit.letters[key],phase,{group:'glyph'})),
        entry('current','暗流追击',null,{group:'extra'}),
        ...kit.previewSupport.map((name,i)=>entry(String(i),name,null,{group:'support',description:'蓝钰与梦共同出战时触发'})),
      ];
    }
    if(id==='boss_wunai'||id==='boss_suzu'){
      const kit=id==='boss_wunai'?G.wunai:G.suzu;
      return Object.entries(kit.names).map(([key,name])=>entry(key,name,
        kit.decks?.findIndex(d=>d.includes(key))??null));
    }
    if(id==='boss_lunordia'||id==='boss_wanxing'){
      const groups=G.lunar.skillGroups;
      return Object.entries(groups).flatMap(([form,deck])=>
        (id==='boss_wanxing'?['wanxing','shared'].includes(form):form!=='wanxing')?
          deck.filter(name=>name!=='续页'||id==='boss_lunordia')
            .map(name=>entry(name,name,{umbrella:0,blade:1,staff:2,trueform:2}[form]??null,{form})):[]);
    }
    return (calls[id]??[]).flatMap(group=>Object.values(G.xc.catalog[group]).map(m=>{
      const joint=group==='duo'||group==='finalPair'||m.joint||m.id.startsWith('合');
      return entry(m.id,m.name,null,{group,joint,seconds:Math.max(8,Math.ceil(m.dur+4))});
    }));
  }
  G.codexSkillIndex={list};
})();
