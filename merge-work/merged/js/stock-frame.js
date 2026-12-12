'use strict';
// This function is serialized into the sandboxed securities desk.
G.installStockFrame = function installStockFrame(startApp) {
  let port, sequence=0;
  const pending = new Map();
  function request(route, input={}, headers={}, query={}) {
    return new Promise((resolve,reject)=>{
      const id=++sequence;
      const timeout=setTimeout(()=>{
        pending.delete(id);
        reject(Error('交易台连接超时'));
      },5000);
      pending.set(id,data=>{clearTimeout(timeout);resolve(data);});
      port.postMessage({id,route,input,headers,query});
    });
  }
  function initialize(event) {
    if (event.source!==parent || event.data?.kind!=='fish-market-ready' || event.ports.length!==1) return;
    removeEventListener('message',initialize);
    port=event.ports[0];
    port.onmessage=({data})=>{
      const complete=pending.get(data.id);
      if(complete){pending.delete(data.id);complete(data);}
    };
    const prefs=new Map(Object.entries(event.data.prefs));
    const localStorage={
      getItem:key=>prefs.get(key)??null,
      setItem(key,value){prefs.set(key,value);port.postMessage({route:'preference',input:{key,value}});},
    };
    async function fetch(path,options={}){
      const url=new URL(String(path),'https://market.invalid/');
      if(url.origin!=='https://market.invalid'||!url.pathname.startsWith('/api/'))throw Error('本地市场接口不存在');
      const result=await request(url.pathname.slice(5), options.body?JSON.parse(options.body):{},
        Object.fromEntries(new Headers(options.headers)),Object.fromEntries(url.searchParams));
      return new Response(result.status===204?null:JSON.stringify(result.body),{
        status:result.status,headers:{'content-type':'application/json',...result.headers},
      });
    }
    document.querySelector('.brand small').textContent='暮潮地穴 · 单机模拟盘';
    document.querySelector('.race h2').textContent='本地赛季榜';
    document.querySelector('.dragon h2').textContent='模拟市场';
    document.querySelector('.dragon h2+small').textContent='120 名 NPC · 20 种策略';
    document.querySelector('footer').textContent='双向佣金 0.03% · 卖出另计模拟税 0.05% · 地穴金币单向兑换，兑换本金跨季保留';
    const notes=document.getElementById('dragon-notes');
    const localNote='独立模拟盘。NPC 使用本地策略交易，赛季榜记录本机玩家的盈亏。';
    new MutationObserver(()=>{if(notes.textContent!==localNote)notes.textContent=localNote;}).observe(notes,{childList:true});
    const wallet=document.createElement('section');
    wallet.id='dungeon-wallet';
    wallet.className='panel';
    wallet.dataset.desks='account';
    wallet.hidden=true;
    wallet.innerHTML='<details><summary>地穴金币兑换 <strong id="wallet-gold">—</strong></summary><p>1 地穴金币 = 50 证券币 · 单向兑换，兑换本金跨季保留</p><form id="wallet-form"><label>兑换多少地穴金币<input id="wallet-amount" type="number" inputmode="numeric" min="1" step="1" required></label><button type="submit" class="primary">确认兑换</button></form><p id="wallet-feedback" role="status"></p></details>';
    document.getElementById('account-desk').before(wallet);
    const amount=document.getElementById('wallet-amount');
    const feedback=document.getElementById('wallet-feedback');
    async function updateWallet(){
      try{
        const r=await request('wallet');
        if(r.status===200){
          document.getElementById('wallet-gold').textContent='大厅余额 '+r.body.gold;
          amount.max=r.body.gold;
        }
      }catch{}
    }
    document.getElementById('workspace-nav').addEventListener('click',updateWallet);
    wallet.querySelector('form').onsubmit=async e=>{
      e.preventDefault();
      const button=e.currentTarget.querySelector('button');
      button.disabled=true;
      try {
        const r=await request('deposit',{amount:Number(amount.value)});
        feedback.textContent=r.body.error||r.body.message;
        if(r.status===200){amount.value='';await updateWallet();}
      }catch(error){feedback.textContent=error.message;}
      finally{button.disabled=false;}
    };
    addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!document.querySelector('dialog[open]'))port.postMessage({route:'close'});
    });
    updateWallet();
    startApp(fetch,localStorage);
  }
  addEventListener('message',initialize);
};
