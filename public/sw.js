/* 月夜雀亭 · 离线外壳缓存
   只预缓存界面骨架，立绘与牌桌图在首次使用时就地缓存。
   牌局逻辑在本地服务里，所以断网时只能打开大厅，不能开局。 */
const VERSION = 'tsukiyo-v4'
const SHELL_CACHE = VERSION + '-shell'
const RUNTIME_CACHE = VERSION + '-runtime'
const SHELL = [
  '/',
  '/manifest.webmanifest',
  '/app.js',
  '/tiles.js',
  '/roster.js',
  '/wardrobe.js',
  '/style.css',
  '/wardrobe.css',
  '/mobile.css',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/favicon-64.png'
]

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE)
    await Promise.all(SHELL.map(url =>
      cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
    ))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(k => !k.startsWith(VERSION)).map(k => caches.delete(k)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  // 二维码按房间和地址即时生成，永远走网络。
  if (url.pathname === '/qr.png') return

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req)
        if (fresh.ok) {
          const cache = await caches.open(SHELL_CACHE)
          cache.put('/', fresh.clone()).catch(() => {})
        }
        return fresh
      } catch {
        const cached = await caches.match('/')
        return cached || new Response('离线状态。请先启动「启动月夜雀亭」，再回到这里。',
          { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
      }
    })())
    return
  }

  // 静态资源：先用缓存秒开，再在后台更新。
  event.respondWith((async () => {
    const cache = await caches.open(RUNTIME_CACHE)
    const cached = await cache.match(req)
    const network = fetch(req).then(res => {
      if (res && res.ok) cache.put(req, res.clone()).catch(() => {})
      return res
    }).catch(() => null)
    return cached || (await network) || new Response('', { status: 504 })
  })())
})
