'use strict'
const kinds=Array.from({length:34},(_,i)=>'mpsz'[Math.floor(i/9)]+(i%9+1))
const index=new Map(kinds.map((p,i)=>[p,i]))
const white='z5'
function counts(cards,wild){
  const c=Array(34).fill(0)
  let jokers=0
  for(const p of cards)if(wild&&p===white)jokers++;else c[index.get(p)]++
  return {c,jokers}
}
// Try the lowest remaining natural tile as a pair, triplet, or ANY member
// of a run. A joker can supply a missing low tile, e.g. white + 8 + 9.
function groups(c,j,pair){
  if(j<0)return false
  let i=0
  while(i<34&&!c[i])i++
  if(i===34)return pair?j>=2&&(j-2)%3===0:j%3===0
  function take(ids,needPair){
    const used=[]
    for(const k of ids)if(c[k]){c[k]--;used.push(k)}
    const ok=groups(c,j-(ids.length-used.length),needPair)
    for(const k of used)c[k]++
    return ok
  }
  if(pair&&c[i]+j>=2&&take([i,i],false))return true
  if(c[i]+j>=3&&take([i,i,i],pair))return true
  if(i<27){
    for(let offset=0;offset<=Math.min(i%9,j,2);offset++){
      const start=i-offset
      if(start%9<=6&&take([start,start+1,start+2],pair))return true
    }
  }
  return false
}
function pairs(c,j){return c.reduce((n,v)=>n+v%2,0)<=j}
function wins(cards,hz){
  if(cards.length%3!==2||cards.length>14)return false
  const {c,jokers}=counts(cards,hz)
  return (hz&&cards.length===14&&pairs(c,jokers))||groups(c,jokers,true)
}
function waits(cards,hz,meld=[]){
  const known=cards.concat(meld.flatMap(m=>Array.from(m.match(/\d/g),n=>m[0]+n)))
  return kinds.filter(p=>known.filter(x=>x===p).length<4&&wins([...cards,p],hz))
}
function explosive(cards,seven=false){
  const {c,jokers}=counts(cards,true)
  return jokers>0&&(seven?cards.length===13&&pairs(c,jokers-1):groups(c,jokers-1,false))
}
function canRemove(cards,run){
  const rest=cards.slice()
  for(const p of run){
    const i=rest.indexOf(p)
    if(i<0)return false
    rest.splice(i,1)
  }
  return wins(rest,false)
}
function shanxi(players,l,cards,from){
  const {meld}=players[l],lines=['底分 1']
  const p=cards.at(-1),s=p[0],n=+p[1]
  const suits=new Set(cards.concat(meld).map(x=>x[0]).filter(x=>x!=='z'))
  let base=1
  if(suits.size===2){base++;lines.push('缺门 +1')}
  if(l===0){base++;lines.push('庄家 +1')}
  if(s!=='z'){
    if(n>=2&&n<=8&&canRemove(cards,[s+(n-1),p,s+(n+1)])){base++;lines.push('嵌张 +1')}
    else if((n===3||n===7)&&canRemove(cards,[p,s+(n===3?1:8),s+(n===3?2:9)])){base++;lines.push('边张 +1')}
  }
  if(['m','p','s'].some(k=>canRemove(cards,Array.from('123456789',v=>k+v)))){
    base+=20;lines.push('青龙 +20')
  }
  if(from==null){base*=2;lines.push('自摸 ×2')}
  for(const m of meld)if(m.match(/\d/g).length===4){
    const hidden=m.length===5
    base+=hidden?2:1;lines.push(hidden?'暗杠 +2':'明杠 +1')
  }
  const pay=players.map((_,i)=>i===l?0:base)
  if(from!=null&&!players[from].ready){pay[from]++;lines.push('未听放铳 +1')}
  return {lines,pay,summary:'每家 '+base+' 分'}
}
function hangzhou(players,l,cards,streak){
  const h=players[l],before=cards.slice(0,-1),{c,jokers}=counts(cards,true)
  const seven=cards.length===14&&pairs(c,jokers)
  const boom=explosive(before)||explosive(before,true)
  let multi=seven?2:1
  const lines=[seven?'七对 ×2':'平胡 ×1']
  if(seven)for(const n of c)if(n===4){multi*=2;lines.push('豪华 ×2')}
  if(boom){multi*=2;lines.push('爆头 ×2')}
  if(boom&&h.float){const boost=2**h.float;multi*=boost;lines.push('财飘 ×'+boost)}
  if(h.afterKong){multi*=2;lines.push('杠开 ×2')}
  const dealer=2**Math.min(3,1+streak)
  lines.push('涉庄 ×'+dealer)
  const pay=players.map((_,i)=>i===l?0:multi*(i===0||l===0?dealer:1))
  const direct=h.sources.findIndex(x=>x>=3)
  const reverse=players.map((p,i)=>p.sources[l]>=3?i:-1).filter(i=>i>=0)
  if(direct>=0||reverse.length){
    const total=pay.reduce((a,b)=>a+b)
    pay.fill(0)
    if(direct>=0){pay[direct]=total;lines.push('东南西北'[direct]+'家承包')}
    for(const i of reverse){pay[i]+=total*2;lines.push('东南西北'[i]+'家倒包 ×2')}
  }
  return {lines,pay,summary:'牌型 ×'+multi}
}
module.exports={kinds,white,wins,waits,explosive,shanxi,hangzhou}
