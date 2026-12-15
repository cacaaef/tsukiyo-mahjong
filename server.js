'use strict'
const http=require('node:http'), fs=require('node:fs'), os=require('node:os')
const {randomUUID,randomInt}=require('node:crypto')
const M=require('@kobalab/majiang-core'), AI=require('@kobalab/majiang-ai')
const {WebSocketServer}=require('ws')
const {faces:names,sheets,cleanNick}=require('./public/roster')
const {LocalGame}=require('./local-game')
const QR=require('qrcode')
const port=Number(process.env.PORT)||17888
function addresses(){
  const grade=n=>/wlan|wi-?fi|无线/i.test(n)?0:/virtual|vmware|vethernet/i.test(n)?2:1
  return Object.entries(os.networkInterfaces()).sort(([a],[b])=>grade(a)-grade(b))
    .flatMap(([,v])=>v).filter(a=>a.family==='IPv4'&&!a.internal&&!a.address.startsWith('169.254.'))
    .map(a=>'http://'+a.address+':'+port)
}
const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css','/tiles.js':'tiles.js','/lobby.png':'lobby.png','/lobby.webp':'lobby.webp','/faces.png':'faces.png',
  '/manifest.webmanifest':'manifest.webmanifest','/sw.js':'sw.js'}
// 大图同时保留 png 原图和体积小得多的 webp，页面引用 webp。
for(const file of ['roster.js','wardrobe.js','wardrobe.css','mobile.css','felt.png','felt.webp','mats.png','mats.webp',...sheets.flatMap(s=>[s+'.png',s+'.webp'])])files['/'+file]=file
const iconFiles=['icon-192.png','icon-512.png','maskable-512.png','apple-touch-icon.png','favicon-64.png']
for(const file of iconFiles)files['/icons/'+file]='icons/'+file
const types={html:'text/html',css:'text/css',js:'text/javascript',png:'image/png',webp:'image/webp',
  webmanifest:'application/manifest+json'}
