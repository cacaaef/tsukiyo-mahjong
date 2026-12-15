'use strict'
// 把 public 里的大图压成 WebP，公网链接才拉得动。
// 需要 sharp：npm install sharp --no-save
// 公网隧道只有 50~100KB/s，首屏每多 100KB 就多等 1~2 秒，所以按用途分开压：
// 背景图可以缩尺寸，人物/糖罐这类贴着看的只降质量不缩尺寸。
const sharp = require('sharp')
const fs = require('node:fs')
const path = require('node:path')

const dir = path.join(__dirname, 'public')
const cfg = {
  lobby: { width: 1672, quality: 68 },   // 大厅夜景，CSS 里按 1672:941 铺满，尺寸够用
  felt: { width: 1024, quality: 72 },    // 桌布纹理
  mats: { width: 1024, quality: 70 },    // 牌垫
  faces: { scale: 0.72, quality: 76 },   // 人物图集，按百分比定位，缩放不影响布局
  sweets: { scale: 0.8, quality: 74 },   // 糖罐/牌面装饰
  festival: { scale: 0.7, quality: 66 }, // 衣柜界面背景
  dreams: { scale: 0.7, quality: 66 }
}

async function main() {
  let before = 0, after = 0
  for (const [name, o] of Object.entries(cfg)) {
    const src = path.join(dir, name + '.png')
    if (!fs.existsSync(src)) { console.log(`${name}.png 不存在，跳过`); continue }
    const out = path.join(dir, name + '.webp')
    const meta = await sharp(src).metadata()
    let img = sharp(src)
    if (o.width) img = img.resize({ width: Math.min(o.width, meta.width), withoutEnlargement: true })
    else img = img.resize({ width: Math.round(meta.width * o.scale), withoutEnlargement: true })
    const info = await img.webp({ quality: o.quality, effort: 6, alphaQuality: 88 }).toFile(out)
    const a = fs.statSync(src).size, b = fs.statSync(out).size
    before += a; after += b
    console.log(`${name.padEnd(9)} ${meta.width}x${meta.height} → ${info.width}x${info.height} ` +
      `${(a / 1048576).toFixed(2)}MB → ${(b / 1024).toFixed(0)}KB`)
  }
  console.log(`合计 ${(before / 1048576).toFixed(1)}MB → ${(after / 1048576).toFixed(2)}MB`)
}

main().catch(err => { console.error(err); process.exitCode = 1 })
