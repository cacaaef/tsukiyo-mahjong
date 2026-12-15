const mats=[
  ['锦鲤游金','金色水纹在青碧池面缓缓漾开'],
  ['绯樱春庭','风吹过庭院，粉白花瓣随风飘落'],
  ['星月长河','繁星闪烁，流星划过夜空'],
  ['萤灯荷梦','萤火穿过荷叶，水面泛起涟漪'],
  ['雪夜微光','远山落雪，湖畔的灯笼忽明忽暗']
]
const titles=['月下山茶','白发晴岚','春日桃花','夜读星河','樱铃轻响','草莓甜心','星月魔女','青竹熊猫','神社灵狐','冰晶公主','花火夜游','蔷薇人偶','盛夏海风','碧海明珠','白羽来信','霓虹甜梦']
let backdrop=backdrops[+localStorage.backdrop]?+localStorage.backdrop:0
let mat=mats[+localStorage.mat]?+localStorage.mat:0
let motion=localStorage.motion!=='0',draft
function openWardrobe(tab){
  draft={tab,face,name,mat,motion,backdrop}
  overlay.hidden=false
  overlay.innerHTML='<article class="wardrobe">'+btn('×','dismiss','x')+
    '<header><h2>装扮</h2>'+(state?'':btn('角色皮肤','person')+btn('大厅背景','scenery'))+btn('牌桌皮肤','desk')+'</header>'+
    '<div id="closet"></div><footer>'+
    (state?'<span>仅自己可见 · 对局继续进行</span>':'<label for="nick">我的昵称</label><input id="nick" aria-label="我的昵称" autocomplete="off" placeholder="输入 1 至 8 个字" value="'+escapeText(name)+'">'+btn('用角色名','useName','useName'))+
    btn('取消','dismiss','secondary')+btn('保存装扮','apply','primary')+'</footer></article>'
  if($('nick')){
    $('nick').oninput=()=>draft.name=$('nick').value
    $('nick').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)wardrobeAction('apply')}
  }
  paintWardrobe()
}
function paintWardrobe(){
  const {tab}=draft
  for(const b of overlay.querySelectorAll('header button'))b.setAttribute('aria-pressed',b.dataset.cmd===tab)
  $('closet').className=tab
  $('closet').innerHTML='<div id="look"></div><div class="choices">'+
    (tab==='person'?faces.map((f,i)=>btn(avatar(i)+'<span>'+f+'</span>','pick'+i)).join(''):
    tab==='scenery'?backdrops.map((title,i)=>btn('<i class="vista" style="--bg:'+i+'"></i><span>'+title+'</span>','bg'+i)).join(''):
    mats.map(([title],i)=>btn('<i class="matArt mat'+i+'"></i><span>'+title+'</span>','mat'+i)).join('')+
    btn('<i></i><span></span>','motion','switch'))+'</div>'
  previewSelection()
}
function previewSelection(){
  const {tab,face,mat,motion,backdrop}=draft
  const person=tab==='person'
  const current=person?'pick'+face:tab==='scenery'?'bg'+backdrop:'mat'+mat
  for(const b of $('closet').querySelectorAll('button')){
    if(b.dataset.cmd!=='motion')b.setAttribute('aria-pressed',b.dataset.cmd===current)
  }
  if(tab!=='desk'){
    $('look').innerHTML='<div class="vista" style="--bg:'+backdrop+'"></div><div class="model">'+standee(face)+'</div>'+
      (person?'<div class="caption"><small>'+titles[face]+'</small>'+faces[face]+'</div>':'')
  }else{
    $('look').innerHTML='<div class="sample matArt mat'+mat+'"></div><div class="matTitle">'+mats[mat][0]+'</div><p>'+mats[mat][1]+'</p>'
    const button=$('closet').querySelector('.switch')
    button.setAttribute('aria-pressed',motion)
    button.querySelector('span').textContent='动态效果 · '+(motion?'开':'关')
    if(motion)animateTable($('look').firstElementChild,mat,true)
  }
}
function wardrobeAction(k){
  if(k==='dismiss'){overlay.hidden=true;overlay.replaceChildren();return}
  if(k==='useName'){$('nick').value=draft.name=faces[draft.face];return}
  if(k==='apply'){
    if(!state){
      const nick=cleanNick($('nick').value)
      if(!nick||nick!==$('nick').value.trim()){
        toast('昵称限 1 至 8 个字，请勿使用引号、尖括号或 &')
        $('nick').focus()
        return
      }
      localStorage.face=face=draft.face
      localStorage.backdrop=backdrop=draft.backdrop
      localStorage.nick=name=nick
    }
    localStorage.mat=mat=draft.mat
    localStorage.motion=Number(motion=draft.motion)
    overlay.hidden=true;overlay.replaceChildren()
    if(state)applyTable()
    else landing()
    chime([659,880])
    toast('已保存 · '+(state?'':faces[face]+' / '+backdrops[backdrop]+' / ')+mats[mat][0])
    return
  }
  if(k==='person'||k==='desk'||k==='scenery'){draft.tab=k;paintWardrobe();return}
  if(k.startsWith('bg'))draft.backdrop=Number(k.slice(2))
  if(k.startsWith('pick'))draft.face=Number(k.slice(4))
  if(k.startsWith('mat'))draft.mat=Number(k.slice(3))
  if(k==='motion')draft.motion=!draft.motion
  previewSelection()
}
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!overlay.hidden&&overlay.querySelector('.wardrobe'))wardrobeAction('dismiss')
})
function applyTable(){
  const layer=$('tableLayer')
  layer.hidden=false
  layer.innerHTML='<div class="felt matArt mat'+mat+'"></div>'
  if(motion)animateTable(layer.firstElementChild,mat,false)
}

