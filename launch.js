const {server,socket,addresses}=require('./server')
const {spawn}=require('node:child_process')
const port=Number(process.env.PORT)||17888
const url='http://localhost:'+port+'/'
function open(){
  console.log('月夜雀亭  '+url)
  const base=addresses()[0]
  if(base){
    console.log('同一 Wi-Fi 手机入口  '+base+'/')
    if(require.main===module){
      const file=require('node:path').join(__dirname,'手机扫码进大厅.png')
      require('qrcode').toFile(file,base+'/',{margin:4,scale:10})
        .catch(()=>console.log('大厅二维码更新失败，请使用上面的手机入口。'))
    }
  }
  if(process.platform==='win32')spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'}).unref()
}
// ws forwards the HTTP server's listen errors to the WebSocketServer.
socket.on('error',async err=>{
  if(err.code==='EADDRINUSE'){
    const html=await fetch(url,{signal:AbortSignal.timeout(3000),redirect:'error'})
      .then(response=>response.ok?response.text():'').catch(()=>'')
    if(html.includes('<title>月夜雀亭')){
      console.log('游戏已在运行，正在打开大厅。')
      return open()
    }
  }
  console.error('无法启动，端口可能被占用',err.message)
  process.exitCode=1
})
server.listen(port,'0.0.0.0',()=>{
  console.log('游戏运行期间请保留此窗口，关闭窗口将结束所有牌局。')
  open()
})
