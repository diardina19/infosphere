@echo off
cd /d %~dp0
node src\server.js >> server.log 2>&1