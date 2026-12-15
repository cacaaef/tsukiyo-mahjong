const {server,options}=require('./server')
const WebSocket=require('ws'),assert=require('node:assert/strict')
const {Game,Shoupai,rule}=require('@kobalab/majiang-core')
{
  const g=new Game([],null,rule())
  Object.assign(g.model,{lunban:0,shan:{paishu:22}})
  g._n_gang=[0,0,0,0]
  g._status='zimo'
  g.model.shoupai[0]=Shoupai.fromString('m123456p234s789z11')
  const actions=options(g,0,'zimo',{})
  assert(actions.some(c=>c.label==='自摸'))
  assert(actions.some(c=>c.label==='立直'&&c.wait.includes('z1')))
  g.model.shoupai[0]=Shoupai.fromString('m111123p234s789z11')
  assert(options(g,0,'zimo',{}).some(c=>c.reply.gang==='m1111'))
  g._status='dapai'
  g._dapai='z7'
  g._neng_rong=[true,true,true,true]
  g.model.shoupai[1]=Shoupai.fromString('m123456p234s789z7*')
  assert(options(g,1,'dapai',{}).some(c=>c.label==='荣和'))
  g._neng_rong[1]=false
  assert(!options(g,1,'dapai',{}).some(c=>c.label==='荣和'))
  console.log('Riichi, tsumo, kan, ron and furiten OK')
}
const {LocalGame}=require('./local-game')
LocalGame.prototype.later=function(fn){setImmediate(()=>{if(!this.stopped)fn()})}
const original=Game.prototype.call_players
Game.prototype.call_players=function(...args){this.dwell=0;this.delay=fn=>setImmediate(fn);return original.apply(this,args)}
server.listen(0,'127.0.0.1',async()=>{
  const url='ws://127.0.0.1:'+server.address().port
  const timeout=setTimeout(()=>{throw Error('timed out')},180000)
  for(const [count,mode] of [[1,3],[2,4],[4,3],[4,4],[1,0],[2,0],[4,1]]){
    await new Promise(resolve=>{
      let joined=0,done=0,code,scores,started=false,shared=new Map(),actions=new Set()
      const connect=(id,seat)=>{
        const ws=new WebSocket(url)
        const send=data=>ws.send(JSON.stringify(data))
        ws.on('open',()=>send(seat?{...seat,type:'resume'}:{type:id?'join':count===1?'solo':'host',code,mode,total:4,name:'客人'+id,face:15-id}))
        ws.on('message',msg=>{
          const a=JSON.parse(msg)
          if(['room','play','end'].includes(a.type)){
            for(const p of a.players){
              const guest=/^客人(\d)$/.exec(p.name)
              if(guest)assert.equal(p.face,15-Number(guest[1]))
            }
            assert(a.players.some(p=>p.name==='客人'+id))
          }
          if(a.type==='key'){ws.seat=a;code=a.code}
          if(a.type==='room'&&!id&&!started){
            if(a.players.length===count){started=true;send({type:'start'})}
            else connect(++joined)
          }
          if(a.type==='play'){
            assert.equal(a.mode,mode)
            if(mode===3)assert(!a.choices.some(c=>c.label==='吃'))
            if(mode===4)assert(!a.choices.some(c=>c.label==='荣和'))
            if(mode>=3)assert.equal(a.total,4)
            if(id===0&&!seat&&a.t==='qipai'){
              seat=ws.seat
              ws.removeAllListeners('message');ws.close();connect(id,seat);return
            }
            const view=JSON.stringify([a.players,a.left,a.round,a.turn,a.dora])
            if(shared.has(a.seq))assert.equal(shared.get(a.seq),view)
            shared.set(a.seq,view)
            assert(!a.players.some(p=>p.hand))
            if(a.result)assert(a.result.fenpei.length===4)
            if(!a.choices.length)return
            let best=Infinity,index=0
            a.choices.forEach((c,i)=>{
              const rank=['自摸','荣和','立直','报听','暗杠','补杠','杠','碰','吃','打','过','继续'].indexOf(c.label)
              if(rank>=0&&rank<best){index=i;best=rank}
            })
            actions.add(a.choices[index].label)
            send({type:'act',seq:a.seq,index:9999})
            send({type:'act',seq:a.seq,index})
          }
          if(a.type==='end'){
            scores??=a.scores;assert.deepEqual(scores,a.scores)
            assert.equal(scores.reduce((x,y)=>x+y),mode>=3?0:100000)
            send({type:'leave'});ws.close()
            if(++done===count){console.log('mode',mode,count,'clients',shared.size,'events',scores,[...actions]);resolve()}
          }
          assert.notEqual(a.type,'error')
        })
      }
      connect(0)
    })
  }
  clearTimeout(timeout);server.close()
})
