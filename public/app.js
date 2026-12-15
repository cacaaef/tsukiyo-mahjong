const $=id=>document.getElementById(id),home=$('home'),game=$('game'),overlay=$('overlay')
const winds='东南西北', modes=['一局战','东风战','半庄战','山西麻将','杭州麻将']
let total=[1,4,8].includes(+localStorage.total)?+localStorage.total:1,lastRiichi=0
const emotes=['请多指教！','好手气！','让我想想…','精彩！','多谢指教！']
const icons={
  cloth:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  scenery:'M3 4h18v16H3zM3 17l6-7 6 7 3-3 3 3M17 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  sound:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 4q8 8 0 16',
  mute:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6l-6 6',
  full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  people:'M8 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8M1 20q0-6 7-6t7 6zM15 5a3.6 3.6 0 0 1 0 7m2 2q6 0 6 6h-5',
  play:'M4 4h12v16H4zM8 12l2-4 2 4-2 4zM19 5l3 13-3 1',
  exit:'M13 4H4v16h9M9 12h13m-5-5 5 5-5 5',
  edit:'M4 20l5-1 12-12-4-4L5 15zM14 6l4 4',
  chat:'M3 4h18v13H10l-6 4v-4H3zM7 10h.5m4 0h.5m4 0h.5',
  install:'M12 3v11m0 0-4.2-4.2M12 14l4.2-4.2M4 16.5V20h16v-3.5'
}
function icon(k){return '<svg viewBox="0 0 24 24" class="icon"><path d="'+icons[k]+'"/></svg>'}
function btn(text,cmd,cls=''){return '<button class="'+cls+'" data-cmd="'+cmd+'">'+text+'</button>'}
// Face centre and square view size within each 1254px row of the atlas.
const portraits=[
  [345,112,223],[944,103,205],[296,133,262],[985,104,206],
  [307,162,322],[984,126,250],[259,128,255],[977,122,244],
  [347,125,250],[983,125,249],[281,104,206],[944,146,255],
  [276,113,225],[967,126,252],[287,103,205],[944,120,240]
]
function avatar(i){
  const [x,y,size]=portraits[i],pos=(c,dim)=>100*(c-size/2)/(dim-size)+'%'
  return '<i class="avatar" style="background-image:url('+sheets[i>>2]+'.webp?v=3);background-size:'+125400/size+'%;background-position:'+pos(x,1254)+' '+pos(y+(i%4>1?1254:0),2508)+'"></i>'
}
function standee(i){
  // Keep the trailing bell and the edge of the ice dress on opposite sides.
  const seam=(i>>1)===4?'51.6% 0,51.6% 37%,46.4% 84%,46.4% 100%':null
  const x=[49,50,48,52,50,46.5,48.9,50.5][i>>1]
  const path=seam||x+'% 0,'+x+'% 100%'
  const side=i%2?100:0
  return '<i class="standee" role="img" aria-label="'+faces[i]+'" style="background-image:url('+sheets[i>>2]+'.webp?v=3);background-position:0 '+(i%4>1?100:0)+'%;left:'+ (i%2?'-25%':'25%')+';clip-path:polygon('+side+'% 0,'+path+','+side+'% 100%)"></i>'
}
let turned=false
function resize(){
  const w=document.documentElement.clientWidth,h=document.documentElement.clientHeight,stage=$('stage'),playing=!game.hidden
  const touch=matchMedia('(pointer:coarse)').matches||Math.min(w,h)<550
  const portrait=touch&&h>w
  turned=portrait&&playing
  const tall=portrait&&!playing
  const size=tall?Math.min(w/750,h/1100):turned?Math.min(h/1600,w/900):Math.min(w/1600,h/900)
  document.body.classList.toggle('phone',touch)
  document.body.classList.toggle('vertical',tall)
  document.body.classList.toggle('turned',turned)
  document.body.style.setProperty('--scale',size)
  stage.style.setProperty('--tall',h/size+'px')
}
resize();window.onresize=resize
let face=faces[+localStorage.face]?+localStorage.face:0,mode=+localStorage.mode||0
let name=cleanNick(localStorage.nick)||faces[face]
let muted=localStorage.muted==='1',ctx,ws,state,room,ready=false,declaring=false,clock,toastTimer,selected=-1,autoPass=false,installEvent=null
const isApp=()=>matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches||navigator.standalone===true
const isIOS=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
function escapeText(t){return t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')}
let audioBus,noiseBuffer
function unlockAudio(){
  if(muted||!window.AudioContext)return
  if(!ctx){
    ctx=new AudioContext()
    audioBus=ctx.createGain()
    audioBus.gain.value=.82
    const limiter=ctx.createDynamicsCompressor()
    audioBus.connect(limiter).connect(ctx.destination)
    noiseBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
    const samples=noiseBuffer.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}
document.addEventListener('pointerdown',unlockAudio,{capture:true})
document.addEventListener('keydown',unlockAudio)
function sound(freq,duration=.18,vol=.09,delay=0,type='sine'){
  if(!ctx||muted)return
  const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+delay
  o.type=type;o.frequency.value=freq;o.connect(g);g.connect(audioBus)
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration)
  o.start(t);o.stop(t+duration)
}
// A filtered scrape for lifting and sliding a tile, or a short impact transient.
function sweep(start,end,duration,level,delay=0){
  if(!ctx||muted)return
  const src=ctx.createBufferSource(),eq=ctx.createBiquadFilter(),env=ctx.createGain(),t=ctx.currentTime+delay
  src.buffer=noiseBuffer
  eq.type='bandpass';eq.Q.value=.82
  eq.frequency.setValueAtTime(start,t);eq.frequency.exponentialRampToValueAtTime(end,t+duration)
  env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(level,t+duration*.12)
  env.gain.exponentialRampToValueAtTime(.0001,t+duration)
  src.connect(eq).connect(env).connect(audioBus)
  src.start(t,Math.random()*.15,duration)
}
function clack(delay=0,level=1){
  const k=.94+Math.random()*.12
  sweep(4900,1300,.055,.47*level,delay)
  for(const [f,t,v] of [[225,.11,.22],[805,.085,.16],[1820,.049,.09],[3330,.036,.06]]){
    sound(f*k,t,v*level,delay)
  }
  sweep(2750,970,.048,.21*level,delay+.039)
  sound(1030*k,.06,.068*level,delay+.039)
}
function victorySound(tsumo){
  const melody=tsumo?[392,494,587,784,988,1175,1568]:[330,392,494,659,784,988,1318]
  sweep(320,6200,.55,.31)
  sound(82,1.1,.24,.13,'triangle')
  clack(.16,1.25)
  melody.forEach((f,i)=>{
    const t=.17+i*.082
    sound(f,1.55,.115,t)
    sound(f*2.005,.75,.037,t)
    sound(f,1.2,.033,t+.235)
  })
  for(const i of [0,2,4])sound(melody[i]/2,1.9,.095,.79,'triangle')
  sweep(3500,700,.8,.09,.78)
}
function chime(arr){arr.forEach((n,i)=>sound(n,1.2,.09,i*.085))}
function toast(text){
  $('toast').textContent=text;$('toast').className='show'
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').className='',2800)
}
function tools(){
  $('tools').innerHTML=[...(state?[['chat','快捷发言'],['exit','离开对局']]:[]),['cloth','牌桌皮肤'],['book','玩法指南'],[muted?'mute':'sound',muted?'开启音效':'关闭音效'],['full','全屏切换']].map(([k,n])=>'<button title="'+n+'" aria-label="'+n+'" data-cmd="'+k+'">'+icon(k)+'</button>').join('')
}
// 装到桌面后没有地址栏，所以在浏览器里给一个安装入口。
async function installApp(){
  const ev=installEvent
  if(ev){
    installEvent=null
    try{
      ev.prompt()
      const {outcome}=await ev.userChoice
      tools()
      if(outcome==='accepted')toast('正在安装，完成后可从桌面图标进入')
      return
    }catch{tools()}
  }
  const steps=isIOS()
    ? '<p>用 Safari 打开本页，点底部的「分享」按钮，选择「添加到主屏幕」，再点「添加」。</p><p>以后从桌面图标进入，就是没有地址栏的独立窗口，横屏时铺满整块屏幕。</p>'
    : '<p>点浏览器右上角菜单里的「安装月夜雀亭」或「添加到主屏幕」。Chrome、Edge 也可以点地址栏右侧的安装图标。</p><p>装好后从桌面图标进入，就是没有地址栏的独立窗口，横屏时铺满整块屏幕。</p>'
  const lan=isSecureContext?'':'<p>现在是局域网地址，浏览器只允许添加桌面快捷方式。想要完整的独立窗口，请在电脑上用 http://localhost:17888/ 打开再安装。</p>'
  modal('安装到桌面',steps+lan+btn('知道了','close','primary'))
}
function landing(initial=false){
  resetMotion()
  if(!initial)sessionStorage.removeItem('seat')
  state=room=null;declaring=autoPass=false;clearInterval(clock)
  game.hidden=overlay.hidden=true;home.hidden=false;game.innerHTML=''
  $('tableLayer').hidden=true
  $('tableLayer').replaceChildren()
  $('scene').dataset.bg=backdrop
  $('landscape').style.setProperty('--bg',backdrop)
  document.body.classList.remove('playing')
  resize()
  tools()
  const install=isApp()?'':btn(icon('install')+'安装','install','guide')
  home.innerHTML='<div class="heroSkin">'+standee(face)+'</div>'+
  btn(avatar(face)+'<span>'+escapeText(name)+'<small>修改昵称 · 角色装扮</small></span>'+icon('edit'),'profile','profile')+
  '<div class="menu"><div class="moon">✦</div><h1>月夜雀亭<sup>雀<br>友</sup></h1><div class="subtitle">立直 · 山西 · 杭州</div>'+
  btn(icon('play')+'单人对局<b>›</b>','solo','play gold')+btn(icon('people')+'好友联机<b>›</b>','multi','play glass')+
  '<div class="shortcuts'+(install?' hasInstall':'')+'">'+btn(icon('cloth')+'装扮','profile','guide')+btn(icon('scenery')+'背景','scenery','guide')+btn(icon('book')+'玩法指南','book','guide')+install+'</div></div><div class="status"><i></i>'+(ready?'已连接':'正在连接…')+'</div>'
}
function modal(title,body,close='close'){
  overlay.hidden=false;overlay.innerHTML='<article>'+ (close?btn('×',close,'x'):'')+'<h2>'+title+'</h2>'+body+'</article>'
}
function showModes(solo){
  if(mode<3)lastRiichi=mode
  const group=mode<3?0:mode,local=mode>=3
  const options=[['日式立直','赤五 · 宝牌',0],['山西麻将','太原立四',3],['杭州麻将','白板万能',4]]
  const intro=group===3?'首抓四张单列，打立牌报听后才能胡。可碰杠，不可吃。':group===4?'白板万能，只准自摸。支持爆头、财飘和三摊承包。':'至少一个役才能和牌，门清听牌可立直。'
  modal(solo?'单人对局':'创建好友房','<div id="chooseMode" data-solo="'+Number(solo)+'"><p>'+(solo?'与三位电脑雀士对战 · 无出牌时限':'最多四人同桌 · 空位由电脑补齐')+'</p>'+
    '<div class="modes">'+options.map(([title,sub,id])=>btn(title+'<small>'+sub+'</small>','variant'+id,id===group?'chosen':'')).join('')+'</div>'+
    '<div class="duration">'+(local?[1,4,8]:[0,1,2]).map(n=>btn(local?n+' 局':modes[n],(local?'length':'mode')+n,(local?total:mode)===n?'chosen':'')).join('')+'</div>'+
    '<p class="intro">'+intro+'</p>'+btn(icon('book')+'查看本局规则','learn','guide')+'<br>'+btn(solo?'开始对局':'创建房间',solo?'begin':'host','primary')+'</div>')
}
function multi(){
  modal('好友联机',btn('创建好友房','create','primary')+'<div class="or">或加入已有房间</div><input id="code" placeholder="六位房间号" maxlength="6" inputmode="numeric">'+btn('加入房间','join','primary')+'<p>连接同一 Wi-Fi，扫描好友房二维码或点邀请链接即可入座。</p>')
}
function waiting(){
  const r=room
  // 邀请链接沿用访客当前访问的地址，局域网和公网链接都能把朋友带进来。
  const link=/^https?:$/.test(location.protocol)?location.origin:(r.addresses[0]||'')
  const host=r.me===0
  const people=[0,1,2,3].map(i=>r.players[i]?'<div class="'+(i===r.me?'me':'')+'">'+avatar(r.players[i].face)+'<span>'+r.players[i].name+'</span><small>'+(i===0?'房主':'玩家 '+(i+1))+(i===r.me?' · 我':'')+'</small></div>':'<div><i class="avatar empty">+</i>等待入座<small>空位</small></div>').join('')
  const share=link?'<div class="shareBox"><img alt="扫码加入好友房" src="/qr.png?base='+encodeURIComponent(link)+'&room='+r.code+'"><div><b>同一 Wi-Fi · 扫码入座</b><input readonly id="invite" aria-label="邀请链接" value="'+escapeText(link+'/?room='+r.code)+'" onclick="this.select()">'+btn('复制邀请链接','copy','secondary')+'</div></div>':'<p>未检测到局域网地址，请连接 Wi-Fi 后重新创建房间。</p>'
  modal(modes[r.mode]+(r.mode>=3?' · '+r.total+'局':''),'<div id="friends"><div class="roomCode">房间号 <strong class="number">'+r.code+'</strong><span>'+r.players.length+' / 4</span></div><div class="faces">'+people+'</div>'+share+(host?btn('开始对局 · 空位由电脑补齐','start','primary'):'<p class="waitingText">已入座，等待房主开局</p>')+'</div>','leave')
}
function guide(id=state?.mode??mode,back='close'){
  if(id>=3)return localGuide(id,back)
  riichiGuide()
  const x=overlay.querySelector('.x')
  x.dataset.cmd=back
  if(!state&&back==='close')overlay.querySelector('h2').insertAdjacentHTML('afterend',ruleTabs(0))
}
function ruleTabs(id){
  return '<div class="duration ruleTabs">'+[0,3,4].map(n=>btn(n?modes[n]:'日式立直','rule'+n,n===id?'chosen':'')).join('')+'</div>'
}
function localGuide(id,back){
  const sx=id===3
  const text=sx?
    '<h3>立牌与报听</h3>最先发的四张在左侧标「立」，其余九张可自由打出。不能吃，可以碰、明杠、补杠和暗杠。碰杠优先用普通牌，必须保留至少一张立牌。放过碰后，摸牌前不能再碰同一张。'+
    '<h3>怎么胡</h3>凑成四组顺子、刻子或杠，再加一对将。不算七对和十三幺。点「报听」，选择能听牌的立牌扣出，别人不能拿这张牌。报听后不能换牌或杠，自动摸切，可自摸或接炮。多人接炮时按出牌者的下家起依次截胡。放过接炮后本局不能再胡。'+
    '<h3>计分示例</h3>另外三家各付底分 1。赢家为庄加 1，数牌恰有两门加 1，嵌张或边张加 1，同门 123、456、789 青龙加 20。自摸把以上合计翻倍，再加赢家每个明杠或补杠 1、暗杠 2。未报听者点炮另付 1。例：庄家缺门自摸，无其他加分，每家付 6。'+
    '<h3>牌尾与换庄</h3>保留 14 张，第二杠起每多一杠多留 2 张。庄胡或无杠荒庄连庄，其他情况由下家坐庄。':
    '<h3>白板万能</h3>四张白板固定为财神，可在暗手中代任意牌，补顺子、刻子或将。比如八万、九万加白板可当七八九万。财神不能吃碰杠，也不能代牌副露。只能吃上家，可碰杠任意一家。'+
    '<h3>自摸与爆头</h3>只准自摸。四组加一对或门清七对均可胡，有财也可普通胡。摸牌前已有四组或六对，余一张财神，摸到任意牌都能配将，叫爆头。'+
    '<h3>财飘</h3>打出白板后仍能爆头即财飘。到飘家下一摸前，其余玩家只能摸切或自摸，不能鸣牌或杠。下一摸爆头时每飘一次再翻倍，可连续飘。普通打白板不触发。'+
    '<h3>计分与连庄</h3>每家底分 1。七对、爆头、杠开各 ×2，七对每组四张相同真牌再 ×2，倍率相乘。庄家参与的支付另乘 2，连庄一次乘 4，再连庄最高乘 8。庄胡或荒庄连庄，闲胡下家坐庄。例：首局闲家爆头，庄家付 4，两闲家各付 2。'+
    '<h3>三摊承包</h3>甲吃、碰、直杠乙共三次，甲胡则乙包三家，乙胡则甲包三家再翻倍。所有座位适用，多笔承包分别结算。补杠不重复算摊。牌墙摸尽荒庄。'
  modal(sx?'山西 · 太原立四':'杭州 · 白板财神',(!state&&back==='close'?ruleTabs(id):'')+'<div class="manual localManual">本桌采用四人 136 张，无花、无赤五、无宝牌，东家坐庄。起分 0，按所选局数结算，荒庄计一局且不计分。杠后从牌尾补牌，无抢杠胡。'+text+
    '<h3>操作</h3>点牌或拖入牌桌出牌。联机出牌 45 秒，应答 20 秒，超时优先胡牌，否则自动出牌或过。单人不限时。</div>',back)
}
function riichiGuide(){
  modal('玩法指南','<div class="manual"><h3>和牌条件</h3>通常集齐四组顺子或刻子和一对将牌，并至少有一个役。七对子和国士无双也能和牌。宝牌只加番，不能单独成役。<h3>摸牌与出牌</h3>向上拖入牌桌并松手出牌，拖回手牌区取消。也可单击出牌，触屏轻点两次确认。鼠标悬停时会标亮同牌，若打出后听牌，会显示等待的牌。右键可摸切或跳过鸣牌。<h3>吃、碰、杠</h3>只能吃上家的牌，可以碰或杠任意玩家的牌。副露后无法立直，可尝试役牌（三元牌、场风、自风的刻子）或断幺九（全是二至八的数牌）。<h3>立直与振听</h3>门清听牌后点「立直」，再打出亮起的牌，支付 1000 点，此后自动摸切。等的牌中有自己打过的牌时只能自摸。放过荣和会暂时振听，立直后则持续到本局结束。<h3>对局设置</h3>起始 25000 点，含三张赤五。一局战流局后重开，东风和半庄有连庄、延长及负分结束。联机出牌 45 秒、应答 20 秒，超时优先和牌，否则自动出牌或过。单人不限时。</div>')
}
function send(type,data={}){
  if(!ready)return toast('正在重新连接，请稍候')
  ws.send(JSON.stringify({type,...data}))
}
function connect(){
  ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host)
  ws.onopen=()=>{
    ready=true
    const params=new URLSearchParams(location.search),code=params.get('room'),act=params.get('act')
    const previous=sessionStorage.seat&&JSON.parse(sessionStorage.seat)
    if(previous&&(!code||previous.code===code))send('resume',previous)
    else {
      landing()
      if(/^\d{6}$/.test(code))send('join',{code,name,face,guest:!localStorage.nick})
      // 桌面快捷方式的启动参数：直接进入对应入口。
      else if(act==='solo'||act==='multi'){
        history.replaceState(null,'','/')
        act==='solo'?showModes(true):multi()
      }
    }
  }
  ws.onclose=()=>{ready=false;toast('连接中断，正在重连…');setTimeout(connect,1700)}
  ws.onmessage=e=>{
    const a=JSON.parse(e.data)
    switch(a.type){
      case 'key':sessionStorage.seat=JSON.stringify({code:a.code,key:a.key});history.replaceState(null,'','/');break
      case 'room':room=a;waiting();break
      case 'reset':landing();break
      case 'play':render(a);break
      case 'end':end(a);break
      case 'fx':cutin(a);break
      case 'emote':bubble(a);break
      default:
        if(a.type==='error'&&location.search.includes('room=')){history.replaceState(null,'','/');multi()}
        toast(a.text)
    }
  }
}
function act(i){
  if(!ready||!state?.choices[i])return
  send('act',{seq:state.seq,index:i})
  state.choices=[];clearInterval(clock)
  if($('actions')){$('actions').innerHTML='';$('hint').textContent='等待其他玩家…'}
  if($('next'))$('next').textContent='等待其他玩家…'
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button')
  if(!b||b.closest('#hand'))return
  unlockAudio()
  sound(720,.10,.04)
  const k=b.dataset.cmd
  if(!k)return
  if(b.closest('.wardrobe'))return wardrobeAction(k)
  if(k.startsWith('rule'))return guide(+k.slice(4))
  if($('chooseMode')&&b.closest('#chooseMode')){
    const solo=$('chooseMode').dataset.solo==='1'
    if(k==='learn')return guide(mode,solo?'solo':'create')
    if(k.startsWith('variant'))mode=+k.slice(7)||lastRiichi
    if(k.startsWith('mode'))mode=+k.slice(4)
    if(k.startsWith('length'))total=+k.slice(6)
    if(k!=='begin'&&k!=='host'){
      localStorage.mode=mode;localStorage.total=total;return showModes(solo)
    }
  }
  if(k.startsWith('act'))return act(+k.slice(3))
  if(k.startsWith('say')){send('emote',{i:+k[3]});overlay.hidden=true;return}
  switch(k){
    case 'close':overlay.hidden=true;break
    case 'book':guide();break
    case 'profile':openWardrobe('person');break
    case 'scenery':openWardrobe('scenery');break
    case 'cloth':openWardrobe('desk');break
    case 'sound':case 'mute':
      muted=!muted;localStorage.muted=+muted;tools();unlockAudio()
      if(audioBus)audioBus.gain.setTargetAtTime(muted?0:.82,ctx.currentTime,.008)
      if(!muted)chime([660,880])
      break
    case 'full':try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch{toast('当前浏览器不支持全屏')};break
    case 'install':installApp();break
    case 'solo':showModes(true);break
    case 'multi':multi();break
    case 'create':showModes(false);break
    case 'begin':case 'host':case 'join':
      send(k==='begin'?'solo':k,{name,face,mode,total,code:$('code')?.value.trim(),guest:k==='join'&&!localStorage.nick});break
    case 'copy':$('invite').select();try{await navigator.clipboard.writeText($('invite').value);toast('邀请链接已复制')}catch{toast(document.execCommand('copy')?'已复制':'请手动复制所选链接')};break
    case 'start':case 'leave':send(k);break
    case 'exit':modal('离开对局','<p>离开后将无法返回这场对局。</p>'+btn('确认离开','leave','primary'));break
    case 'declare':declaring=!declaring;selected=-1;controls();break
    case 'pass':autoPass=!autoPass;controls();break
    case 'chat':modal('快捷发言',emotes.map((t,i)=>btn(t,'say'+i,'secondary')).join(''));break
  }
})

