@echo off
rem Starts Off Duty. This is a plain text file: open it in Notepad to see everything it does.
title Off Duty - keep this open while you play
if not exist "%~dp0runtime\node.exe" (
  echo Some game files are missing. Unzip the whole Off Duty folder first, then open this again.
  pause
  exit /b 1
)
echo The game opens in its own window. Keep this one open while you play.
echo It closes by itself when you quit the game.
"%~dp0runtime\node.exe" "%~dp0game\server\main.js" %*
if not %errorlevel%==0 pause
