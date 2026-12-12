'use strict';
// The signalling channel stays available while the game uses direct data channels.
async function connectTeamRoom(code,hosting,firstSeat,events){
  const urls=window.WHALE_NET?window.WHALE_NET.brokerUrls():[];
  if(!urls.length){
    const message='尚未配置联机服务器：请先在「联机服务器设置」里填写配对服务地址。';
    if(typeof events?.error==='function'){events.error(message);return {release(){},interrupt(){},close(){}};}
    throw Error(message);
  }
  const enc=new TextEncoder(),dec=new TextDecoder();
  const hex=a=>Array.from(a,b=>b.toString(16).padStart(2,'0')).join('');
  const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
  const me=random(12),hold=75000;
  const material=await crypto.subtle.importKey('raw',enc.encode(code),'HKDF',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:enc.encode('whalenest-four-v1'),info:enc.encode('lobby')},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const hash=await crypto.subtle.digest('SHA-256',enc.encode('whale-four/2.1.0/'+code));
  const root='whalenest/normal-hall-39/'+hex(new Uint8Array(hash,0,16)),inbox=root+'/'+(hosting?'host':me);
  let sockets=[],brokerSince=0;
  const connected=()=>sockets.some(s=>s.subscribed&&s.connected);
  const recentlySeen=new Set();
  const conns=new Map(),leases=new Map();
  let foundHost=false;
  let closed=false,announced=false,guest=null,credential=null,epoch=1,connectedOnce=false;
  let lastHeartbeat=0;
  let started=performance.now(),lastData=started,earliest=0;
  async function proof(secret,id,seat,generation,purpose){
    const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
    return hex(new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode([code,id,seat,generation,purpose].join('/')))));
  }
  async function publish(to,kind,desc='',seat=-1,generation=epoch){
    if(closed||!connected())return;
    const topic=root+'/'+to,iv=crypto.getRandomValues(new Uint8Array(12));
    const body=enc.encode(JSON.stringify([me,kind,desc,seat,Date.now(),generation]));
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(topic)},key,body);
    const data=new Uint8Array(12+encrypted.byteLength);data.set(iv);data.set(new Uint8Array(encrypted),12);
    if(!closed)for(const socket of sockets)if(socket.subscribed&&socket.connected)socket.publish(topic,data,{retain:false,qos:0});
  }
  function discard(p){
    if(!p||conns.get(p.id)!==p)return false;
    conns.delete(p.id);clearTimeout(p.timer);p.link.close();return true;
  }
  function release(seat,reason){
    const lease=leases.get(seat);if(!lease)return;
    leases.delete(seat);discard(conns.get(lease.id));events.left(seat,reason);
  }
  function interrupted(p,message){
    if(!discard(p)||closed)return;
    if(hosting){
      const lease=leases.get(p.seat);
      if(lease&&lease.id===p.id&&!lease.until){
        lease.until=performance.now()+hold;events.suspended(p.seat,message);
      }
    }else{
      guest=null;++epoch;earliest=performance.now()+260;
      if(p.open){started=performance.now();events.suspended(p.seat,message);openBroker();}
    }
  }
  function make(id,seat,generation){
    const p={id,seat,generation,open:false,offer:'',answer:'',accepted:false,task:null,candidates:[]};
    conns.set(id,p);
    p.link=directLink(hosting?'host':'guest',()=>{},data=>{
      if(closed||conns.get(id)!==p)return;
      if(!hosting){
        lastData=performance.now();
        if(typeof data==='string'){const m=JSON.parse(data);if(m.op==='lease'){
          if(m.seat===seat&&typeof m.token==='string'&&/^[a-f0-9]{48}$/.test(m.token))credential={seat,token:m.token};return;
        }}
      }
      events.data(seat,data);
    },()=>{
      if(closed||conns.get(id)!==p)return;
      clearTimeout(p.timer);p.open=true;
      if(hosting){
        let lease=leases.get(seat);
        if(!lease){lease={id,seat,token:random(24)};leases.set(seat,lease);}
        lease.generation=generation;lease.until=0;
        p.link.send(JSON.stringify({type:'status',op:'lease',seat,token:lease.token}));
      }else{connectedOnce=true;lastData=performance.now();}
      events.open(seat,p.link);
    },msg=>interrupted(p,msg),candidate=>{
      if(p.candidates.length>=24||p.open||conns.get(id)!==p)return;
      p.candidates.push(candidate);
      if(hosting?p.offer:p.answer)publish(hosting?id:'host','ice',JSON.stringify([candidate]),seat,generation).catch(()=>{});
    });
    const resuming=hosting?leases.has(seat):!!credential;
    const timeout=resuming&&generation<=3?7000:18000;
    p.timer=setTimeout(()=>interrupted(p,'直连协商超时'),timeout);
    return p;
  }
  async function offerOrAnswer(p){
    if(conns.get(p.id)!==p||p.open)return;
    const to=hosting?p.id:'host';
    await publish(to,hosting?'offer':'answer',hosting?p.offer:p.answer,p.seat,p.generation);
    if(p.candidates.length)await publish(to,'ice',JSON.stringify(p.candidates),p.seat,p.generation);
  }
  async function receive(sender,kind,desc,seat,time,generation=1){
    if(!Number.isSafeInteger(generation)||generation<1||(!hosting&&generation!==epoch))return;
    let p=conns.get(sender);
    if(kind==='ice'){
      if(!p||p.open||p.generation!==generation||seat!==p.seat)return;
      const list=JSON.parse(desc);if(Array.isArray(list)&&list.length<=24)for(const c of list)await p.link.addCandidate(c);
      return;
    }
    if(hosting){
      if(kind==='join'||kind==='exit'){
        const lease=[...leases.values()].find(l=>l.id===sender);
        if(kind==='exit'){
          if(lease&&lease.seat===seat&&generation>=lease.generation&&desc===await proof(lease.token,sender,seat,generation,'exit')&&leases.get(seat)===lease)release(seat,'主动退出');
          return;
        }
        if(p?.generation!==generation){
          if(lease){
            if(generation<=lease.generation||seat!==lease.seat||desc!==await proof(lease.token,sender,seat,generation,'join')||leases.get(seat)!==lease)return;
            p=conns.get(sender);
            if(p&&p.generation>generation)return;
            if(p&&p.generation<generation)interrupted(p,'同一玩家恢复直连');
          }else{
            if(seat!==-1){await publish(sender,'expired','',seat,generation);return;}
            if(p&&p.generation>generation)return;
            if(p&&p.generation<generation)discard(p);
          }
          p=conns.get(sender);
          if(!p){
            const used=new Set([...leases.keys(),...[...conns.values()].map(x=>x.seat)]);
            let n=lease?.seat??firstSeat;
            if(!lease)while(n<4&&used.has(n))++n;
            if(n>=4){await publish(sender,'full','',-1,generation);return;}
            p=make(sender,n,generation);
            if(lease)lease.generation=generation;
          }
        }
        if(!p||p.open)return;
        p.task??=p.link.describe().then(offer=>p.offer=offer);
        await p.task;await offerOrAnswer(p);
      }else if(kind==='answer'&&p&&!p.accepted&&p.seat===seat&&p.generation===generation){
        p.accepted=true;try{await p.link.accept(desc);}catch{interrupted(p,'队友直连协商中断');}
      }
    }else{
      if(guest&&guest.id!==sender)return;
      if(kind==='expired'){if(credential&&!guest)events.error('座位保留已结束，可用原房间码重新加入。');return;}
      if(kind==='full'){if(!credential&&!guest)events.error('房间已满（4/4），有空位后可以再加入。');return;}
      if(kind!=='offer'||!Number.isInteger(seat)||seat<0||seat>3||(credential&&seat!==credential.seat))return;
      if(!guest){foundHost=true;guest=make(sender,seat,generation);events.progress?.('已找到房主，正在建立跨网直连…');}p=guest;
      if(p.open)return;
      p.task??=(async()=>{await p.link.accept(desc);p.answer=await p.link.describe();})();
      await p.task;await offerOrAnswer(p);
    }
  }
  async function onSignal(topic,msg){
    if(closed||topic!==inbox||msg.length<30||msg.length>26000)return;
    let m;try{
      const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:msg.subarray(0,12),additionalData:enc.encode(topic)},key,msg.subarray(12));
      m=JSON.parse(dec.decode(raw));
    }catch{return;}
    if(closed||!Array.isArray(m)||!(/^[a-f\d]{24}$/).test(m[0])||typeof m[2]!=='string'||m[2].length>24000||!Number.isFinite(m[4])||Math.abs(Date.now()-m[4])>240000)return;
    const nonce=hex(msg.subarray(0,12));
    if(recentlySeen.has(nonce))return;
    recentlySeen.add(nonce);
    if(recentlySeen.size>512)recentlySeen.delete(recentlySeen.values().next().value);
    try{await receive(...m);}catch{
      const p=conns.get(m[0]);if(!closed&&p&&(m[5]??1)===p.generation)interrupted(p,'直连协商中断');
    }
  }
  async function poll(){
    if(closed)return;
    const now=performance.now();
    if(hosting){
      if(now-lastHeartbeat>=1800){
        lastHeartbeat=now;
        for(const peer of conns.values())if(peer.open)peer.link.send(JSON.stringify({type:'status',op:'heartbeat',frame:events.frame?.()}));
      }
      if(!announced&&now-started>16000){events.error('配对服务连不上，请检查网络后重新建房。');return;}
      for(const l of leases.values())if(l.until&&now>=l.until)release(l.seat,'座位保留超时');return;
    }
    if(guest?.open){if(now-lastData>6500)interrupted(guest,'暂时没有收到房主数据');return;}
    if(!announced&&now-started>16000){events.error('配对服务连不上，请检查网络后重试。');return;}
    if(now-started>(connectedOnce?hold+5000:36000)){events.error(connectedOnce?'连接中断超过座位保留时间。可用原房间码重新加入。':(foundHost?'已找到房主，但两端网络直连失败。可交换房主或切换网络后重试。':'没找到房主，请确认房间码和房主是否在线。'));return;}
    if(connectedOnce&&!guest&&now-brokerSince>8500)openBroker();
    if(now<earliest||!connected())return;
    if(guest?.answer)await offerOrAnswer(guest);
    else if(!guest){const generation=epoch,seat=credential?.seat??-1;
      const signature=credential?await proof(credential.token,me,seat,generation,'join'):'';
      if(generation===epoch)await publish('host','join',signature,seat,generation);
    }
  }
  const pulse=setInterval(()=>poll().catch(()=>{}),700);
  function openBroker(){
    const old=sockets;sockets=[];brokerSince=performance.now();
    for(const socket of old)socket.end(true);
    for(const url of urls){
      const socket=mqtt.connect(url,{clean:true,protocolVersion:4,reconnectPeriod:1500,connectTimeout:6000,keepalive:12});
      sockets.push(socket);
      socket.on('close',()=>{socket.subscribed=false;});
      socket.on('message',(topic,msg)=>{if(!closed&&sockets.includes(socket))onSignal(topic,msg).catch(()=>{});});
      socket.on('connect',()=>socket.subscribe(inbox,(err,grants)=>{
        if(closed||!sockets.includes(socket)||err||!grants?.length||grants[0].qos===128)return;
        socket.subscribed=true;
        if(!announced){announced=true;events.listening();}
        poll().catch(()=>{});
      }));
      socket.on('error',()=>{});
    }
  }
  function networkChanged(){
    if(closed||hosting||!connectedOnce)return;
    if(guest?.open){
      if(navigator.onLine===false||performance.now()-lastData>3000)interrupted(guest,'手机网络暂时中断');
      return;
    }
    if(performance.now()-brokerSince<1000)return;
    if(guest)interrupted(guest,'网络已切换');
    openBroker();earliest=0;
  }
  openBroker();addEventListener('online',networkChanged);addEventListener('offline',networkChanged);navigator.connection?.addEventListener('change',networkChanged);
  return {
    release:seat=>release(seat,'主动退出'),
    interrupt(seat){const p=[...conns.values()].find(x=>x.seat===seat);if(p)interrupted(p,'输入心跳超时');},
    close(){
      if(closed)return;
      clearInterval(pulse);removeEventListener('online',networkChanged);removeEventListener('offline',networkChanged);navigator.connection?.removeEventListener('change',networkChanged);
      const finish=()=>{if(closed)return;closed=true;for(const socket of sockets)socket.end(true);for(const p of [...conns.values()])discard(p);leases.clear();};
      if(!hosting&&credential&&connected()){
        const {token,seat}=credential;
        proof(token,me,seat,epoch,'exit').then(sig=>publish('host','exit',sig,seat,epoch)).catch(()=>{}).finally(()=>setTimeout(finish,80));
        setTimeout(finish,350);
      }else finish();
    }
  };
}
