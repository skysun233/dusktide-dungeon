'use strict';
(() => {
  // The client runs the native draw routines. Reconnect their references to its own
  // players, rooms and actors, including shared sources used by multi-stage attacks.
  const systems = ['xc','sy','lunar','suzu','wunai','lanyu'];
  const unsafe = new Set(['constructor','prototype','__proto__']);
  const localOnly = new Set(['timers','jobs','trace','eventsLog','rng','mapCanvas','callbacks','images','debugLog']);
  const hiddenKey = /^(xc|suzu|wunai|lanyu|moon|meng|mg|sy|finale|manifest|star|dive|bossArt|qinyin|bladeReply)/;
  const activeEnemy = e => e.boss || e.def?.hardFinal || Object.keys(e).some(k => hiddenKey.test(k));
  const activeMisc = e => hiddenKey.test(e.kind) || Object.keys(e).some(k => hiddenKey.test(k));
  const absent = Symbol('no visual data');
  const registries = ['bosses','enemies','weapons','heroes','buffs'];
  let definitions;
  function definitionMap(){
    if(!definitions){
      definitions=new WeakMap();
      registries.forEach((name,i)=>{for(const [id,def] of Object.entries(G.reg[name]))definitions.set(def,[8,i,id]);});
    }
    return definitions;
  }
  function capture(st,uid){
    if(!systems.some(k=>st[k])&&!st.boss?.def?.hardFinal&&st.boss?.def?.id!=='boss11')return null;
    const refs=new WeakMap(), nodes=[], handles=[];
    const enemies=st.enemies.filter(e=>!e.dead),bullets=st.bullets.filter(e=>!e.dead);
    refs.set(st,[7,0]);refs.set(st.map,[7,1]);
    function index(list,tag,identify){list.forEach((o,i)=>{refs.set(o,[tag,identify?uid(o):i]);handles.push(o);});}
    index(st.players,1);index(st.rooms,2);index(enemies,3,true);index(st.props.filter(e=>!e.dead),4,true);index(st.misc.filter(e=>!e.dead&&activeMisc(e)),5,true);index(bullets,6);
    function value(o){
      if(o==null||typeof o==='string'||typeof o==='boolean')return o??null;
      // Native telegraphs compare exact deadlines. Rounding a deadline and its clock
      // independently can hide the last warning ring for a complete displayed frame.
      if(typeof o==='number')return Number.isFinite(o)?o:[9,Number.isNaN(o)?0:o>0?1:-1];
      if(typeof o!=='object')return absent;
      const ref=refs.get(o)||definitionMap().get(o);if(ref)return ref;
      const proto=Object.getPrototypeOf(o);
      const type=Array.isArray(o)?1:o instanceof Set?2:o instanceof Map?3:o instanceof WeakSet?4:o instanceof WeakMap?5:proto===Object.prototype||proto===null?0:-1;
      if(type<0)return absent;
      const pos=nodes.length,record=type?[]:{};
      refs.set(o,[0,pos]);nodes.push([type,record]);
      if(!type){for(const key of Object.keys(o))field(record,key,o[key]);}
      else if(type===1||type===2){for(const entry of o){const v=value(entry);if(v!==absent)record.push(v);}}
      else if(type===3){for(const [k,v] of o){const a=value(k),b=value(v);if(a!==absent&&b!==absent)record.push([a,b]);}}
      else for(const entry of handles)if(o.has(entry)){
        if(type===4)record.push(refs.get(entry));
        else {const v=value(o.get(entry));if(v!==absent)record.push([refs.get(entry),v]);}
      }
      return [0,pos];
    }
    function field(record,key,v){
      if(localOnly.has(key)||unsafe.has(key)||v===undefined)return;
      const out=value(v);if(out!==absent)record[key]=out;
    }
    function fields(o,include){const out={};for(const k of Object.keys(o))if(include(k))field(out,k,o[k]);return out;}
    const state={};for(const k of systems)if(st[k])field(state,k,st[k]);
    const actorSkip=new Set(['def','sprite','hero','weapons','mods','moveCds','caches','_poseVisual']);
    const misc=st.misc.filter(e=>!e.dead&&activeMisc(e)).map(e=>[uid(e),fields(e,k=>!actorSkip.has(k))]);
    const actor=enemies.filter(activeEnemy).map(e=>[uid(e),fields(e,k=>k==='hero'||(k==='weapons'&&e.xcEcho)||!actorSkip.has(k))]);
    const props=st.props.filter(e=>!e.dead&&(activeMisc(e)||['bossHouse','suzu','wunai','lanyu'].includes(e.kind))).map(e=>[uid(e),fields(e,k=>!actorSkip.has(k))]);
    const player=st.players.map(e=>fields(e,k=>hiddenKey.test(k)));
    const shot=[];bullets.forEach((e,i)=>{if(activeMisc(e))shot.push([i,fields(e,k=>!actorSkip.has(k))]);});
    return {state,actor,props,misc,player,shot,nodes};
  }
  const supplementalKeys=new WeakMap();
  function apply(st,data){
    for(const k of systems)st[k]=null;
    for(const actor of [...st.players,...st.enemies]){const prior=supplementalKeys.get(actor);if(prior)for(const k of prior)if(hiddenKey.test(k))delete actor[k];}
    if(!data)return;
    const actors=new Map(st.enemies.map(e=>[e.uid,e])),props=new Map(st.props.map(e=>[e.uid,e])),misc=new Map(st.misc.map(e=>[e.uid,e]));
    for(const [uid] of data.misc)if(!misc.has(uid)){const obj={uid};st.misc.push(obj);misc.set(uid,obj);}
    const builders=[()=>({}),()=>[],()=>new Set(),()=>new Map(),()=>new WeakSet(),()=>new WeakMap()];
    const nodes=data.nodes.map(([t])=>builders[t]());
    function value(v){
      if(!Array.isArray(v))return v;
      const [type,i]=v;
      switch(type){
        case 0:return nodes[i];case 1:return st.players[i];case 2:return st.rooms[i];
        case 3:return actors.get(i);case 4:return props.get(i);case 5:return misc.get(i);
        case 6:return st.bullets[i];case 7:return i?st.map:st;
        case 8:return G.reg[registries[i]]?.[v[2]];case 9:return i>0?Infinity:i<0?-Infinity:NaN;
      }
    }
    function assign(target,record){if(target)for(const k of Object.keys(record))if(!unsafe.has(k))target[k]=value(record[k]);}
    data.nodes.forEach(([type,raw],i)=>{
      const node=nodes[i];
      if(type===0)assign(node,raw);
      else if(type===1)for(const v of raw)node.push(value(v));
      else if(type===2||type===4)for(const v of raw){const k=value(v);if(k!=null)node.add(k);}
      else for(const [a,b] of raw){const k=value(a);if(k!=null)node.set(k,value(b));}
    });
    assign(st,data.state);
    for(const [n,v] of data.actor){const actor=actors.get(n);assign(actor,v);if(actor)supplementalKeys.set(actor,Object.keys(v));}
    for(const [n,v] of data.props){
      const prop=props.get(n);assign(prop,v);if(prop?.kind==='bossHouse')prop.sprite=prop.boss?.def.houseSprite;
    }
    for(const [n,v] of data.misc)assign(misc.get(n),v);
    for(const [n,v] of data.shot)assign(st.bullets[n],v);
    data.player.forEach((v,i)=>{assign(st.players[i],v);supplementalKeys.set(st.players[i],Object.keys(v));});
  }
  function enemyDefinition(id){
    const registered=G.reg.enemies[id]||G.reg.bosses[id];if(registered)return registered;
    if(/^sy_index_[0-2]$/.test(id)){const i=Number(id.slice(-1));return {id,syIndex:i,name:['巡察鸮·蓝索引','复写狐·橙索引','护航龟·绿索引'][i],sprite:G.xcSprites.book};}
    if(id.startsWith('xc_echo_')){const hero=G.reg.heroes[id.slice(8)];if(hero)return {id,name:hero.name,sprite:hero.sprite};}
  }
  G.partyEncounter={capture,apply,enemyDefinition};
})();
