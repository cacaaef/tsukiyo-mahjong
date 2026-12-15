'use strict'
// 把本机牌局变成一个公网链接：先保证服务在跑，再开一条隧道，
// 拿到 https:// 开头的地址后写进「公网链接.txt」并生成二维码。
// 隧道顺序：Cloudflare 快速隧道 → localhost.run（SSH），两条都不需要账号。
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const QR = require('qrcode')

const root = __dirname
const port = Number(process.env.PORT) || 17888
const linkFile = path.join(root, '公网链接.txt')
const qrFile = path.join(root, '公网扫码.png')
const tunnelExe = path.join(root, 'tools', 'cloudflared.exe')
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function up() {
  try { return (await fetch(`http://localhost:${port}/`, { signal: AbortSignal.timeout(1500) })).ok } catch { return false }
}
// 已经开着的服务可能是旧版本，没有新的图片路由，公网链接会缺图。
async function current() {
  try { return (await fetch(`http://localhost:${port}/lobby.webp`, { method: 'HEAD', signal: AbortSignal.timeout(1500) })).ok } catch { return false }
}

async function ensureServer() {
  if (await up()) {
    if (!await current()) {
      throw new Error(`检测到 ${port} 端口上跑着旧版本的游戏窗口。请先关掉那个黑色窗口（或结束 node 进程），再双击本文件。`)
    }
    console.log('本机牌局已在运行，直接打通公网链接。')
    return null
  }
  console.log('正在启动本地服务…')
  const game = spawn(process.execPath, [path.join(root, 'server.js')], {
    cwd: root, stdio: 'ignore', env: { ...process.env, PORT: String(port) }
  })
  for (let i = 0; i < 40 && !(await up()); i++) await sleep(300)
  if (await up()) {
    console.log(`本地服务就绪  http://localhost:${port}/`)
    return game
  }
  game.kill()
  throw new Error(`${port} 端口被占用，本地服务没能启动。`)
}

// 等子进程输出里出现公网地址，超时则放弃。
function waitForUrl(child, pattern, timeout) {
  return new Promise(resolve => {
    let buffer = ''
    const finish = value => {
      clearTimeout(timer)
      child.stdout?.removeListener('data', onData)
      child.stderr?.removeListener('data', onData)
      resolve(value)
    }
    const onData = data => {
      buffer += data.toString()
      const hit = buffer.match(pattern)
      if (hit) finish(hit[0])
    }
    const timer = setTimeout(() => finish(null), timeout)
    child.stdout?.on('data', onData)
    child.stderr?.on('data', onData)
    child.on('exit', () => finish(null))
  })
}

async function tryCloudflare() {
  if (!fs.existsSync(tunnelExe)) return null
  console.log('尝试 Cloudflare 隧道…')
  const child = spawn(tunnelExe, ['--no-autoupdate', 'tunnel', '--url', `http://localhost:${port}`], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true
  })
  const url = await waitForUrl(child, /https:\/\/[a-z0-9-]+\.trycloudflare\.com/, 20000)
  if (url) return { url, child, via: 'Cloudflare' }
  try { child.kill() } catch {}
  console.log('Cloudflare 隧道没接通（常见于免费额度限流），换 localhost.run。')
  return null
}

function findSsh() {
  const candidates = ['C:\\Windows\\System32\\OpenSSH\\ssh.exe', '/usr/bin/ssh', 'ssh']
  return candidates.find(p => p === 'ssh' || fs.existsSync(p)) || null
}

async function tryLocalhostRun() {
  const ssh = findSsh()
  if (!ssh) {
    console.log('没有找到 ssh，无法使用 localhost.run。')
    return null
  }
  console.log('尝试 localhost.run 隧道…')
  const known = process.platform === 'win32' ? 'NUL' : '/dev/null'
  const child = spawn(ssh, [
    '-o', 'StrictHostKeyChecking=no', '-o', `UserKnownHostsFile=${known}`, '-o', 'ServerAliveInterval=20',
    '-o', 'ExitOnForwardFailure=yes', '-T', '-R', `80:127.0.0.1:${port}`, 'nokey@localhost.run'
  ], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
  const url = await waitForUrl(child, /https:\/\/[a-z0-9.-]+\.lhr\.life/, 25000)
  if (url) return { url, child, via: 'localhost.run' }
  try { child.kill() } catch {}
  return null
}

async function main() {
  let game = null
  let tunnel = null
  const stop = () => {
    try { tunnel?.child.kill() } catch {}
    try { game?.kill() } catch {}
  }
  process.on('SIGINT', () => { stop(); process.exit() })
  process.on('SIGTERM', () => { stop(); process.exit() })

  game = await ensureServer()
  tunnel = await tryCloudflare() || await tryLocalhostRun()
  if (!tunnel) {
    console.error('两条隧道都没打通。请检查网络后重试，或改用云服务器部署。')
    stop()
    process.exitCode = 1
    return
  }

  const link = tunnel.url + '/'
  console.log('')
  console.log('公网链接  ' + link)
  console.log(`（通道：${tunnel.via}）把这个链接发给朋友，点开就能进大厅，手机同样可以。`)
  fs.writeFileSync(linkFile, link + '\r\n', 'utf8')
  await QR.toFile(qrFile, link, { margin: 4, scale: 10, errorCorrectionLevel: 'M' }).catch(() => {})
  console.log('已写入 公网链接.txt 和 公网扫码.png。')
  console.log('这个窗口要一直开着，关掉窗口链接立刻失效；免费隧道的地址过一段时间也会变，变了重新双击本文件即可。')

  tunnel.child.on('exit', () => {
    console.log('隧道已断开，公网链接失效。重新双击本文件可以再开一条。')
    stop()
    process.exitCode = 1
  })
}

main().catch(err => {
  console.error('启动失败：' + err.message)
  process.exitCode = 1
})
