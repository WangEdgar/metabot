Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
Set args = WScript.Arguments

Dim batDir
batDir = args(0)

Dim traceFile
traceFile = batDir & "data\launch_debug.log"
Set logF = fso.OpenTextFile(traceFile, 8, True)
logF.WriteLine "[" & Now & "] start_silent.vbs started"
logF.Close

' Set current directory to batDir to ensure relative paths work
shell.CurrentDirectory = batDir

' Run the bat silently without redirection (bat handles its own redirection now)
shell.Run "cmd /c """ & batDir & "start_web_only.bat""", 0, False