const server=http.createServer((req,res)=>{
  const url=req.url.split('?')[0], file=Object.hasOwn(files,url)&&files[url]
  if(url==='/qr.png'){
    const q=new URLSearchParams(req.url.slice(url.length+1)),code=q.get('room'),base=q.get('base')
    // 二维码链接必须指向可以访问到本机的地址：局域网地址，或访客正在用的域名（如公网隧道）。
    const known=(()=>{try{const b=new URL(base);return b.host===req.headers.host||addresses().includes(b.origin)}catch{return false}})()
    if(!known||!/^\d{6}$/.test(code)||!rooms.has(code))return res.writeHead(404).end()
    return QR.toBuffer(base+'/?room='+code,{margin:4,scale:10,errorCorrectionLevel:'M'}).then(data=>{
      res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'no-store'}).end(data)
    }).catch(()=>res.writeHead(500).end())
  }
  if(!file) return res.writeHead(404).end()
  const type=types[file.split('.').at(-1)]
  // The service worker and manifest must stay fresh so updates reach installed apps.
  const cache=type.startsWith('image/')?'max-age=3600':url==='/sw.js'?'no-cache,no-store,must-revalidate':'no-cache'
  res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':cache})
  fs.createReadStream(__dirname+'/public/'+file).pipe(res)
})
const socket=new WebSocketServer({server,maxPayload:2048})
const rooms=new Map()
const send=(ws,msg)=>{if(ws?.readyState===1)ws.send(JSON.stringify(msg))}
function tell(r,msg){for(const p of r.players)send(p.ws,msg)}
function lobby(r){
  const links=addresses()
  r.players.forEach((p,i)=>send(p.ws,{type:'room',code:r.code,mode:r.mode,total:r.total,players:r.players.map(({name,face})=>({name,face})),me:i,addresses:links}))
}
function remove(r){
  r.closed=true
  rooms.delete(r.code)
  r.game?.stop()
  for(const p of r.players){clearTimeout(p.timer);if(p.ws)p.ws.player=null}
}
function leave(p){
  const r=p.room
  if(p.ws)p.ws.player=null
  p.ws=null
  if(!r.game)r.players.splice(r.players.indexOf(p),1)
  if(!r.players.some(a=>a.ws)) remove(r)
  else if(!r.game)lobby(r)
  else {p.gone=true; p.respond();tell(r,{type:'notice',text:p.name+' 已离桌，改为自动出牌'})}
}
// Generate a closed set of legal replies. The client only submits an index.
function options(g,l,t,data){
  const m=g.model, h=m.shoupai[l], own=l===m.lunban, out=[]
  const add=(label,reply,extra)=>out.push({label,reply,...extra})
  if(t==='hule'||t==='pingju')add('继续',{})
  if(own&&(['zimo','gangzimo'].includes(t)||t==='fulou'&&!/^[mpsz]\d{4}/.test(data.m))){
    if(t!=='fulou'){
      if(g.allow_hule())add('自摸',{hule:'-'})
      if(g.allow_pingju())add('九种九牌',{daopai:'-'})
      for(const gang of g.get_gang_mianzi()||[])add('杠',{gang})
    }
    const riichi=g.allow_lizhi()||[]
    for(const dapai of g.get_dapai()){
      const after=h.clone().dapai(dapai)
      const wait=M.Util.xiangting(after)===0?M.Util.tingpai(after):[]
      add('打',{dapai},{wait})
      if(riichi.includes(dapai))add('立直',{dapai:dapai+'*'},{wait})
    }
  }
  if(!own&&(t==='dapai'||(t==='gang'&&!/^[mpsz]\d{4}$/.test(data.m)))){
    if(g.allow_hule(l))add('荣和',{hule:'-'})
    if(t==='dapai'){
      for(const [label,list] of [['杠',g.get_gang_mianzi(l)],['碰',g.get_peng_mianzi(l)],['吃',g.get_chi_mianzi(l)]]){
        for(const fulou of list||[])add(label,{fulou})
      }
    }
    if(out.length)add('过',{})
  }
  return out
}
class Human {
  constructor(room,ws,name,face){Object.assign(this,{room,ws,name,face,key:randomUUID(),seq:0})}
  action(msg,callback){
    if(!callback||this.room.closed)return
    const g=this.room.game, m=g.model, t=Object.keys(msg)[0], data=msg[t]
    const id=this.room.players.indexOf(this), l=m.player_id.indexOf(id)
    if(t==='kaiju')return callback()
    if(t==='jieju'){
      this.last={type:'end',id,rank:data.rank,scores:data.defen,players:this.room.players.map(({name,face})=>({name,face}))}
      send(this.ws,this.last)
      return callback()
    }
    const choices=options(g,l,t,data), h=m.shoupai[l], seq=++this.seq
    const seconds=this.room.solo?0:choices.some(c=>c.label==='打')?45:20
    const state=this.last={type:'play',seq,t,l,choices,seconds,mode:this.room.mode,
      players:m.player_id.map((idx,i)=>{
        const {name,face,bot}=this.room.players[idx],s=m.shoupai[i]
        return {name,face,bot,score:m.defen[idx],river:m.he[i]._pai.slice(),meld:s._fulou.slice(),riichi:s.lizhi,count:13-3*s._fulou.length+(s._zimo?1:0)}
      }),hand:h.toString().split(',')[0],draw:h._zimo?.length===2?h._zimo:null,
      ting:!h._zimo&&M.Util.xiangting(h)===0?M.Util.tingpai(h):[],
      turn:m.lunban,left:m.shan.paishu,dora:m.shan.baopai,round:[m.zhuangfeng,m.jushu,m.changbang,m.lizhibang],
      result:['hule','pingju'].includes(t)?data:null}
    send(this.ws,state)
    if(!choices.length)return callback()
    this.pending=callback
    if(this.gone||h.lizhi&&choices.length===1&&choices[0].label==='打') this.timer=setTimeout(()=>this.respond(),250)
    else if(seconds)this.timer=setTimeout(()=>this.respond(),seconds*1000)
  }
  respond(index){
    if(!this.pending)return
    const opts=this.last.choices
    const item=index==null?(opts.find(c=>c.reply.hule)||opts.at(-1)):opts[index]
    if(!item)return
    clearTimeout(this.timer)
    const done=this.pending
    this.pending=null
    this.last.choices=[]
    done(item.reply)
  }
}
function start(r){
  const faces=names.map((_,i)=>i).filter(f=>!r.players.some(p=>p.face===f))
  while(r.players.length<4){
    const [face]=faces.splice(randomInt(faces.length),1)
    r.players.push(Object.assign(new AI(),{name:names[face],face,bot:true}))
  }
  if(r.mode>=3){
    r.game=new LocalGame(r,send,tell)
    return r.game.start()
  }
  const g=r.game=new M.Game(r.players,()=>{},M.rule({'場数':r.mode}),'月夜雀亭')
  g.model.player=r.players.map(p=>p.name)
  g.speed=1.9
  g.say=(label,l)=>tell(r,{type:'fx',label,l})
  g.delay=(cb,time)=>setTimeout(()=>{if(!r.closed)cb()},time??900)
  g.kaiju(r.solo?0:undefined)
}
socket.on('connection',(ws,req)=>{
  if(req.headers.origin&&(!URL.canParse(req.headers.origin)||new URL(req.headers.origin).host!==req.headers.host))return ws.close()
  ws.alive=true
  ws.on('pong',()=>ws.alive=true)
  ws.on('error',()=>ws.terminate())
  const error=text=>send(ws,{type:'error',text})
  ws.on('message',raw=>{
    let a
    try{a=JSON.parse(raw)}catch{return}
    if(!a||typeof a!=='object')return
    const p=ws.player
    if(!p){
      if(a.type==='resume'){
        const old=rooms.get(a.code)?.players.find(x=>!x.bot&&x.key===a.key&&!x.gone)
        if(!old)return send(ws,{type:'reset'})
        if(old.ws){old.ws.player=null;old.ws.close()}
        old.ws=ws;ws.player=old;clearTimeout(old.grace)
        if(old.last)send(ws,old.last)
        else lobby(old.room)
        return
      }
      if(!['solo','host','join'].includes(a.type))return
      let r=rooms.get(a.code)
      if(a.type==='join'){
        if(!r||r.solo)return error('房间不存在，请核对主机地址和房间号')
        if(r.game||r.players.length>=4)return error('对局已开始或房间已满')
      }else{
        if(rooms.size>=64)return error('房间已满')
        let code
        do{code=String(randomInt(100000,1000000))}while(rooms.has(code))
        r={code,players:[],solo:a.type==='solo',mode:[0,1,2,3,4].includes(a.mode)?a.mode:0,total:[1,4,8].includes(a.total)?a.total:1}
        rooms.set(code,r)
      }
      let face=Number.isInteger(a.face)&&names[a.face]?a.face:0
      if(a.guest&&r.players.some(p=>p.face===face)){
        face=names.findIndex((n,i)=>!r.players.some(p=>p.face===i||p.name===n))
      }
      ws.player=new Human(r,ws,a.guest?names[face]:cleanNick(a.name)||names[face],face)
      r.players.push(ws.player)
      send(ws,{type:'key',key:ws.player.key,code:r.code})
      if(r.solo)start(r)
      else lobby(r)
      return
    }
    const r=p.room
    if(a.type==='leave'){leave(p);send(ws,{type:'reset'})}
    else if(a.type==='start'&&!r.game&&r.players[0]===p)start(r)
    else if(a.type==='act'&&p.seq===a.seq&&Number.isInteger(a.index))p.respond(a.index)
    else if(a.type==='emote'&&r.game&&Date.now()>(p.next||0)&&Number.isInteger(a.i)&&a.i>=0&&a.i<5){
      p.next=Date.now()+2500
      tell(r,{type:'emote',l:r.game.model.player_id.indexOf(r.players.indexOf(p)),i:a.i})
    }
  })
  ws.on('close',()=>{
    const p=ws.player
    if(!p)return
    p.ws=null
    p.grace=setTimeout(()=>{if(!p.ws&&!p.room.closed)leave(p)},60000)
  })
})
setInterval(()=>{for(const ws of socket.clients){if(!ws.alive)ws.terminate();else{ws.alive=false;ws.ping()}}},15000).unref()
if(require.main===module)server.listen(port,'0.0.0.0',()=>console.log('月夜雀亭   http://localhost:'+port,...addresses()))
module.exports={server,socket,options,addresses}