let drag=null,flight=null
function stagePoint(clientX,clientY){
  const r=$('stage').getBoundingClientRect()
  if(turned)return {x:(clientY-r.top)*1600/r.height,y:(r.right-clientX)*900/r.width}
  return {x:(clientX-r.left)*1600/r.width,y:(clientY-r.top)*900/r.height}
}
function centerOf(el){
  const r=el.getBoundingClientRect()
  return stagePoint(r.left+r.width/2,r.top+r.height/2)
}
function floatTile(p,{x,y}){
  const el=document.createElement('div')
  el.className='floatTile';el.innerHTML=tile(p)
  el.style.transform='translate('+x+'px,'+y+'px)'
  $('fx').append(el)
  return el
}
function throwTile(b,index,ghost){
  if(!ready||!state?.choices[index]?.reply.dapai){ghost?.remove();return}
  const el=ghost||floatTile(b.firstElementChild.dataset.p,centerOf(b))
  const n=document.querySelectorAll('.dir0 .river .tile').length
  const x=720+32*(n%6),y=511+45*Math.floor(n/6)
  const from=centerOf(el)
  b.classList.add('lifted')
  sweep(620,3400,.23,.14)
  el.animate([
    {transform:el.style.transform},
    {transform:'translate('+(from.x+x)/2+'px,'+((from.y+y)/2-52)+'px) scale(.91) rotate(-6deg)',offset:.4},
    {transform:'translate('+x+'px,'+y+'px) scale(.42)'}
  ],{duration:220,easing:'ease-out',fill:'forwards'})
  flight=el
  act(index)
}
function moveDrag(e){
  const d=drag
  if(!d||e.pointerId!==d.id)return
  const pt=stagePoint(e.clientX,e.clientY)
  if(!d.ghost){
    if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)return
    d.ghost=floatTile(d.p,pt)
    d.b.classList.add('lifted')
    $('hand').classList.add('dragging')
    sweep(500,2500,.23,.24);sound(895,.12,.07)
  }
  const y=pt.y-(e.pointerType==='touch'?105:18)
  d.ghost.style.transform='translate('+pt.x+'px,'+y+'px) rotate('+Math.max(-9,Math.min(9,(pt.x-d.origin.x)*.025))+'deg)'
  const valid=pt.y<(e.pointerType==='touch'?686:744)&&pt.y>0&&pt.x>0&&pt.x<1600
  if(valid!==d.valid){
    if(valid)sound(1175,.28,.055)
    d.valid=valid
    $('hand').classList.toggle('armed',valid)
    d.ghost.classList.toggle('armed',valid)
    $('hint').innerHTML=valid?(declaring?(state.mode===3?'松手报听':'松手立直'):'松手出牌')+'　'+(waits(state.choices[d.index]?.wait)||''):'向上拖入牌桌 · 松手取消'
  }
  if(d.last&&Math.hypot(pt.x-d.last.x,y-d.last.y)>8){
    const tail=effect('ribbon','',300)
    const dx=d.last.x-pt.x,dy=d.last.y-y
    tail.style.cssText='left:'+pt.x+'px;top:'+y+'px;width:'+(Math.hypot(dx,dy)+5)+'px;rotate:'+Math.atan2(dy,dx)+'rad'
  }
  d.last={x:pt.x,y}
}
function finishDrag(e,discard=false){
  const d=drag
  if(!d||(e&&e.pointerId!==d.id))return
  if(discard)moveDrag(e)
  drag=null
  if(d.b.hasPointerCapture(d.id))d.b.releasePointerCapture(d.id)
  // A cancelled drag may still generate a delayed click on touch devices.
  d.b.skipClick=!!d.ghost||!discard
  if(!d.ghost)return
  $('hand').classList.remove('dragging','armed')
  $('hint').innerHTML=d.msg
  if(discard&&d.valid&&ready&&state===d.state&&state.choices[d.index]){
    throwTile(d.b,d.index,d.ghost)
  }else{
    sweep(1500,400,.15,.14)
    const {x,y}=d.origin
    const motion=d.ghost.animate([{transform:d.ghost.style.transform},{transform:'translate('+x+'px,'+y+'px)'}],{duration:150,easing:'ease-out'})
    motion.onfinish=()=>{d.ghost.remove();d.b.classList.remove('lifted')}
  }
}
function resetMotion(){
  finishDrag()
  flight?.remove();flight=null
}
addEventListener('blur',()=>finishDrag())
addEventListener('keydown',e=>{if(e.key==='Escape')finishDrag()})
function relative(l){return (l-state.l+4)%4}
function render(a){
  const thrown=flight&&a.t==='dapai'&&a.turn===a.l
  resetMotion()
  const fresh=!state||state.type!=='play'||state.seq!==a.seq
  if(!state||a.t==='qipai'||a.result)overlay.hidden=true
  home.hidden=true;game.hidden=false;document.body.classList.add('playing')
  if(!state||a.t==='qipai')resize()
  state=a;declaring=false;selected=-1;clearInterval(clock);tools()
  const [wind,num,honba,sticks]=a.round,local=a.mode>=3,sx=a.mode===3
  const round=local?'第'+a.handNo+'局':winds[wind]+'一二三四'[num]+'局'
  const subtitle=local?(a.total+'局制 · '+(honba?'连庄'+honba:'平庄')):'本场 '+honba+'　立直 '+sticks
  const regionalInfo=sx?(a.blocked?'过胡 · 本局禁胡':a.players[a.l].riichi?'已报听 · 自动摸切':'立四 · 先报听再胡'):(a.floating!=null?winds[a.floating]+'家财飘 · 只摸切':'白板财神 · 只自摸')
  game.dataset.mode=a.mode
  if($('tableLayer').hidden)applyTable()
  game.innerHTML=(local?btn((sx?'':tile('z5'))+'<div>'+modes[a.mode]+'<small>'+regionalInfo+'</small></div>'+icon('book'),'book','dora localBadge'):'<div class="dora"><span>宝牌指示</span>'+Array.from({length:5},(_,i)=>tile(a.dora[i])).join('')+'</div>')+
  '<div class="counter"><strong>'+round+'</strong><div>余 <b>'+a.left+'</b> 枚</div><small>'+subtitle+'</small>'+
  a.players.map((p,l)=>'<i style="--angle:'+(-90*relative(l))+'deg" class="'+(l===a.turn?'lit':'')+'">'+winds[l]+'</i>').join('')+'</div>'+
  a.players.map((p,l)=>{
    const d=relative(l),river=p.river.filter(x=>!/[+=-]$/.test(x))
    const tag=p.riichi?(sx?'报听':'立直'):p.float?'财飘 ×'+p.float:p.sources?.some(n=>n>=3)?'三摊':''
    return '<div class="seat pos'+d+(l===a.turn?' active':'')+'" id="s'+l+'">'+avatar(p.face)+'<div><span>'+winds[l]+'</span> '+p.name+'<b>'+p.score+'</b></div>'+(tag?'<em>'+tag+'</em>':'')+'</div>'+
    '<div class="axis dir'+d+'"><div class="river">'+river.map((x,i)=>tile(x==='?'?null:x,(x.includes('*')?'riichi ':'')+(l===a.turn&&a.t==='dapai'&&i===river.length-1?'latest':''))).join('')+'</div>'+
    (d?'<div class="backs">'+Array.from({length:p.count},()=>tile()).join('')+'</div>':'')+
    '<div class="open">'+p.meld.map(meld).join('')+'</div></div>'
  }).join('')+
  '<div id="hint"></div><div id="actions"></div><div id="hand"></div><div id="pass"></div><div id="time"></div>'
  controls()
  if(a.seconds&&a.choices.length){
    let n=a.seconds
    $('time').textContent=n
    clock=setInterval(()=>{if($('time'))$('time').textContent=--n>0?n:'';if(n<=0)clearInterval(clock)},1000)
  }
  if(a.result){
    result(a)
    if(fresh&&a.t==='hule')victory(a)
  }
  if(!fresh)return
  if(a.t==='qipai'){chime([330,440,494,660]);banner(round)}
  if(a.t==='dapai'){
    clack(thrown?0:.145,a.turn===a.l?1:.73)
    const latest=document.querySelector('.latest')
    if(latest){
      const {x,y}=centerOf(latest)
      burst(x,y,16)
      const ripple=effect('ripple','',620)
      ripple.style.cssText='left:'+x+'px;top:'+y+'px;animation-delay:'+(thrown?0:145)+'ms'
      latest.animate([{transform:thrown?'scale(1.22)':'translateY(175px) scale(1.55) rotate(-9deg)',opacity:thrown?1:.4},{transform:'translateY(-5px) scale(1.1)',offset:.78},{transform:'none'}],{duration:thrown?130:210,easing:'ease-out'})
    }
  }
  if(a.draw&&a.turn===a.l&&!a.result){sweep(430,1850,.18,.22);clack(.13,.42);document.querySelector('.draw')?.animate([{transform:'translate(28px,-38px)',opacity:.3},{transform:'none'}],220)}
}
function waits(list){return list?.length?(list.length>24?'听 '+list.length+' 种牌':'听牌　'+list.map(p=>tile(p)).join('')):''}
function controls(){
  finishDrag()
  const a=state,c=a.choices,hand=unpack(a.hand),canPlay=c.some(x=>x.reply.dapai),canPass=c.findIndex(x=>x.label==='过')
  const declaration=a.mode===3?'报听':'立直'
  const mustDeclare=canPlay&&!c.some(x=>x.label==='打')
  if(mustDeclare)declaring=true
  const msg=declaring?declaration+' · 请选择亮起的牌':canPlay?(document.body.classList.contains('phone')?'上拖出牌 · 或点两次':'轮到你出牌'):canPass>=0?'请选择操作':a.ting.length?waits(a.ting):a.turn<0?'配牌中':a.players[a.turn].name+' 的回合'
  $('hint').innerHTML=msg
  $('pass').innerHTML=btn(autoPass?'✓ 不鸣牌':'不鸣牌','pass',autoPass?'on':'')
  $('actions').innerHTML=(!mustDeclare&&c.some(x=>x.label===declaration)?btn((declaring?'取消':'')+declaration,'declare','power'):'')+c.map((x,i)=>{
    if(['打','立直','报听','继续'].includes(x.label)||declaring)return ''
    const m=x.reply.fulou||x.reply.gang
    return btn(x.label+(m?'<span>'+tiles(m)+'</span>':''),'act'+i,x.label==='过'?'skip':'power')
  }).join('')
  if(autoPass&&canPass>=0&&!c.some(x=>x.reply.hule))return autoSkip()
  function autoSkip(){const seq=a.seq;setTimeout(()=>{if(state?.seq===seq&&autoPass)act(canPass)},180);drawHand()}
  drawHand()
  function drawHand(){
    $('hand').innerHTML=hand.map((p,i)=>{
      const draw=i===hand.length-1&&a.draw
      const index=c.findIndex(x=>x.label===(declaring?declaration:'打')&&(a.mode>=3?x.reply.slot===i:x.reply.dapai.replace('*','')===p+(draw?'_':'')))
      const lock=i<a.lock
      return '<button class="'+(lock?'standing ':'')+(i===a.lock-1?'lastStanding ':'')+(draw?'draw ':'')+(canPlay&&index<0?'off':'')+'" data-index="'+index+'" aria-label="'+(lock?'立牌':'')+tileName(p)+'">'+tile(p)+'</button>'
    }).join('')
    document.querySelectorAll('#hand button').forEach((b,i)=>{
      const index=+b.dataset.index
      const highlight=()=>{
        document.querySelectorAll('.match,.selected').forEach(t=>t.classList.remove('match','selected'))
        document.querySelectorAll('[data-p="'+hand[i]+'"]').forEach(t=>t.classList.add('match'))
        $('hint').innerHTML=waits(c[index]?.wait)||msg
      }
      b.onpointerenter=e=>{if(e.pointerType==='mouse')highlight()}
      b.onpointerleave=e=>{if(e.pointerType==='mouse'){
        document.querySelectorAll('.match').forEach(t=>t.classList.remove('match'));$('hint').innerHTML=msg
      }}
      b.onclick=e=>{
        if(index<0||drag||(b.skipClick&&e.detail))return
        if((e.pointerType==='touch'||matchMedia('(pointer:coarse)').matches)&&selected!==i){
          selected=i;highlight();b.classList.add('selected')
          if(!c[index].wait?.length)$('hint').textContent=tileName(hand[i])+' · 再点一次'+(declaring?declaration:'出牌')
          return
        }
        throwTile(b,index)
      }
      b.onpointerdown=e=>{
        if(drag||!e.isPrimary||e.button!==0||index<0||!a.choices[index]||!ready)return
        b.skipClick=false
        b.setPointerCapture(e.pointerId)
        drag={b,id:e.pointerId,x:e.clientX,y:e.clientY,origin:centerOf(b),p:hand[i],index,msg,state:a}
      }
      b.onpointermove=moveDrag
      b.onpointerup=e=>finishDrag(e,true)
      b.onlostpointercapture=b.onpointercancel=e=>finishDrag(e)
    })
  }
}
game.oncontextmenu=e=>{
  e.preventDefault()
  if(drag){finishDrag();return}
  if(!overlay.hidden||declaring)return
  const i=state.choices.findIndex(x=>x.label==='过'||x.reply.dapai?.endsWith('_'))
  if(i>=0&&!state.choices.some(c=>c.reply.hule))act(i)
}
function yaku(name){
  const words={'ダブル':'两','ドラ':'宝牌','一発':'一发','門前清自摸和':'门前清自摸和','対々和':'对对和','槍槓':'抢杠','嶺上開花':'岭上开花','撈魚':'捞鱼','場風':'场风','自風':'自风','翻牌':'役牌','發':'发','東':'东','裏':'里','盃':'杯','順':'顺','対':'对','帯':'带','純':'纯','気通貫':'气通贯','頭':'头','無':'无','単騎':'单骑','緑':'绿','槓':'杠','蓮宝燈':'莲宝灯','種':'种','満':'满','風':'风','開':'开'}
  for(const [from,to] of Object.entries(words))name=name.replaceAll(from,to)
  return name
}
function result(a){
  const h=a.result,p=a.players[h.l]
  modal(p?(h.baojia==null?'自摸':'荣和')+' · '+p.name:yaku(h.name||'流局'),
   (p?'<div class="won">'+h.shoupai.split(',').map(s=>'<span>'+tiles(s)+'</span>').join('')+'</div><p>'+h.hupai.map(x=>yaku(x.name)+' '+(typeof x.fanshu==='number'?x.fanshu+'番':x.fanshu)).join('　')+'</p><strong class="sum">'+(h.summary||(h.damanguan?h.damanguan+' 倍役满':h.fanshu+' 番 '+(h.fu||'')+(h.fu?' 符':'')))+'　'+h.defen+' 点</strong>':'')+
   '<div class="changes">'+a.players.map((p,l)=>'<div>'+winds[l]+' · '+p.name+'<b class="'+(h.fenpei[l]<0?'loss':'')+'">'+(h.fenpei[l]>0?'+':'')+h.fenpei[l]+'</b></div>').join('')+'</div><button id="next" class="primary" data-cmd="act0">'+(a.choices.length?'继续':'等待其他玩家…')+'</button>',null)
}
function end(a){
  resetMotion()
  state=a;clearInterval(clock);chime([440,554,660,880])
  modal('终局 · 第'+'一二三四'[a.rank[a.id]-1]+'名','<div class="ranks">'+[1,2,3,4].map(n=>{
    const i=a.rank.indexOf(n),p=a.players[i]
    return '<div class="'+(i===a.id?'mine':'')+'">'+n+avatar(p.face)+p.name+'<b>'+a.scores[i]+'</b></div>'
  }).join('')+'</div>'+btn('返回大厅','leave','primary'),null)
}
function effect(cls,html,time){
  const el=document.createElement('div');el.className=cls;el.innerHTML=html;$('fx').append(el)
  setTimeout(()=>el.remove(),time);return el
}
function banner(s){effect('banner',s,1350)}
function victory(a){
  const h=a.result,p=a.players[h.l],tsumo=h.baojia==null
  const winTile=unpack(h.shoupai.split(',')[0]).at(-1)
  const label=tsumo?'自摸':'荣和'
  const value=h.summary||(h.damanguan?(h.damanguan===1?'役满':h.damanguan+' 倍役满'):h.fanshu+' 番'+(h.fu?' · '+h.fu+' 符':''))
  const duration=2650
  const scene=effect('victory '+(tsumo?'tsumo':'ron'),
    '<div class="winArt"><div class="aura"></div><div class="silhouette">'+standee(p.face)+'</div></div><div class="seal"></div><div class="winText">'+
    '<div class="winner">'+p.name+'</div><strong>'+label+'</strong>'+
    '<div class="winValue">'+tile(winTile)+'<div>'+value+'<br><b>'+h.defen+'</b> 点</div></div></div>'+
    '<div class="slash"></div><div class="glint"></div>',duration)
  overlay.inert=true
  const panel=overlay.firstElementChild
  panel.animate([{opacity:0,transform:'scale(.93)'},{opacity:1,transform:'none'}],{delay:duration-450,duration:390,fill:'backwards'})
  setTimeout(()=>{overlay.inert=false},duration-320)
  victorySound(tsumo)
  for(let i=0;i<52;i++){
    const fleck=document.createElement('i')
    fleck.className=i%4?'ember':'leaf'
    scene.append(fleck)
    const x=Math.random()*1700,y=Math.random()*1040
    fleck.animate([
      {transform:'translate('+x+'px,'+y+'px) rotate(0deg)',opacity:0},
      {opacity:.94,offset:.25},
      {transform:'translate('+(x-200-Math.random()*370)+'px,'+(y-120-Math.random()*240)+'px) rotate(350deg)',opacity:0}
    ],{duration:1400+Math.random()*1100,delay:Math.random()*750,fill:'both'})
  }
}
function cutin(a){
  const p=state?.players[a.l];if(!p)return
  // Score each winner separately, including a double ron.
  if(a.label==='zimo'||a.label==='rong'){
    sweep(180,3200,.75,.25)
    sound(147,.82,.13,0,'triangle')
    const seat=$('s'+a.l)
    if(seat)seat.animate([{filter:'brightness(1)'},{filter:'brightness(2.1)',boxShadow:'0 0 58px #ffcf76'},{filter:'brightness(1)'}],860)
    return
  }
  const label={zimo:'自摸',rong:'荣和',gang:'杠',chi:'吃',peng:'碰',lizhi:'立直',ting:'报听',piao:'财飘'}[a.label]
  const big=label.length>1
  chime(big?[392,494,587,784,988]:[523,784])
  if(big)effect('cut',avatar(p.face)+'<span>'+p.name+'</span><b>'+label+'</b>',1100)
  else banner(label+' <small>'+p.name+'</small>')
  burst(800,410,big?85:32)
}
function bubble(a){
  const s=$('s'+a.l)
  if(!s)return
  const b=effect('bubble',emotes[a.i],2300)
  b.style.left=s.offsetLeft+85+'px';b.style.top=s.offsetTop+(s.offsetTop<100?102:-55)+'px'
}
function burst(x,y,n){
  for(let i=0;i<n;i++){
    const a=Math.random()*6.28,r=(.3+Math.random())*(n>20?370:71),el=effect('spark','',850)
    el.style.left=x+'px';el.style.top=y+'px'
    el.animate([{transform:'scale(0)'},{transform:'scale(1)',offset:.14},{transform:'translate('+r*Math.cos(a)+'px,'+r*Math.sin(a)+'px) rotate(230deg) scale(.2)',opacity:0}],{delay:100,duration:340+Math.random()*380,fill:'both',easing:'ease-out'})
  }
}
for(let i=0;i<32;i++){
  const el=document.createElement('i');el.className=i%4?'firefly':'leaf'
  el.style.cssText='left:'+Math.random()*105+'%;animation-duration:'+(9+Math.random()*12)+'s;animation-delay:-'+Math.random()*19+'s'
  $('scene').append(el)
}
// 可安装网页应用：离线外壳 + 桌面启动。
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;tools()})
addEventListener('appinstalled',()=>{installEvent=null;tools();toast('已安装到桌面')})
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}))
landing(true);connect()

