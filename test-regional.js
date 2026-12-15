'use strict'
const assert=require('node:assert/strict')
const {kinds,wins,explosive,waits,hangzhou,shanxi}=require('./local-rules')
const {LocalGame,player,ownChoices,responses}=require('./local-game')
function hand(s){
  return s.match(/[mpsz]\d+/g).flatMap(segment=>Array.from(segment.slice(1),n=>segment[0]+n))
}
for(const s of ['m89p123s456z777115','m123456p234s68z115','m123456p234s789z15','m123p111s444z66577','m123p123s345z15577']){
  assert(wins(hand(s),true),s)
  assert(!wins(hand(s),false),s)
}
assert(!wins(hand('m123456p234s79z12'+'5'),true))
assert(wins(hand('m1122p3344s5566z15'),true))
assert(!wins(hand('m1122p3344s5566z11'),false))
assert(explosive(hand('m1122p3344s5566z5'),true))
assert(explosive(hand('m123456p234s789z5')))
assert.equal(waits(hand('m123456p234s789z5'),true).length,34)
assert(!wins(hand('m123p123s123z12344'),false))
function setup(mode){
  const g=new LocalGame({mode,players:[],solo:true},()=>{},()=>{})
  g.hands=Array.from({length:4},()=>player([],0))
  g.turn=0;g.wall=kinds.slice();g.kongs=0;g.floating=null
  return g
}
{
  const g=setup(3),h=g.hands[0]=player(hand('z7m123456p234s789z1'),4)
  h.draw='z1'
  const moves=ownChoices(g,0)
  assert(moves.every(x=>x.reply.slot>=4||x.label==='报听'))
  const ting=moves.find(x=>x.reply.declare&&x.reply.dapai==='z7')
  assert.deepEqual(ting.wait,['z1'])
  g.ask=(t,opts)=>assert(!opts.flat().length)
  g.discard(ting.reply)
  assert.deepEqual(h.river,['?'])
  assert(h.ready)
  g.turn=1
  assert(responses(g,0,'z1').some(c=>c.reply.hule))
  h.cards.push('z1');h.draw='z1'
  assert.deepEqual(ownChoices(g,0).map(c=>c.label),['自摸','打'])
  assert.equal(ownChoices(g,0)[1].reply.slot,13)
  h.blocked=true
  assert(!ownChoices(g,0).some(c=>c.reply.hule))
  g.hands[2]=player(hand('m456p345s123z1123'),4)
  assert(!responses(g,2,'m3').some(c=>c.label==='吃'))
  const score=shanxi(g.hands,0,hand('m123456p234777z11'),null)
  assert.deepEqual(score.pay,[0,6,6,6])
  assert(shanxi(g.hands,1,hand('m123456789p234z11'),2).lines.includes('青龙 +20'))
}
{
  const g=setup(4),p=g.hands[1]=player(hand('m123456p234s789z55'),0)
  assert(!responses(g,1,'z5').length)
  assert(responses(g,1,'m3').some(c=>c.label==='吃'))
  g.turn=1
  g.ask=()=>{}
  g.discard({slot:13})
  assert.equal(g.floating,1)
  assert.equal(p.float,1)
  g.hands[2]=player(hand('m1122334455667z1'),0)
  g.hands[2].draw='z1'
  assert.deepEqual(ownChoices(g,2).map(x=>x.reply.slot),[13])
  const cards=[...p.cards,'z7']
  assert.deepEqual(hangzhou(g.hands,1,cards,0).pay,[8,0,4,4])
  p.float=0
  assert.deepEqual(hangzhou(g.hands,1,cards,0).pay,[4,0,2,2])
  p.sources[2]=3
  assert.deepEqual(hangzhou(g.hands,1,cards,0).pay,[0,0,8,0])
  p.sources[2]=0;g.hands[2].sources[1]=3
  assert.deepEqual(hangzhou(g.hands,1,cards,0).pay,[0,0,16,0])
}
// Simulate both regional games. Verify every tile, meld and score at each transition.
for(const mode of [3,4]){
  const g=new LocalGame({mode,total:32,players:Array.from({length:4},()=>({bot:true}))},()=>{},()=>{})
  let next=()=>g.start(),steps=0
  g.later=fn=>next=fn
  while(next){
    const fn=next;next=null;fn()
    assert(++steps<20000)
    let hidden=0
    const all=g.wall.slice()
    for(const h of g.hands){
      assert(h.cards.length>=h.lock)
      all.push(...h.cards,...h.river.filter(p=>p!=='?'))
      hidden+=h.river.filter(p=>p==='?').length
      for(const m of h.meld)all.push(...hand(m.replace(/[+-]/g,'')))
    }
    assert.equal(all.length+hidden,136)
    const tally={}
    for(const p of all){tally[p]=(tally[p]||0)+1;assert(tally[p]<=4)}
  }
  assert.equal(g.handNo,32)
  assert.equal(g.scores.reduce((a,b)=>a+b),0)
  console.log('regional mode',mode,'32 hands OK')
}
