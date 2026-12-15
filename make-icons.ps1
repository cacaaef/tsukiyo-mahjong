# 生成「月夜雀亭」应用图标（PWA / 主屏幕 / 桌面快捷方式）
# 用法：pwsh -File make-icons.ps1
param([string]$OutDir = (Join-Path $PSScriptRoot 'public\icons'))

Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Drawing.Drawing2D

function New-RoundPath([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = [single]($r * 2)
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  $p
}

function Color([string]$hex) { [System.Drawing.ColorTranslator]::FromHtml($hex) }

function New-Icon([int]$size, [double]$content, [string]$path) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.Clear((Color '#050D1E'))

  $rect = New-Object System.Drawing.RectangleF 0, 0, $size, $size
  $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, (Color '#03081a'), (Color '#1b4472'), 62
  $g.FillRectangle($grad, $rect)

  # 月光晕（径向渐变，避免同心圆环）
  $mx = [single]($size * 0.775); $my = [single]($size * 0.175); $mr = [single]($size * 0.30)
  $glow = New-Object System.Drawing.Drawing2D.GraphicsPath
  $glow.AddEllipse([single]($mx - $mr), [single]($my - $mr), [single]($mr * 2), [single]($mr * 2))
  $pgb = New-Object System.Drawing.Drawing2D.PathGradientBrush $glow
  $pgb.CenterColor = [System.Drawing.Color]::FromArgb(120, 255, 233, 182)
  $pgb.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 255, 233, 182))
  $g.FillPath($pgb, $glow)
  $pgb.Dispose(); $glow.Dispose()
  # 星点
  $stars = @(@(0.16, 0.13, 0.010), @(0.30, 0.31, 0.007), @(0.12, 0.42, 0.006), @(0.88, 0.45, 0.008), @(0.66, 0.08, 0.006))
  foreach ($s in $stars) {
    $sb2 = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(190, 253, 244, 214))
    $sr = [single]($size * $s[2])
    $g.FillEllipse($sb2, [single]($size * $s[0] - $sr), [single]($size * $s[1] - $sr), [single]($sr * 2), [single]($sr * 2))
    $sb2.Dispose()
  }
  # 满月
  $r1 = [single]($size * 0.082)
  $mb = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(246, 255, 246, 218))
  $g.FillEllipse($mb, [single]($mx - $r1), [single]($my - $r1), [single]($r1 * 2), [single]($r1 * 2))
  $mb.Dispose()
  $crater = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(46, 198, 176, 128))
  $g.FillEllipse($crater, [single]($mx - $r1 * 0.42), [single]($my - $r1 * 0.30), [single]($r1 * 0.55), [single]($r1 * 0.55))
  $g.FillEllipse($crater, [single]($mx + $r1 * 0.10), [single]($my + $r1 * 0.24), [single]($r1 * 0.34), [single]($r1 * 0.34))
  $crater.Dispose()

  # 牌面（轻微倾斜）
  $tw = [single]($size * 0.46 * $content); $th = [single]($tw * 1.34)
  $cx = [single]($size * 0.5); $cy = [single]($size * 0.53)
  $state = $g.Save()
  $g.TranslateTransform($cx, $cy)
  $g.RotateTransform(-8)
  $g.TranslateTransform(-$cx, -$cy)

  # 牌的厚度与投影
  $thick = [single]($tw * 0.075)
  $shadow = New-RoundPath ([single]($cx - $tw / 2)) ([single]($cy - $th / 2 + $thick)) $tw $th ([single]($tw * 0.16))
  $sb = New-Object System.Drawing.SolidBrush (Color '#07101f')
  $g.FillPath($sb, $shadow)
  $edge = New-RoundPath ([single]($cx - $tw / 2)) ([single]($cy - $th / 2 + $thick * 0.62)) $tw $th ([single]($tw * 0.16))
  $eb = New-Object System.Drawing.SolidBrush (Color '#cbbb92')
  $g.FillPath($eb, $edge)
  $face = New-RoundPath ([single]($cx - $tw / 2)) ([single]($cy - $th / 2)) $tw $th ([single]($tw * 0.16))
  $fb = New-Object System.Drawing.SolidBrush (Color '#f8f3e4')
  $g.FillPath($fb, $face)
  $pen = New-Object System.Drawing.Pen (Color '#d9cca8'), ([single][Math]::Max(1, $size / 256))
  $g.DrawPath($pen, $face)

  # 「中」
  $font = New-Object System.Drawing.Font 'Microsoft YaHei', ([single]($tw * 0.82)), ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
  $brush = New-Object System.Drawing.SolidBrush (Color '#c0342c')
  $fmt = New-Object System.Drawing.StringFormat
  $fmt.Alignment = [System.Drawing.StringAlignment]::Center
  $fmt.LineAlignment = [System.Drawing.StringAlignment]::Center
  $box = New-Object System.Drawing.RectangleF ([single]($cx - $tw / 2)), ([single]($cy - $th / 2 - $tw * 0.02)), $tw, $th
  $g.DrawString('中', $font, $brush, $box, $fmt)

  $g.Restore($state)

  # 底部暗角，压住画面
  $vignette = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.RectangleF 0, ($size * 0.62), $size, ($size * 0.38)), ([System.Drawing.Color]::FromArgb(0, 0, 0, 0)), ([System.Drawing.Color]::FromArgb(96, 0, 0, 0)), 90
  $g.FillRectangle($vignette, 0, [single]($size * 0.62), $size, [single]($size * 0.38))

  $g.Dispose()
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
New-Icon 192 1.0 (Join-Path $OutDir 'icon-192.png')
New-Icon 512 1.0 (Join-Path $OutDir 'icon-512.png')
New-Icon 512 0.74 (Join-Path $OutDir 'maskable-512.png')
New-Icon 180 0.92 (Join-Path $OutDir 'apple-touch-icon.png')
New-Icon 64 1.0 (Join-Path $OutDir 'favicon-64.png')
Get-ChildItem $OutDir | Select-Object Name, Length