// The canvas belongs to the table, outside the board rebuilt for every draw.
function animateTable(host,skin,preview){
  const canvas=document.createElement('canvas')
  canvas.width=preview?800:1600;canvas.height=canvas.width/2
  host.append(canvas)
  const c=canvas.getContext('2d')
  if(preview)c.scale(.5,.5)
  const tau=Math.PI*2
  const points=Array.from({length:[33,46,96,55,110][skin]},(_,i)=>({
    x:(i%2?1100:0)+Math.random()*500,y:Math.random()*800,
    r:.6+Math.random()*1.3,phase:Math.random()*tau,speed:.55+Math.random()*.8
  }))
  function glow(x,y,r,color,alpha){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color);g.addColorStop(1,'transparent')
    c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  }
  function dot(x,y,r,color,alpha){
    c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
  }
  function waves(p,t){
    const n=(t*.21*p.speed+p.phase)%1
    c.globalAlpha=Math.sin(n*Math.PI)*.46
    c.strokeStyle=skin===0?'#ffd388':'#94ffd0'
    c.lineWidth=1.5
    for(const s of [1,.72]){
      c.beginPath();c.ellipse(p.x,p.y,95*n*s,24*n*s,0,0,tau);c.stroke()
    }
  }
  function comet(t,i){
    const u=(t*.17+i*.5)%1
    if(u>.24)return
    const x=(i?1670:570)-u*2400,y=(i?55:250)+u*1390
    const g=c.createLinearGradient(x,y,x+147,y-85)
    g.addColorStop(0,'#ffeebe');g.addColorStop(1,'transparent')
    c.globalAlpha=Math.sin(u/.24*Math.PI)
    c.strokeStyle=g;c.lineWidth=2.6;c.beginPath();c.moveTo(x,y);c.lineTo(x+147,y-85);c.stroke()
    glow(x,y,12,'#c3e7ff',c.globalAlpha)
  }
  let last=-100
  function frame(now){
    if(!canvas.isConnected||preview&&overlay.hidden)return
    requestAnimationFrame(frame)
    if(now-last<32||!preview&&!overlay.hidden)return
    last=now
    const t=now/1000
    c.clearRect(0,0,1600,800)
    if(skin===4)glow(156,495,103,'#ffa546',.29+.10*Math.sin(t*3)+.04*Math.cos(t*7))
    if(skin===2){comet(t,0);comet(t,1)}
    points.forEach((p,i)=>{
      const a=t*p.speed+p.phase,blink=.5+.5*Math.sin(a*1.6)
      if((skin===0||skin===3)&&i<8){waves(p,t);return}
      if(skin===1){
        const y=(p.y+t*55*p.speed)%860-30,x=p.x+64*Math.sin(.83*a)+.12*y-40
        c.save();c.translate(x,y);c.rotate(a);c.scale(p.r,p.r*(.68+.32*Math.sin(a*2)))
        c.globalAlpha=.75;c.fillStyle=i%2?'#ffb0bd':'#ffe6ee'
        c.beginPath();c.moveTo(-9,0);c.bezierCurveTo(-3,-9,6,-6,9,-2);c.lineTo(6,0);c.lineTo(9,2);c.bezierCurveTo(4,7,-4,6,-9,0);c.fill()
        c.restore()
      }else if(skin===4){
        dot(p.x+30*Math.sin(a),(p.y+48*t*p.speed)%810-5,p.r*1.8,'#e2f6ff',.38+blink*.5)
      }else if(skin===2){
        dot(p.x,p.y,p.r,'#fff4d9',.15+.85*blink)
        if(blink>.72&&p.r>1.35){
          c.globalAlpha=(blink-.72)*3;c.fillStyle='#fff2ce'
          c.fillRect(p.x-6,p.y-.6,12,1.2);c.fillRect(p.x-.6,p.y-7,1.2,14)
          glow(p.x,p.y,16,'#a29aff',.44)
        }
      }else{
        const x=p.x+40*Math.sin(a*.68),y=p.y+23*Math.cos(a*.94)
        glow(x,y,p.r*11,skin===3?'#b9ff56':'#ffbb4a',blink*.57)
        dot(x,y,p.r*1.6,'#fff8ab',.13+.83*blink)
      }
    })
  }
  requestAnimationFrame(frame)
}
