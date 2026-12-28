@echo off
cd /d "%~dp0"
title Agora Ortho - server indipendente
node serve.cjs --open
if errorlevel 1 pause
