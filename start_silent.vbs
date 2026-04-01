Set shell = CreateObject("WScript.Shell")
Set args = WScript.Arguments

' Get the bat directory from argument 0
Dim batDir
batDir = args(0)

' Get log file path
Dim logFile
logFile = args(1)

' Run the bat silently, redirect stdout+stderr to log file
shell.Run "cmd /c """ & batDir & "start_web_only.bat"" > """ & logFile & """ 2>&1", 0, False
