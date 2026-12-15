const tileName=p=>p[0]==='z'?' 东南西北白发中'[p[1]]:(p[1]==='0'?'赤5':p[1])+({m:'万',p:'筒',s:'索'}[p[0]])
function unpack(code){
  let list=[],s
  for(const c of code){if(/[mpsz]/.test(c))s=c;else if(/\d/.test(c))list.push(s+c)}
  return list
}
const ink='#182639',red='#c52225',jade='#047259',cache={}
function art(p){
  const n=+p[1]||5,r=p[1]==='0',s=p[0]
  const kanji=(c,y,size,fill)=>'<text x="36" y="'+y+'" font-size="'+size+'" text-anchor="middle" fill="'+fill+'" font-weight="bold" font-family="KaiTi,STKaiti,serif">'+c+'</text>'
  if(s==='z')return n===5?'<rect x="11" y="14" width="50" height="66" rx="3" fill="none" stroke="#204a88" stroke-width="5"/>':kanji(' 東南西北白發中'[n],68,62,n===6?jade:n===7?red:ink)
  if(s==='m')return kanji(' 一二三四五六七八九'[n],40,47,r?red:ink)+kanji('萬',86,49,red)
  if(s==='s'&&n===1)return '<path fill="#027157" d="M20 80Q27 48 13 26Q29 34 35 44Q31 8 50 13L54 18L64 20L52 23Q65 55 36 65L27 86L28 64Z"/><path fill="#123962" d="M6 15Q12 43 44 56L32 38Z"/><circle cx="47" cy="18" r="3" fill="white"/><path d="M18 24L34 38M42 63l7 13h8M33 68l5 12h7" stroke="#b52e26" stroke-width="4" fill="none"/>'
  const dot=(x,y,d,c)=>'<g transform="translate('+x+' '+y+') scale('+d/12+')"><circle r="12" fill="'+c+'"/><circle r="8" fill="none" stroke="#fff5dc" stroke-width="2"/><circle r="3" fill="#fff5dc"/></g>'
  if(n===1)return dot(36,47,31,ink)+Array.from({length:8},(_,i)=>dot(36+15*Math.cos(i*Math.PI/4),47+15*Math.sin(i*Math.PI/4),5,jade)).join('')+dot(36,47,9,red)
  const bamboo=(x,y,c)=>'<g transform="translate('+x+' '+y+')" fill="'+c+'"><rect x="-4" y="-12" width="8" height="24" rx="3"/>'+[-10,-1,8].map(y=>'<rect x="-6" y="'+y+'" width="12" height="4" rx="2"/>').join('')+'<path stroke="white" stroke-width="1" d="M-1 -6V-2M-1 3V7"/></g>'
  let layout=[,,[2,8],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9],[1,5,9,10,11,12,13],[1,3,4,6,7,9,2,8],[1,2,3,4,5,6,7,8,9]][n]
  if(n===7||n===8)layout=Array.from({length:n},(_,i)=>i+1)
  return layout.map((k,i)=>{
    let x=36+((k-1)%3-1)*20,y=47+(Math.floor((k-1)/3)-1)*27
    if(n===7){x=i<3?16+i*20:21+(i%2)*30;y=i<3?15+i*10:i<5?56:80}
    if(n===8){x=23+26*(i%2);y=14+22*Math.floor(i/2)}
    if(n===2)y=i?66:28
    const c=r?red:s==='s'?(([3,5].includes(n)&&k===5||n===7&&i<3||n===9&&i<3)?red:jade):
      n===5&&k===5||n===7&&i<3||n===9&&i<3||n===3&&i===1||n===6&&i<2?red:n===8||n===6||i%2?ink:jade
    return s==='p'?dot(x,y,n===2?16:n>=7?9.8:n===3?12:11,c):'<g transform="translate('+x+' '+y+') scale(1 '+(n===7||n===8?.78:1)+')">'+bamboo(0,0,c)+'</g>'
  }).join('')
}
function tile(code,cls=''){
  if(!code)return '<i class="tile back '+cls+'"></i>'
  const p=code.slice(0,2)
  cache[p]??='<svg viewBox="0 0 72 94">'+art(p)+'</svg>'
  return '<i class="tile '+cls+'" data-p="'+p+'" title="'+tileName(p)+'">'+cache[p]+'</i>'
}
function tiles(code){return unpack(code).map(p=>tile(p)).join('')}
function meld(m){
  const list=unpack(m),hidden=/^[mpsz]\d{4}$/.test(m)
  return '<span class="meld">'+list.map((p,i)=>tile(hidden&&(i===0||i===3)?null:p)).join('')+'</span>'
}
