const faces=[
  '月见澪','白川凛','花咲杏','雨宫律',
  '铃音','莓兔','星野露','竹团团',
  '枫小狐','雪璃','夜岚','樱桃绮',
  '向日葵','海沫','晴羽','绵绵糖'
]
const sheets=['faces','sweets','festival','dreams']
const backdrops=['枫月湖亭','樱庭初晓','海风晚霞']
function cleanNick(value){
  return Array.from(String(value||'').replace(/[<>&'"\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,8).join('')
}
if(typeof module!=='undefined')module.exports={faces,sheets,cleanNick}
