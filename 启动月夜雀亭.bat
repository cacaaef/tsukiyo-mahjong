@echo off
cd /d "%~dp0"
title Tsukiyo Mahjong
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 22 or newer.
  pause
  exit /b 1
)
node launch.js
if errorlevel 1 pause
