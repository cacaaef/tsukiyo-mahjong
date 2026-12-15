'use strict'
const {randomInt}=require('node:crypto')
const {kinds,white,wins,waits,explosive,shanxi,hangzhou}=require('./local-rules')
const order=(a,b)=>kinds.indexOf(a)-kinds.indexOf(b)
function sorted(h){
  h.cards=h.cards.slice(0,h.lock).sort(order).concat(h.cards.slice(h.lock).sort(order))
}
function without(a,i){return a.slice(0,i).concat(a.slice(i+1))}
function amount(cards,p){return cards.filter(v=>v===p).length}
function shuffle(a){
  for(let i=a.length-1;i>0;i--){
    const j=randomInt(i+1)
    ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a
}
function player(cards,lock){
  const h={cards,lock,river:[],meld:[],sources:[0,0,0,0],ready:false,blocked:false,
    float:0,afterKong:false,draw:null,passed:new Set(),ting:[]}
  sorted(h)
  return h
}
// Natural copies outside the four standing tiles are consumed first.
function consume(h,p,n){
  for(let k=0;k<n;k++){
    const i=h.cards.lastIndexOf(p)
    if(i<0)throw Error('missing '+p)
    if(i<h.lock)h.lock--
    h.cards.splice(i,1)
  }
}
function removable(h,p,n){
  const outside=amount(h.cards.slice(h.lock),p)
  return amount(h.cards,p)>=n&&(!h.lock||Math.max(n-outside,0)<h.lock)
}
function makeChoice(label,reply,extra){return {label,reply,...extra}}
function meldCode(p,n){return p[0]+p[1].repeat(n)}
function ownChoices(g,l){
  const h=g.hands[l],out=[],c=h.cards,hz=g.hz
  const forced=hz&&g.floating!=null&&g.floating!==l
  if(h.draw&&(hz||h.ready)&&!h.blocked&&wins(c,hz))out.push(makeChoice('自摸',{hule:true}))
  if(h.draw&&!h.ready&&!forced&&g.left>0){
    for(const p of new Set(c)){
      if(hz&&p===white)continue
      if(removable(h,p,4))out.push(makeChoice('暗杠',{gang:meldCode(p,4),p}))
      if(h.meld.includes(meldCode(p,3)+'+'))out.push(makeChoice('补杠',{gang:meldCode(p,3)+'+'+p[1],p}))
    }
  }
  const cache=new Map()
  for(let slot=0;slot<c.length;slot++){
    if((forced||h.ready)&&slot!==c.length-1)continue
    const p=c[slot],standing=slot<h.lock
    if(!cache.has(p)){
      const rest=without(c,slot)
      cache.set(p,h.ready?h.ting:waits(rest,hz,h.meld))
    }
    const wait=cache.get(p)
    if(standing&&!wait.length)continue
    const dapai=p+(h.draw&&slot===c.length-1?'_':'')
    out.push(makeChoice(standing?'报听':'打',{dapai,slot,declare:standing},{wait:standing||hz||h.ready?wait:[]}))
  }
  return out
}
function responses(g,l,p){
  const h=g.hands[l],out=[]
  if(!p||g.floating!=null||g.hz&&p===white)return out
  if(!g.hz&&h.ready&&!h.blocked&&wins([...h.cards,p],false))out.push(makeChoice('荣和',{hule:true}))
  if(!h.ready&&g.left>0){
    const add=(label,fulou,used)=>out.push(makeChoice(label,{fulou,used}))
    if(removable(h,p,3))add('杠',meldCode(p,4)+'+',[p,p,p])
    if(removable(h,p,2)&&!h.passed.has(p)){
      // After a pong there must still be a legal ordinary discard, or a ready declaration.
      const probe={...h,cards:h.cards.slice(),meld:[...h.meld,wetPong(p)]}
      consume(probe,p,2)
      if(probe.cards.length>probe.lock||ownChoices({...g,hands:[probe]},0).length)add('碰',wetPong(p),[p,p])
    }
    if(g.hz&&l===(g.turn+1)%4&&p[0]!=='z'){
      for(let start=Math.max(1,+p[1]-2);start<=Math.min(7,+p[1]);start++){
        const seq=[start,start+1,start+2].map(n=>p[0]+n)
        const used=seq.filter(q=>q!==p)
        if(used.every(q=>h.cards.includes(q)))add('吃',p[0]+seq.map(q=>q[1]).join('')+'-',used)
      }
    }
  }
  if(out.length)out.push(makeChoice('过',{}))
  return out
}
function wetPong(p){return meldCode(p,3)+'+'}
function botChoice(h,opts,hz){
  const win=opts.find(x=>x.reply.hule)
  if(win)return win.reply
  const ready=opts.filter(x=>x.reply.declare).sort((a,b)=>b.wait.length-a.wait.length)
  if(ready.length)return ready[0].reply
  const kong=opts.find(x=>x.reply.gang||x.label==='杠')
  if(kong)return kong.reply
  const calls=opts.filter(x=>x.reply.fulou)
  if(calls.length){
    if(h.ting.length)return {}
    return (calls.find(x=>x.label==='碰')||calls.find(x=>x.reply.used.every(p=>amount(h.cards,p)===1))||opts.at(-1)).reply
  }
  const cost=x=>{
    const p=x.reply.dapai?.slice(0,2)
    if(!p)return 0
    let keep=hz&&p===white?90:0
    for(const q of h.cards){
      if(q===p)keep+=7
      else if(q[0]===p[0]&&p[0]!=='z'){
        const d=Math.abs(q[1]-p[1])
        keep+=d===1?4:d===2?2:0
      }
    }
    return keep-(p[0]==='z'?1:0)-x.wait.length*120
  }
  return opts.reduce((a,b)=>cost(a)<cost(b)?a:b).reply
}

class LocalGame{
  constructor(room,send,tell,speed=1){
    this.room=room;this.send=send;this.tell=tell;this.speed=speed
    this.hz=room.mode===4
    this.model={player_id:[0,1,2,3]}
    this.scores=[0,0,0,0];this.handNo=0;this.streak=0
    this.dealer=room.solo?0:randomInt(4)
  }
  stop(){clearTimeout(this.timer);this.stopped=true}
  later(fn,ms){
    if(!this.stopped)this.timer=setTimeout(()=>{if(!this.stopped)fn()},ms*this.speed)
  }
  get left(){return Math.max(0,this.wall.length-(this.hz?0:14+2*Math.max(0,this.kongs-1)))}
  start(){
    this.handNo++
    this.wall=shuffle([...kinds,...kinds,...kinds,...kinds])
    this.turn=-1;this.kongs=0;this.floating=null
    this.model.player_id=[0,1,2,3].map(l=>(l+this.dealer)%4)
    this.hands=this.model.player_id.map(()=>player(this.wall.splice(0,13),this.hz?0:4))
    this.ask('qipai',[],()=>this.draw(0),720)
  }
  view(l,t,choices,result){
    const h=this.hands[l]
    const players=this.hands.map((other,i)=>{
      const id=this.model.player_id[i],{face,name,bot}=this.room.players[id]
      return {name,face,bot,score:this.scores[id],count:other.cards.length,
        river:other.river.slice(),meld:other.meld.slice(),riichi:other.ready,float:other.float,sources:other.sources.slice()}
    })
    return {type:'play',mode:this.room.mode,t,l,choices,players,turn:this.turn,hand:h.cards.join(''),draw:h.draw,
      ting:h.ting,lock:h.lock,blocked:h.blocked,floating:this.floating,handNo:this.handNo,total:this.room.total,
      left:this.left,dora:[],round:[0,0,this.streak,0],result}
  }
  // Wait for every affected seat before resolving priority, regardless of network order.
  ask(t,options,done,ms=310,result=null){
    if(this.stopped)return
    const replies=[{},{},{},{}]
    let pending=1
    const complete=()=>{if(--pending===0)this.later(()=>done(replies),ms)}
    this.model.player_id.forEach((id,l)=>{
      const p=this.room.players[id],choices=options[l]||[],h=this.hands[l]
      if(p.bot||p.gone){
        if(choices.length)replies[l]=botChoice(h,choices,this.hz)
        return
      }
      const a=this.view(l,t,choices,result)
      a.seq=++p.seq
      const automatic=h.ready&&choices.length===1&&choices[0].label==='打'
      a.seconds=this.room.solo||automatic?0:choices.some(x=>x.reply.dapai)?45:20
      p.last=a;this.send(p.ws,a)
      if(!choices.length)return
      pending++
      p.pending=r=>{replies[l]=r;complete()}
      if(automatic||a.seconds)p.timer=setTimeout(()=>p.respond(),automatic?190:a.seconds*1000)
    })
    complete()
  }
  draw(l,kong=false){
    if(!this.left)return this.finish()
    this.turn=l
    if(this.floating===l)this.floating=null
    const h=this.hands[l]
    h.passed.clear();h.ting=[]
    h.draw=kong?this.wall.pop():this.wall.shift()
    h.cards.push(h.draw);h.afterKong=kong
    if(kong)this.kongs++
    this.play(kong?'gangzimo':'zimo')
  }
  fx(label){this.tell(this.room,{type:'fx',label,l:this.turn})}
  play(t){
    const l=this.turn,h=this.hands[l],opts=[]
    opts[l]=ownChoices(this,l)
    this.ask(t,opts,replies=>{
      const r=replies[l]
      if(r.hule)return this.finish(l,null)
      if(r.gang){
        if(r.gang.includes('+')){
          consume(h,r.p,1)
          h.meld[h.meld.indexOf(wetPong(r.p))]=r.gang
        }else{consume(h,r.p,4);h.meld.push(r.gang)}
        sorted(h);this.fx('gang')
        return this.later(()=>this.draw(l,true),610)
      }
      this.discard(r)
    },this.room.players[this.model.player_id[l]].bot?460:55)
  }
  discard(r){
    const l=this.turn,h=this.hands[l]
    const [p]=h.cards.splice(r.slot,1)
    h.draw=null;h.afterKong=false
    if(r.declare){
      h.lock=0;h.ready=true;this.fx('ting')
    }
    sorted(h)
    h.river.push(r.declare?'?':p)
    h.ting=h.ready||this.hz?waits(h.cards,this.hz,h.meld):[]
    if(this.hz&&p===white&&this.floating==null&&(explosive(h.cards)||explosive(h.cards,true))){
      h.float++;this.floating=l;this.fx('piao')
    }else h.float=0
    const queue=[1,2,3].map(n=>(l+n)%4),opts=[]
    for(const i of queue)opts[i]=responses(this,i,r.declare?null:p)
    this.ask('dapai',opts,replies=>{
      const winner=queue.find(i=>replies[i].hule)
      if(winner!==undefined)return this.finish(winner,l,p)
      for(const i of queue){
        if(opts[i].some(x=>x.reply.hule))this.hands[i].blocked=true
        if(!this.hz&&opts[i].some(x=>x.label==='碰')&&!replies[i].fulou)this.hands[i].passed.add(p)
      }
      const caller=queue.find(i=>replies[i].fulou?.endsWith('+'))??queue.find(i=>replies[i].fulou)
      if(caller===undefined)return this.draw((l+1)%4)
      const who=this.hands[caller],{fulou,used}=replies[caller]
      h.river.pop();who.sources[l]++;who.ting=[]
      for(const q of used)consume(who,q,1)
      who.meld.push(fulou);sorted(who)
      this.turn=caller
      const kong=used.length===3
      this.fx(kong?'gang':fulou.endsWith('+')?'peng':'chi')
      this.later(()=>kong?this.draw(caller,true):this.play('fulou'),550)
    },r.declare?850:370)
  }
  finish(l,from,discard){
    const draw=l===undefined
    let result={name:'荒庄 · 本局无分',fenpei:[0,0,0,0]}
    if(!draw){
      const h=this.hands[l],cards=discard?[...h.cards,discard]:h.cards
      const score=this.hz?hangzhou(this.hands,l,cards,this.streak):shanxi(this.hands,l,cards,from)
      const fenpei=score.pay.map(v=>-v)
      fenpei[l]=score.pay.reduce((a,b)=>a+b,0)
      result={l,baojia:from,shoupai:[cards.join(''),...h.meld].join(','),fenpei,defen:fenpei[l],
        summary:score.summary,hupai:score.lines.map(name=>({name,fanshu:''}))}
      this.tell(this.room,{type:'fx',label:discard?'rong':'zimo',l})
    }
    const opts=this.hands.map(()=>[makeChoice('继续',{})])
    this.later(()=>this.ask(draw?'pingju':'hule',opts,()=>{
      result.fenpei.forEach((v,i)=>this.scores[this.model.player_id[i]]+=v)
      if(this.handNo>=this.room.total)return this.end()
      if(l===0||draw&&(this.hz||!this.kongs))this.streak++
      else{this.dealer=(this.dealer+1)%4;this.streak=0}
      this.start()
    },120,result),draw?100:640)
  }
  end(){
    const ids=[0,1,2,3].sort((a,b)=>this.scores[b]-this.scores[a])
    const rank=this.scores.map((_,id)=>ids.indexOf(id)+1)
    const players=this.room.players.map(({name,face})=>({name,face}))
    this.room.players.forEach((p,id)=>{
      if(p.bot)return
      p.last={type:'end',mode:this.room.mode,id,players,scores:this.scores,rank}
      this.send(p.ws,p.last)
    })
  }
}
module.exports={LocalGame,player,ownChoices,responses,botChoice}
