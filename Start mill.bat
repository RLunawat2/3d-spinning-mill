@echo off
title 3D spinning mill - close this window to stop
cd /d "%~dp0"
if not exist node_modules call npm.cmd ci
call npm.cmd run dev -- --open
pause
