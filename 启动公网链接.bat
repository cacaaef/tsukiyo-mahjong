@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 月夜雀亭 · 公网链接
node share.js
echo.
echo 链接已失效。重新双击本文件可以再开一个新链接。
pause
