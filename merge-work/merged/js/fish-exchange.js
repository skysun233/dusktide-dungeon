'use strict';
(() => {
  const rate = 50;
  const centsPerGold = rate * 100;
  const owner = 'dungeon-local-player';
  const number = new Intl.NumberFormat('zh-CN');
  const preferences = ['fish-exchange-watches','fish-exchange-seen'];
  let dialog, frame, market, resume, port, debit = 0;
  const bank = () => Math.max(0, Math.floor(G.save.coinBank || 0));
  const account = () => market.linkedPlayer(owner);

  function persist(_file, record) {
    const previous = G.save.fishMarket;
    const oldBank = G.save.coinBank;
    const saved = JSON.parse(localStorage.getItem('wk_dungeon_v1') || '{}');
    if (saved.fishMarket !== previous || (saved.coinBank || 0) !== (oldBank || 0)) {
      throw Error('存档已在其他页面变更，请返回后重新打开游戏');
    }
    G.save.fishMarket = record;
    if (debit) G.save.coinBank = bank() - debit;
    if (!G.persist()) {
      G.save.fishMarket = previous;
      G.save.coinBank = oldBank;
      throw Error('游戏存档写入失败');
    }
  }

  function advance() {
    const changed = market.step();
    if (market.state.closed) {
      market.reset();
      return true;
    }
    return changed;
  }

  function exchangeGold(amount) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > bank()) throw Error('请输入可用余额内的整数金币');
    const credit = amount * centsPerGold;
    const user = account();
    if (!Number.isSafeInteger(credit + market.state.grants)) throw Error('兑换金额超出上限');
    debit = amount;
    try {
      market.commit(() => {
        user.cash += credit;
        user.baseline += credit;
        user.dayStart.value += credit;
        user.dungeonDeposits = (user.dungeonDeposits || 0) + credit;
        market.state.grants += credit;
      });
    } finally {
      debit = 0;
    }
    return `已兑换 ${number.format(amount * rate)} 证券所金币`;
  }

  function route({route,input={},headers={},query={}}) {
    advance();
    const user=account(), view=user.id;
    const response=(body,status=200)=>({status,body,headers:{'x-market-view':view,'x-market-time':String(Date.now())}});
    if(route==='mode') return response({qqc:false,guestBots:false});
    if(route==='state') {
      if(query.view===view&&query.since===String(market.state.revision))return response(null,204);
      return response(market.board(user));
    }
    if(route==='issuers') return response(market.catalog());
    if(route==='wallet') return response({gold:bank(),rate});
    if(headers['x-market-view']&&headers['x-market-view']!==view)throw Error('账户发生变化，请重新进入');
    if(input.marketSeason!=null&&input.marketSeason!==market.state.season)throw Error('赛季已经变化，请重新查看行情');
    if(route==='order') return response(market.submit(user.id,input));
    if(route==='cancel') {
      market.commit(()=>market.cancel(user.id,input.id));
      return response({ok:true});
    }
    if(route==='forecast') {
      market.vote(user,input.event,input.choice);
      return response({ok:true});
    }
    if(route==='deposit') return response({message:exchangeGold(Number(input.amount))});
    throw Error('本地市场接口不存在');
  }

  function close() { if(dialog?.open)dialog.close(); }
  function mount() {
    dialog=document.createElement('dialog');
    dialog.id='fish-exchange';
    dialog.setAttribute('aria-label','鱼缸证券所');
    dialog.innerHTML='<header><button id="fish-close" type="button">返回大厅</button></header><iframe id="fish-frame" sandbox="allow-scripts allow-forms" title="鱼缸证券所交易台" referrerpolicy="no-referrer"></iframe>';
    document.body.append(dialog);
    frame=dialog.querySelector('iframe');
    document.getElementById('fish-close').onclick=close;
    dialog.addEventListener('keydown',event=>event.stopPropagation());
    dialog.addEventListener('close',()=>{
      port?.close();
      port=null;
      frame.onload=null;
      frame.removeAttribute('srcdoc');
      G.keys={};G.resetTouchInput();resume?.();
    });
  }

  function startFrame() {
    const data=G.stockView;
    const channel=new MessageChannel();
    port=channel.port1;
    const activePort=port;
    const prefs=Object.fromEntries(preferences.map(key=>[key,localStorage.getItem(key)]));
    prefs['fish-exchange-watches']??=localStorage.getItem('wk_fish_watchlist_v1')||'[]';
    port.onmessage=({data:packet})=>{
      if(port!==activePort||!dialog.open||!packet)return;
      if(packet.route==='close'){close();return;}
      if(packet.route==='preference'){
        const {key,value}=packet.input||{};
        if(preferences.includes(key)&&typeof value==='string'&&value.length<8192){
          try { localStorage.setItem(key,value); } catch {}
        }
        return;
      }
      if(!Number.isSafeInteger(packet.id))return;
      try { port.postMessage({id:packet.id,...route(packet)}); }
      catch(error){port.postMessage({id:packet.id,status:400,body:{error:error.cause?.message||error.message}});}
    };
    frame.onload=()=>{
      frame.onload=null;
      if(port===activePort&&dialog.open)frame.contentWindow.postMessage({kind:'fish-market-ready',prefs},'*',[channel.port2]);
      else channel.port2.close();
    };
    const script='('+G.installStockFrame.toString()+')(function(fetch,localStorage){\n'+data.app+'\n});';
    const csp="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'";
    frame.srcdoc='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="'+csp+'"><style>'+data.css+'</style></head><body>'+data.html+'<script>'+script.replace(/<\/script/gi,'<\\/script')+'</script></body></html>';
  }

  G.fishExchange={close,get isOpen(){return !!dialog?.open;},open(onClose){
    try{
      if(dialog?.open)return true;
      market=G.createFishMarket(G.save.fishMarket,persist);
      advance();
      if(!account())market.enterLinked(owner,'地穴冒险者');
      if(!dialog)mount();
      resume=onClose;
      dialog.showModal();
      startFrame();
      return true;
    }catch(error){
      if(dialog?.open)close();
      console.error('Fish exchange:',error);
      return false;
    }
  }};
})();
