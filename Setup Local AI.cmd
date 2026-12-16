@echo off
where ollama >nul 2>nul
if errorlevel 1 (
 echo Install Ollama for Windows first, then reopen this file.
 start "" https://ollama.com/download/windows
 pause
 exit /b
)
ollama pull qwen2.5:1.5b
if errorlevel 1 (
 echo Check that Ollama is running and try again.
 pause
 exit /b
)
call "%~dp0Start Finance.cmd"
