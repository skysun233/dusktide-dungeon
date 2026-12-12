'use strict';
// Presentation only: no changes to definitions, collision, attacks or loot RNG.
(() => {
  const REV='item-pixels-20261110',images=new Map(),cache=new Map(),weaponRefs=new WeakMap(),errors=[];
  let manifest=null,enabled=true;
  const pages=['01-forest-enemies','02-frost-enemies','03-foundry-enemies','04-bosses','05-weapons','06-weapons','07-weapons','08-weapons','09-props','10-loot'];
  const load=key=>new Promise(resolve=>{const img=new Image();images.set(key,img);img.onload=()=>resolve(true);img.onerror=()=>{errors.push(key);resolve(false)};img.src='assets/pixel-world/'+key+'.png?v='+REV});
  G.pixelWorldStatus=()=>({ready:!!manifest&&images.size===10&&[...images.values()].every(i=>i.complete&&i.naturalWidth>0)&&!errors.length,loaded:[...images.values()].filter(i=>i.complete&&i.naturalWidth>0).length,sprites:manifest?Object.keys(manifest.sprites).length:0,errors:errors.slice(),revision:REV});
  G.setPixelWorldEnabled=value=>{enabled=!!value};
  G.pixelWorldReady=Promise.all([...pages.map(load),Promise.resolve({"revision":"item-pixels-20261110","cell":96,"sprites":{"e_b1_grunt":{"page":"01-forest-enemies","x":2,"y":2,"w":14,"h":15,"pivotX":7.0,"pivotY":15,"stepX":48},"e_b1_shooter":{"page":"01-forest-enemies","x":98,"y":2,"w":12,"h":12,"pivotX":6.0,"pivotY":12,"stepX":144},"e_b1_frog":{"page":"01-forest-enemies","x":194,"y":2,"w":12,"h":11,"pivotX":6.0,"pivotY":11,"stepX":240},"e_b1_fuzz":{"page":"01-forest-enemies","x":2,"y":98,"w":11,"h":11,"pivotX":5.5,"pivotY":11,"stepX":48},"e_b1_boar":{"page":"01-forest-enemies","x":98,"y":98,"w":15,"h":11,"pivotX":7.5,"pivotY":11,"stepX":144},"e_b1_slinger":{"page":"01-forest-enemies","x":194,"y":98,"w":13,"h":12,"pivotX":6.5,"pivotY":12,"stepX":240},"e_b1_elder":{"page":"01-forest-enemies","x":2,"y":194,"w":15,"h":14,"pivotX":7.5,"pivotY":14,"stepX":48},"e_b1_spore":{"page":"01-forest-enemies","x":98,"y":194,"w":13,"h":13,"pivotX":6.5,"pivotY":13,"stepX":144},"e_b1_vine":{"page":"01-forest-enemies","x":194,"y":194,"w":13,"h":14,"pivotX":6.5,"pivotY":14,"stepX":240},"e_b2_grunt":{"page":"02-frost-enemies","x":2,"y":2,"w":14,"h":13,"pivotX":7.0,"pivotY":13,"stepX":48},"e_b2_shooter":{"page":"02-frost-enemies","x":98,"y":2,"w":11,"h":15,"pivotX":5.5,"pivotY":15,"stepX":144},"e_b2_sprite":{"page":"02-frost-enemies","x":194,"y":2,"w":11,"h":12,"pivotX":5.5,"pivotY":12,"stepX":240},"e_b2_penguin":{"page":"02-frost-enemies","x":2,"y":98,"w":11,"h":12,"pivotX":5.5,"pivotY":12,"stepX":48},"e_b2_pillar":{"page":"02-frost-enemies","x":98,"y":98,"w":11,"h":15,"pivotX":5.5,"pivotY":15,"stepX":144},"e_b2_mage":{"page":"02-frost-enemies","x":194,"y":98,"w":12,"h":13,"pivotX":6.0,"pivotY":13,"stepX":240},"e_b2_yeti":{"page":"02-frost-enemies","x":2,"y":194,"w":17,"h":17,"pivotX":8.5,"pivotY":17,"stepX":48},"e_b2_snowman":{"page":"02-frost-enemies","x":98,"y":194,"w":10,"h":16,"pivotX":5.0,"pivotY":16},"e_b2_coreseer":{"page":"02-frost-enemies","x":194,"y":194,"w":13,"h":14,"pivotX":6.5,"pivotY":14,"stepX":240},"e_b3_grunt":{"page":"03-foundry-enemies","x":2,"y":2,"w":17,"h":16,"pivotX":8.5,"pivotY":16,"stepX":48},"e_b3_shooter":{"page":"03-foundry-enemies","x":98,"y":2,"w":14,"h":15,"pivotX":7.0,"pivotY":15,"stepX":144},"e_b3_slime":{"page":"03-foundry-enemies","x":194,"y":2,"w":11,"h":11,"pivotX":5.5,"pivotY":11,"stepX":240},"e_b3_flamehead":{"page":"03-foundry-enemies","x":2,"y":98,"w":13,"h":13,"pivotX":6.5,"pivotY":13,"stepX":48},"e_b3_mortar":{"page":"03-foundry-enemies","x":98,"y":98,"w":12,"h":13,"pivotX":6.0,"pivotY":13,"stepX":144},"e_b3_courier":{"page":"03-foundry-enemies","x":194,"y":98,"w":13,"h":12,"pivotX":6.5,"pivotY":12,"stepX":240},"e_b3_top":{"page":"03-foundry-enemies","x":2,"y":194,"w":14,"h":15,"pivotX":7.0,"pivotY":15,"stepX":48},"e_b3_welder":{"page":"03-foundry-enemies","x":98,"y":194,"w":14,"h":13,"pivotX":7.0,"pivotY":13,"stepX":144},"e_b3_canister":{"page":"03-foundry-enemies","x":194,"y":194,"w":12,"h":12,"pivotX":6.0,"pivotY":12,"stepX":240},"boss1":{"page":"04-bosses","x":2,"y":2,"w":26,"h":33,"pivotX":13.0,"pivotY":33,"stepX":48},"boss2":{"page":"04-bosses","x":98,"y":2,"w":28,"h":33,"pivotX":14.0,"pivotY":33,"stepX":144},"boss3":{"page":"04-bosses","x":194,"y":2,"w":29,"h":33,"pivotX":14.5,"pivotY":33,"stepX":240},"boss4":{"page":"04-bosses","x":290,"y":2,"w":29,"h":33,"pivotX":14.5,"pivotY":33,"stepX":336},"boss5":{"page":"04-bosses","x":2,"y":98,"w":29,"h":33,"pivotX":14.5,"pivotY":33,"stepX":48},"boss6":{"page":"04-bosses","x":98,"y":98,"w":28,"h":33,"pivotX":14.0,"pivotY":33,"stepX":144},"boss7":{"page":"04-bosses","x":194,"y":98,"w":30,"h":33,"pivotX":15.0,"pivotY":33,"stepX":240},"boss8":{"page":"04-bosses","x":290,"y":98,"w":32,"h":33,"pivotX":16.0,"pivotY":33},"boss9":{"page":"04-bosses","x":2,"y":194,"w":29,"h":33,"pivotX":14.5,"pivotY":33},"boss10":{"page":"04-bosses","x":98,"y":194,"w":31,"h":33,"pivotX":15.5,"pivotY":33},"boss_fb":{"page":"04-bosses","x":194,"y":194,"w":27,"h":33,"pivotX":13.5,"pivotY":33},"e_dummy":{"page":"04-bosses","x":290,"y":194,"w":10,"h":9,"pivotX":5.0,"pivotY":9,"stepX":336},"w_pistol_bean":{"page":"05-weapons","x":2,"y":2,"w":10,"h":6,"pivotX":5.0,"pivotY":6,"gripX":2.5,"gripY":4.5},"w_revolver_pepper":{"page":"05-weapons","x":98,"y":2,"w":20,"h":14,"pivotX":10.0,"pivotY":14,"gripX":3.5,"gripY":10.5},"w_smg":{"page":"05-weapons","x":194,"y":2,"w":13,"h":6,"pivotX":6.5,"pivotY":6,"gripX":2.5,"gripY":3.5},"w_smg_sewing":{"page":"05-weapons","x":290,"y":2,"w":13,"h":6,"pivotX":6.5,"pivotY":6,"gripX":2.5,"gripY":4.5},"w_shotgun_rusty":{"page":"05-weapons","x":2,"y":98,"w":20,"h":11,"pivotX":10.0,"pivotY":11,"gripX":4.5,"gripY":6.5},"w_shotgun_iron":{"page":"05-weapons","x":98,"y":98,"w":20,"h":13,"pivotX":10.0,"pivotY":13,"gripX":4.5,"gripY":8.5},"w_shotgun_spicy":{"page":"05-weapons","x":194,"y":98,"w":20,"h":14,"pivotX":10.0,"pivotY":14,"gripX":3.5,"gripY":10.5},"w_rifle_walnut":{"page":"05-weapons","x":290,"y":98,"w":20,"h":9,"pivotX":10.0,"pivotY":9,"gripX":5.5,"gripY":4.5},"w_rifle_burst":{"page":"05-weapons","x":2,"y":194,"w":20,"h":12,"pivotX":10.0,"pivotY":12,"gripX":5.5,"gripY":7.5},"w_sniper_eye":{"page":"05-weapons","x":98,"y":194,"w":18,"h":8,"pivotX":9.0,"pivotY":8,"gripX":5.5,"gripY":5.5},"w_laser_pen":{"page":"05-weapons","x":194,"y":194,"w":20,"h":10,"pivotX":10.0,"pivotY":10,"gripX":3.5,"gripY":7.5},"w_laser_bath":{"page":"05-weapons","x":290,"y":194,"w":20,"h":14,"pivotX":10.0,"pivotY":14,"gripX":4.5,"gripY":9.5},"w_launcher_frog":{"page":"05-weapons","x":2,"y":290,"w":20,"h":15,"pivotX":10.0,"pivotY":15,"gripX":4.5,"gripY":10.5},"w_rocket_double":{"page":"05-weapons","x":98,"y":290,"w":20,"h":13,"pivotX":10.0,"pivotY":13,"gripX":5.5,"gripY":8.5},"w_bow":{"page":"05-weapons","x":194,"y":290,"w":17,"h":20,"pivotX":8.5,"pivotY":20,"gripX":10.5,"gripY":9.5},"w_staff":{"page":"05-weapons","x":290,"y":290,"w":20,"h":12,"pivotX":10.0,"pivotY":12,"gripX":4.5,"gripY":5.5},"w_staff_homing":{"page":"06-weapons","x":2,"y":2,"w":20,"h":13,"pivotX":10.0,"pivotY":13,"gripX":3.5,"gripY":8.5},"w_sword":{"page":"06-weapons","x":98,"y":2,"w":19,"h":7,"pivotX":9.5,"pivotY":7,"gripX":3.5,"gripY":3.5},"w_knife_swift":{"page":"06-weapons","x":194,"y":2,"w":20,"h":9,"pivotX":10.0,"pivotY":9,"gripX":4.5,"gripY":4.5},"w_rapier_parry":{"page":"06-weapons","x":290,"y":2,"w":20,"h":10,"pivotX":10.0,"pivotY":10,"gripX":3.5,"gripY":4.5},"w_hammer_night":{"page":"06-weapons","x":2,"y":98,"w":19,"h":11,"pivotX":9.5,"pivotY":11,"gripX":4.5,"gripY":6.5},"w_boomerang_nana":{"page":"06-weapons","x":98,"y":98,"w":20,"h":17,"pivotX":10.0,"pivotY":17,"gripX":3.5,"gripY":12.5},"w_spray_bug":{"page":"06-weapons","x":194,"y":98,"w":20,"h":17,"pivotX":10.0,"pivotY":17,"gripX":3.5,"gripY":12.5},"w_gun_dice":{"page":"06-weapons","x":290,"y":98,"w":20,"h":14,"pivotX":10.0,"pivotY":14,"gripX":3.5,"gripY":10.5},"w_gun_rainbow":{"page":"06-weapons","x":2,"y":194,"w":15,"h":9,"pivotX":7.5,"pivotY":9,"gripX":4.5,"gripY":7.5},"w_gatling_fan":{"page":"06-weapons","x":98,"y":194,"w":20,"h":16,"pivotX":10.0,"pivotY":16,"gripX":5.5,"gripY":11.5},"w_xbow_repeater":{"page":"06-weapons","x":194,"y":194,"w":20,"h":17,"pivotX":10.0,"pivotY":17,"gripX":5.5,"gripY":10.5},"w_banner_protest":{"page":"06-weapons","x":290,"y":194,"w":18,"h":20,"pivotX":9.0,"pivotY":20,"gripX":2.5,"gripY":12.5},"w_flamethrower_doudou":{"page":"06-weapons","x":2,"y":290,"w":20,"h":15,"pivotX":10.0,"pivotY":15,"gripX":9.5,"gripY":10.5},"w_freezer_yueping":{"page":"06-weapons","x":98,"y":290,"w":20,"h":15,"pivotX":10.0,"pivotY":15,"gripX":4.5,"gripY":10.5},"w_plasma_zapper":{"page":"06-weapons","x":194,"y":290,"w":20,"h":15,"pivotX":10.0,"pivotY":15,"gripX":5.5,"gripY":10.5},"w_mop_master":{"page":"06-weapons","x":290,"y":290,"w":20,"h":13,"pivotX":10.0,"pivotY":13,"gripX":6.5,"gripY":5.5},"w_shuriken_ninja":{"page":"07-weapons","x":2,"y":2,"w":20,"h":17,"pivotX":10.0,"pivotY":17,"gripX":9.5,"gripY":7.5},"w_railgun_magnet":{"page":"07-weapons","x":98,"y":2,"w":18,"h":7,"pivotX":9.0,"pivotY":7,"gripX":3.5,"gripY":3.5},"w_clockwork_gatling":{"page":"07-weapons","x":194,"y":2,"w":20,"h":14,"pivotX":10.0,"pivotY":14,"gripX":4.5,"gripY":10.5},"w_candy_blaster":{"page":"07-weapons","x":290,"y":2,"w":20,"h":14,"pivotX":10.0,"pivotY":14,"gripX":4.5,"gripY":10.5},"w_blade_yokai":{"page":"07-weapons","x":2,"y":98,"w":20,"h":13,"pivotX":10.0,"pivotY":13,"gripX":4.5,"gripY":6.5},"w_warhammer_thunder":{"page":"07-weapons","x":98,"y":98,"w":19,"h":10,"pivotX":9.5,"pivotY":10,"gripX":5.5,"gripY":5.5},"w_saber_void":{"page":"07-weapons","x":194,"y":98,"w":20,"h":10,"pivotX":10.0,"pivotY":10,"gripX":5.5,"gripY":5.5},"w_carbine_brass":{"page":"07-weapons","x":290,"y":98,"w":17,"h":7,"pivotX":8.5,"pivotY":7,"gripX":5.5,"gripY":3.5},"w_shotgun_popcorn":{"page":"07-weapons","x":2,"y":194,"w":20,"h":13,"pivotX":10.0,"pivotY":13,"gripX":3.5,"gripY":9.5},"w_rifle_rivet":{"page":"07-weapons","x":98,"y":194,"w":17,"h":7,"pivotX":8.5,"pivotY":7,"gripX":4.5,"gripY":4.5},"w_wand_mint":{"page":"07-weapons","x":194,"y":194,"w":20,"h":12,"pivotX":10.0,"pivotY":12,"gripX":4.5,"gripY":7.5},"w_staff_hearth":{"page":"07-weapons","x":290,"y":194,"w":20,"h":16,"pivotX":10.0,"pivotY":16,"gripX":5.5,"gripY":9.5},"w_staff_evenstar":{"page":"07-weapons","x":2,"y":290,"w":20,"h":18,"pivotX":10.0,"pivotY":18,"gripX":4.5,"gripY":9.5},"w_moonnight_blessing":{"page":"07-weapons","x":98,"y":290,"w":19,"h":12,"pivotX":9.5,"pivotY":12,"gripX":8.5,"gripY":10.5},"w_sig_knight":{"page":"07-weapons","x":194,"y":290,"w":20,"h":14,"pivotX":10.0,"pivotY":14,"gripX":4.5,"gripY":6.5},"w_sig_mage":{"page":"07-weapons","x":290,"y":290,"w":20,"h":17,"pivotX":10.0,"pivotY":17,"gripX":4.5,"gripY":9.5},"w_sig_assassin":{"page":"08-weapons","x":2,"y":2,"w":20,"h":16,"pivotX":10.0,"pivotY":16,"gripX":3.5,"gripY":5.5},"w_sig_marksman":{"page":"08-weapons","x":98,"y":2,"w":17,"h":20,"pivotX":8.5,"pivotY":20,"gripX":10.5,"gripY":10.5},"w_sig_engineer":{"page":"08-weapons","x":194,"y":2,"w":20,"h":15,"pivotX":10.0,"pivotY":15,"gripX":4.5,"gripY":10.5},"w_sig_berserker":{"page":"08-weapons","x":290,"y":2,"w":20,"h":19,"pivotX":10.0,"pivotY":19,"gripX":5.5,"gripY":9.5},"w_sig_bard":{"page":"08-weapons","x":2,"y":98,"w":20,"h":15,"pivotX":10.0,"pivotY":15,"gripX":3.5,"gripY":11.5},"w_sig_chef":{"page":"08-weapons","x":98,"y":98,"w":20,"h":10,"pivotX":10.0,"pivotY":10,"gripX":5.5,"gripY":5.5},"prop:box":{"page":"09-props","x":9,"y":6,"w":78,"h":84,"pivotX":39.0,"pivotY":84},"prop:vase":{"page":"09-props","x":109,"y":6,"w":69,"h":84,"pivotX":34.5,"pivotY":84},"prop:barrel":{"page":"09-props","x":206,"y":6,"w":67,"h":84,"pivotX":33.5,"pivotY":84},"prop:poison":{"page":"09-props","x":306,"y":6,"w":60,"h":84,"pivotX":30.0,"pivotY":84},"prop:ice":{"page":"09-props","x":8,"y":102,"w":80,"h":84,"pivotX":40.0,"pivotY":84},"prop:stone":{"page":"09-props","x":117,"y":102,"w":54,"h":84,"pivotX":27.0,"pivotY":84},"prop:log":{"page":"09-props","x":198,"y":124,"w":84,"h":62,"pivotX":42.0,"pivotY":62},"prop:icespike":{"page":"09-props","x":300,"y":102,"w":71,"h":84,"pivotX":35.5,"pivotY":84},"prop:crate":{"page":"09-props","x":7,"y":198,"w":82,"h":84,"pivotX":41.0,"pivotY":84},"prop:sandstone":{"page":"09-props","x":108,"y":198,"w":72,"h":84,"pivotX":36.0,"pivotY":84},"prop:crystal":{"page":"09-props","x":202,"y":198,"w":76,"h":84,"pivotX":38.0,"pivotY":84},"prop:bone":{"page":"09-props","x":294,"y":224,"w":84,"h":58,"pivotX":42.0,"pivotY":58},"prop:spore":{"page":"09-props","x":8,"y":294,"w":80,"h":84,"pivotX":40.0,"pivotY":84},"prop:cinder":{"page":"09-props","x":104,"y":294,"w":79,"h":84,"pivotX":39.5,"pivotY":84},"prop:coil":{"page":"09-props","x":204,"y":294,"w":72,"h":84,"pivotX":36.0,"pivotY":84},"prop:rift":{"page":"09-props","x":296,"y":294,"w":79,"h":84,"pivotX":39.5,"pivotY":84},"loot:coin":{"page":"10-loot","x":2,"y":2,"w":10,"h":10,"pivotX":5.0,"pivotY":10},"loot:coin-edge":{"page":"10-loot","x":98,"y":2,"w":5,"h":10,"pivotX":2.5,"pivotY":10},"loot:coin-pile":{"page":"10-loot","x":194,"y":2,"w":14,"h":10,"pivotX":7.0,"pivotY":10},"loot:gem":{"page":"10-loot","x":290,"y":2,"w":12,"h":9,"pivotX":6.0,"pivotY":9},"loot:heart":{"page":"10-loot","x":2,"y":98,"w":11,"h":12,"pivotX":5.5,"pivotY":12},"loot:energy":{"page":"10-loot","x":98,"y":98,"w":10,"h":12,"pivotX":5.0,"pivotY":12},"loot:ammo":{"page":"10-loot","x":194,"y":98,"w":11,"h":10,"pivotX":5.5,"pivotY":10},"loot:hud-heart":{"page":"10-loot","x":290,"y":98,"w":10,"h":9,"pivotX":5.0,"pivotY":9},"loot:shield":{"page":"10-loot","x":2,"y":194,"w":10,"h":10,"pivotX":5.0,"pivotY":10},"loot:energy-cell":{"page":"10-loot","x":98,"y":194,"w":9,"h":11,"pivotX":4.5,"pivotY":11},"loot:key":{"page":"10-loot","x":194,"y":194,"w":13,"h":9,"pivotX":6.5,"pivotY":9},"loot:health-orb":{"page":"10-loot","x":290,"y":194,"w":10,"h":9,"pivotX":5.0,"pivotY":9},"loot:armor-shard":{"page":"10-loot","x":2,"y":290,"w":10,"h":9,"pivotX":5.0,"pivotY":9},"loot:muzzle":{"page":"10-loot","x":98,"y":290,"w":10,"h":10,"pivotX":5.0,"pivotY":10},"loot:bullet":{"page":"10-loot","x":194,"y":290,"w":11,"h":6,"pivotX":5.5,"pivotY":6},"loot:sentry":{"page":"10-loot","x":290,"y":290,"w":12,"h":11,"pivotX":6.0,"pivotY":11},"w_pistol":{"page":"05-weapons","x":2,"y":2,"w":20,"h":15,"pivotX":10.0,"pivotY":15,"aliasOf":"w_pistol_bean","gripX":4.5,"gripY":10.5}}}).then(data=>{manifest=data}).catch(()=>errors.push('atlas.json'))]).then(()=>{
    for(const w of Object.values(G.reg.weapons)){if(w.sprite&&manifest?.sprites[w.id])weaponRefs.set(w.sprite,w)}
    return G.pixelWorldStatus();
  });
  function sprite(id,tint,solidTint=false,frame=0){
    if(!enabled||!manifest?.sprites[id])return null;
    const r=manifest.sprites[id],page=images.get(r.page);if(!page?.complete||!page.naturalWidth)return null;
    const x=frame&&r.stepX!==undefined?r.stepX:r.x;
    const key=id+(tint||'')+(solidTint?'solid':'')+(x===r.x?'':'/step');if(cache.has(key))return cache.get(key);
    const canvas=document.createElement('canvas');canvas.width=r.w;canvas.height=r.h;
    const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
    const material=id.startsWith('w_')||id.startsWith('loot:')?'metal':'cloth';
    ctx.drawImage(G.pixelArtFrame(page,x,r.y,r.w,r.h,id.startsWith('prop:')?42:r.h,material),0,0,r.w,r.h);
    if(tint){ctx.globalCompositeOperation='source-atop';ctx.fillStyle=tint;ctx.globalAlpha=solidTint||tint==='#ffffff'?1:.42;ctx.fillRect(0,0,r.w,r.h)}
    cache.set(key,canvas);return canvas;
  }
  function dimensions(image,maxW,maxH){const scale=Math.min(maxW/image.width,maxH/image.height);return {w:image.width*scale,h:image.height*scale}}
  G.pixelSpriteRect=id=>manifest?.sprites[id]||null;
  G.drawPixelEnemy=(ctx,e,frame)=>{
    const frozen=e.status?.freeze?.t>0;
    const img=sprite(e.def.id,e.flashT>0?'#ffffff':frozen?'#9adfff':null,false,frozen?0:frame);
    if(!img)return null;
    const scale=e.elite?1.25:1,d=dimensions(img,e.size*(e.boss?2.8:2.6)*scale,e.size*(e.boss?3.5:3.4)*scale);
    const ground=e.y+e.size*.7-(e.hop||0);
    ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(e.x,ground);
    ctx.scale(e.facing<0?-1:1,1);
    ctx.drawImage(img,-d.w/2,-d.h,d.w,d.h);ctx.restore();return ground-d.h;
  };
  const legacyDraw=G.drawSpr;
  G.drawSpr=(ctx,spr,x,y,options={})=>{
    const def=weaponRefs.get(spr),img=def&&sprite(def.id,options.flash?'#ffffff':null);
    if(!img)return legacyDraw(ctx,spr,x,y,options);
    const oldW=Math.max(...spr.rows.map(r=>r.length)),oldH=spr.rows.length;
    const maxW=def.id==='w_sword'?20:Math.max(11,Math.min(26,oldW*1.25));
    const d=dimensions(img,maxW,Math.max(6,Math.min(18,oldH*1.5)));
    const rect=manifest.sprites[def.id];
    const grip=options.held&&Number.isFinite(rect.gripX)&&Number.isFinite(rect.gripY);
    const px=grip?rect.gripX/img.width:options.rot!==undefined?(options.px??.5):.5;
    const py=grip?rect.gripY/img.height:.5;
    ctx.save();ctx.imageSmoothingEnabled=false;ctx.globalAlpha=options.alpha===undefined?1:options.alpha;
    ctx.translate(x,y);
    if(options.rot!==undefined){ctx.rotate(options.rot);if(options.flipV)ctx.scale(1,-1)}else if(options.flip)ctx.scale(-1,1);
    ctx.drawImage(img,-d.w*px,-d.h*py,d.w,d.h);
    ctx.restore();return true;
  };
  const obstacleCache=new Map(),obstacleMetrics=[];
  let clarityEnabled=false;
  G.setObstacleClarityEnabled=value=>{clarityEnabled=!!value};
  G.obstacleClarityStatus=()=>({enabled:clarityEnabled,cached:obstacleCache.size,metrics:obstacleMetrics.slice()});
  function obstacleArt(kind,biome,solid){
    const key=kind+'|'+biome+'|'+solid;if(obstacleCache.has(key))return obstacleCache.get(key);
    const base=sprite('prop:'+kind);if(!base)return null;
    const image=document.createElement('canvas');image.width=base.width;image.height=base.height;
    const c=image.getContext('2d');
    c.drawImage(base,0,0);
    let pixels;
    try { pixels=c.getImageData(0,0,image.width,image.height); }
    catch(error) {
      if (error.name!=='SecurityError') throw error;
      obstacleCache.set(key,null);
      return null;
    }
    let before=0,after=0,count=0;
    for(let i=0;i<pixels.data.length;i+=4){
      if(!pixels.data[i+3])continue;
      const r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2],l=.2126*r+.7152*g+.0722*b;
      before+=l;count++;
      if(l>30){
        let rr=r*1.2+7,gg=g*1.2+7,bb=b*1.2+7;
        if(['log','box','barrel'].includes(kind)){rr+=10;gg+=2;bb-=6;}
        if(kind==='crate'&&biome===3){gg+=6;bb+=15;}
        pixels.data[i]=Math.min(242,rr);pixels.data[i+1]=Math.min(242,gg);pixels.data[i+2]=Math.min(242,bb);
      }
      after+=.2126*pixels.data[i]+.7152*pixels.data[i+1]+.0722*pixels.data[i+2];
    }
    c.putImageData(pixels,0,0);
    const pad=4,out=document.createElement('canvas');out.width=image.width+pad*2;out.height=image.height+pad*2;
    const ctx=out.getContext('2d');
    const contour=(radius,color)=>{
      const layer=document.createElement('canvas');layer.width=out.width;layer.height=out.height;const q=layer.getContext('2d');
      for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++)if(Math.abs(x)+Math.abs(y)<=radius+1)q.drawImage(image,pad+x,pad+y);
      q.globalCompositeOperation='source-in';q.fillStyle=color;q.fillRect(0,0,out.width,out.height);ctx.drawImage(layer,0,0);
    };
    const edge=['#dfbd8b','#dfc394','#add3de','#acd3e8','#b6dce4','#dfc99d','#dfc799','#aed6dd','#e4c990','#dbc69b'][Math.max(0,Math.min(9,biome-1))];
    contour(solid?4:3,'#14151b');contour(solid?2:1,edge);ctx.drawImage(image,pad,pad);
    const result={image:out,base,pad};obstacleCache.set(key,result);
    obstacleMetrics.push({kind,biome,solid,beforeLuma:+(before/count).toFixed(1),afterLuma:+(after/count).toFixed(1)});
    return result;
  }
  G.drawPixelProp=(ctx,pr)=>{
    const img=sprite('prop:'+pr.kind,pr.flashT>0?'#ffffff':null);if(!img)return false;
    const d=dimensions(img,pr.solid?17:15,pr.solid?24:21);
    ctx.save();ctx.imageSmoothingEnabled=false;
    const x=Math.round(pr.x-d.w/2),feet=pr.y+(pr.solid?7:5),y=Math.round(feet-d.h);
    if(clarityEnabled){
      const art=obstacleArt(pr.kind,G.st.biome||1,!!pr.solid);
      ctx.fillStyle=pr.solid?'rgba(0,0,0,.65)':'rgba(0,0,0,.42)';
      ctx.fillRect(Math.round(pr.x-d.w*.42),Math.round(feet-1),Math.round(d.w*.84),2);
      if(art){const sx=d.w/art.base.width,sy=d.h/art.base.height;ctx.drawImage(art.image,x-art.pad*sx,y-art.pad*sy,art.image.width*sx,art.image.height*sy);}
      if(!art||pr.flashT>0)ctx.drawImage(img,x,y,d.w,d.h);
    }else ctx.drawImage(img,x,y,d.w,d.h);
    ctx.restore();return true;
  };
  G.drawPixelPickup=(ctx,pk)=>{
    const coinEdge=pk.type==='coin'&&Math.floor((G.st.time||0)*6+pk.x)%3===1;
    const img=sprite('loot:'+(coinEdge?'coin-edge':pk.type));if(!img)return false;
    const max={coin:[7,7],gem:[8,9],heart:[11,14],energy:[9,14],ammo:[10,10]}[pk.type]||[10,10],d=dimensions(img,...max);
    const bob=Math.sin(G.st.time*4+pk.x*.3)*1.2;
    ctx.save();ctx.imageSmoothingEnabled=false;ctx.fillStyle='rgba(0,0,0,.3)';ctx.fillRect(pk.x-3,pk.y+3,6,1);
    ctx.drawImage(img,pk.x-d.w/2,pk.y+bob-d.h/2,d.w,d.h);ctx.restore();return true;
  };
  G.drawPixelHudIcon=(ctx,kind,x,y)=>{
    const id={coin:'coin',heart:'hud-heart',shield:'shield',energy:'energy-cell'}[kind],img=id&&sprite('loot:'+id);if(!img)return false;
    const d=dimensions(img,12,12);ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(img,x-d.w/2,y-d.h/2,d.w,d.h);ctx.restore();return true;
  };
  G.drawPixelBullet=(ctx,b)=>{
    const long=b.shape==='arrow'||b.shape==='rect',img=sprite(long?'loot:bullet':'loot:health-orb',b.color,true);if(!img)return false;
    const d=dimensions(img,b.size*(long?3.3:2.3),b.size*(long?1.8:2.3));
    ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(b.x,b.y);if(long)ctx.rotate(b.ang);
    ctx.drawImage(img,-d.w/2,-d.h/2,d.w,d.h);ctx.fillStyle='#fff3d6';ctx.fillRect(-.5,-.5,1,1);ctx.restore();return true;
  };
  G.drawPixelSentry=(ctx,ms)=>{
    const img=sprite('loot:sentry');if(!img)return false;
    const d=dimensions(img,17,14),flash=ms.dur-ms.t<1.2&&Math.sin(G.st.time*22)>.2;
    const paint=flash?sprite('loot:sentry','#ffffff'):img;
    ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(ms.x,ms.y-4+Math.sin(G.st.time*9+ms.x)*1.2);ctx.rotate(ms.ang||0);ctx.drawImage(paint,-d.w/2,-d.h/2,d.w,d.h);ctx.restore();return true;
  };
})();
