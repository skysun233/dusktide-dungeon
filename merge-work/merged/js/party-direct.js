'use strict';
// Manual signaling keeps invitation delivery independent of a hosted room directory.
function directLink(which, note, received, opened, ended, trickle=null){
  const pc=new RTCPeerConnection({iceServers:window.WHALE_NET?window.WHALE_NET.stunServers():[]});
  const media=null;
  if(media){const track=media.stream.getVideoTracks()[0];pc.addTrack(track,media.stream);}
  else pc.ontrack=e=>{if('jitterBufferTarget' in e.receiver){try{e.receiver.jitterBufferTarget=0;}catch{}}partyMedia.receive(e.track);};
  let ch=null,live=null,closed=false,connectTimer=0;
  const waiting=[],remoteCandidates=new Set();
  if(trickle)pc.onicecandidate=e=>{if(e.candidate&&!closed)trickle(e.candidate.toJSON());};
  function close(){
    if(closed)return;
    closed=true;clearTimeout(connectTimer);
    media?.stream.getTracks().forEach(t=>t.stop());if(live)live.close();if(ch)ch.close();pc.close();
  }
  function fail(message){if(!closed){close();ended(message);}}
  function write(channel,data){
    if(closed||channel?.readyState!=='open')return false;
    try{channel.send(data);return true;}catch(e){
      if(e.name!=='OperationError'&&channel===ch)fail('直连数据通道中断');
      return false;
    }
  }
  function bind(channel){
    if(channel.label==='whalenest-v96-live'&&!live){
      live=channel;live.binaryType='arraybuffer';
      live.onmessage=({data})=>{
        if(closed||ch?.readyState!=='open')return;
        if(which==='guest'&&data instanceof ArrayBuffer&&data.byteLength<=16384&&new Uint8Array(data)[0]===0x53)received(data);
        if(which==='host'&&typeof data==='string'&&data.length<1800){
          try{if(JSON.parse(data)?.type==='input')received(data);}catch{}
        }
      };
      return;
    }
    if(ch || channel.label!=='whalenest-v96'){channel.close();fail('请两端都安装 v9.6 联机测试版。');return;}
    ch=channel;ch.binaryType='arraybuffer';
    ch.onopen=()=>{if(!closed){clearTimeout(connectTimer);opened();}};
    ch.onmessage=({data})=>{
      if(closed)return;
      if(typeof data==='string'){
        if(data.length>1800)return;
        let m;try{m=JSON.parse(data);}catch{return;}
        if(m && m.type===(which==='host'?'input':'status'))received(data);
      }else if(which==='guest' && data.byteLength<=16*1024)received(data);
    };
    ch.onclose=()=>fail('直连已关闭，请重新交换邀请码。');
    ch.onerror=()=>fail('数据通道出错，请重新建房。');
  }
  if(which==='host'){
    bind(pc.createDataChannel('whalenest-v96'));
    bind(pc.createDataChannel('whalenest-v96-live',{ordered:false,maxRetransmits:0}));
  }
  else pc.ondatachannel=e=>bind(e.channel);
  pc.oniceconnectionstatechange=()=>{if(pc.iceConnectionState==='failed')fail('两端网络未打通。可互换房主或切换 Wi-Fi／移动数据后重试。');};
  async function describe(){
    const d=which==='host'?await pc.createOffer():await pc.createAnswer();
    await pc.setLocalDescription(d);
    if(!trickle)await new Promise(resolve=>{
      const done=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',changed);resolve();};
      const changed=()=>{if(pc.iceGatheringState==='complete')done();};
      const timer=setTimeout(done,8000);pc.addEventListener('icegatheringstatechange',changed);changed();
    });
    if(closed)throw Error('本次直连已取消');
    const payload=pc.localDescription.sdp;
    if(!trickle&&!/^a=candidate:/m.test(payload))throw Error('没有取得可用网络地址，请确认网络连接后重试');
    return (which==='host'?'鲸邀1.':'鲸回1.')+btoa(payload);
  }
  async function accept(code){
    const prefix=which==='host'?'鲸回1.':'鲸邀1.';
    const encoded=code.trim().replace(/\s+/g,'');
    if(!encoded.startsWith(prefix)||encoded.length>24000)throw Error('请粘贴对方发来的完整'+(which==='host'?'回执':'邀请码'));
    const sdp=atob(encoded.slice(prefix.length));
    if(!/^m=application /m.test(sdp)||/^m=audio /m.test(sdp))throw Error('邀请码格式不匹配');
    await pc.setRemoteDescription({type:which==='host'?'answer':'offer',sdp});
    for(const candidate of waiting.splice(0))await pc.addIceCandidate(candidate).catch(()=>{});
    if(which==='host')connectTimer=setTimeout(()=>{if(ch?.readyState!=='open')fail('直连超时，双方可换网络后重试。');},35000);
  }
  return {describe,accept,close,mediaCanvas:media?.canvas,
    async addCandidate(candidate){
      if(closed||!trickle||!candidate||typeof candidate.candidate!=='string'||candidate.candidate.length>1600||
        remoteCandidates.size>=64||remoteCandidates.has(candidate.candidate))return;
      remoteCandidates.add(candidate.candidate);
      if(pc.remoteDescription)await pc.addIceCandidate(candidate).catch(()=>{});else waiting.push(candidate);
    },
    sendFrame(parts,budget=12288){
      const channel=live?.readyState==='open'?live:ch;
      if(channel?.readyState!=='open')return false;
      const bytes=parts.reduce((sum,part)=>sum+part.byteLength,0);
      if(channel.bufferedAmount>Math.max(2048,budget-bytes))return false;
      for(const part of parts)if(!write(channel,part))return false;
      return true;
    },
    sendLive(data){
      if(live?.readyState==='open'){if(live.bufferedAmount<32*1024)write(live,data);}
      else write(ch,data);
    },
    get readyState(){return ch?.readyState==='open'?1:0;},
    get bufferedAmount(){return ch?.bufferedAmount||0;},
    send(data){
      return write(ch,data);
    }
  };
}
