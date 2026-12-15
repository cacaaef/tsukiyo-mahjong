const {server}=require('./server')
const {execFile}=require('node:child_process')
const assert=require('node:assert/strict')

// Exercise the actual second launch without opening a browser during tests.
server.listen(0,'0.0.0.0',()=>{
  const port=String(server.address().port)
  const code=`
    require('node:child_process').spawn=()=>({unref(){}})
    require('./launch.js')
  `
  execFile(process.execPath,['-e',code],{
    cwd:__dirname,env:{...process.env,PORT:port},timeout:8000
  },(err,stdout,stderr)=>{
    server.close()
    assert.ifError(err)
    assert.equal(stderr,'')
    assert(stdout.includes('http://localhost:'+port+'/'))
    console.log('Repeated launch reuses the running game')
  })
})
