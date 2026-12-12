'use strict';
(() => {
  const base = 'assets/moon-ascension/';
  const atlas = {kind:'atlas', image:base+'mage-atlas.png', json:base+'mage.json',
    portrait:base+'mage-portrait.png', revision:'cast-2.1.11', pivot:{x:64,y:116}, scale:.42, pixelArt:true};
  G.packagedHeroAtlases[atlas.json] = G.packagedHeroAtlases['assets/characters/h_knight/cast-v2/atlas.json'];
  const ready = G.loadSpriteAtlas(atlas);
  function portrait(ctx, x, foot, scale) {
    return G.drawHeroPortrait(ctx, atlas, x, foot, scale);
  }
  function draw(ctx, sprite, x, foot, pose={}, time=0, scale=atlas.scale) {
    if (G.assetStatus(atlas).ready) {
      const visual = G.actorSpriteState(pose, atlas, time);
      G.drawSpriteState(ctx, atlas, x, foot, {...visual, scale,
        alpha:pose.hurtT>0 && Math.sin(time*40)>0 ? .4 : 1});
      return;
    }
    const flip = pose.facing < 0;
    const src = G.bake(sprite,0,flip);
    const art = G.pixelArtFrame(src,0,0,src.width,src.height,src.height*1.75);
    const sx=art.width/src.width, sy=art.height/src.height;
    const stride = pose.moving ? Math.sin((pose.anim || 0) * 2) : 0;
    const lift = pose.moving ? Math.round(Math.abs(stride)) : Math.round((1+Math.sin(time*3))/2);
    const cast = !!pose.weaponCast || pose.fireT > .11 && pose.fireT < .26;
    const left = Math.round(x-src.width/2);
    const top = Math.round(foot-src.height);
    const boots = src.height-5, mid = Math.floor(src.width/2);
    const footLift = Math.sign(stride);
    const headShift = cast ? (flip?-1:1) : 0;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.globalAlpha *= (pose.hurtT > 0 && Math.sin(time*40)>0) ? .4 : 1;
    if (pose.dead) {
      ctx.translate(x,foot-4);ctx.rotate(flip?-.46:.46);
      ctx.drawImage(art,-mid,-Math.round(src.height*.67),src.width,src.height);
    } else {
      ctx.drawImage(art,0,0,art.width,boots*sy,left+headShift,top-lift,src.width,boots);
      ctx.drawImage(art,0,boots*sy,mid*sx,5*sy,left,top+boots-Math.max(0,footLift),mid,5);
      ctx.drawImage(art,mid*sx,boots*sy,art.width-mid*sx,5*sy,left+mid,top+boots-Math.max(0,-footLift),src.width-mid,5);
    }
    ctx.restore();
  }
  G.mageMotion={draw,portrait,ready};
})();
