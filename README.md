# 月夜雀亭 · 四人麻将

月夜和风牌馆里的四人麻将，支持三种规则（日式立直 / 山西太原立四 / 杭州白板财神），
单人对局由服务端 AI 撑起，好友联机用 6 位房间码进同一张桌子。

## 在线玩

部署在 Render 免费实例上，点开即可玩（闲置一段时间后首次打开需要等约 30 秒唤醒）。

## 本地跑

```bash
npm install
npm start          # http://localhost:17888
```

同一个 Wi-Fi 下，手机扫大厅里的二维码就能进好友房。

## 结构

- `server.js` 静态资源 + WebSocket 房间服务，端口取 `PORT`，默认 17888
- `local-game.js` / `local-rules.js` 单人对局的服务端牌局与地方规则
- `public/` 前端：大厅、牌桌、衣柜、PWA 外壳（`manifest.webmanifest` + `sw.js`）
- `public/*.webp` 压缩后的美术资源，原 png 不入库
