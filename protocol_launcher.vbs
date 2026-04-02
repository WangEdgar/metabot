Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

' Get URI from arguments
If WScript.Arguments.Count = 0 Then
    WScript.Quit
End If
uri = WScript.Arguments(0)

' Get project path (where this script is located)
Dim projectPath
projectPath = fso.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = projectPath

' Ensure data directory exists for logging
Dim dataDir
dataDir = projectPath & "\data"
If Not fso.FolderExists(dataDir) Then
    fso.CreateFolder(dataDir)
End If

' Trace activity
Dim traceFile
traceFile = dataDir & "\launch_debug.log"
Set logF = fso.OpenTextFile(traceFile, 8, True)
logF.WriteLine "[" & Now & "] [V3-LAUNCHER] Received: " & uri
logF.Close

' Parse action (e.g., metabot:start -> start)
Dim action
action = Replace(uri, "metabot:", "")
action = Replace(action, "/", "")
action = Trim(action)

If action = "start" Then
    ' Run start_web_only.bat silently
    ' We use cmd /c and wrap in quotes for robust execution
    shell.Run "cmd /c ""start_web_only.bat""", 0, False
    
    Set logF = fso.OpenTextFile(traceFile, 8, True)
    logF.WriteLine "[" & Now & "] [V3-LAUNCHER] Action: START initiated"
    logF.Close
    
ElseIf action = "stop" Then
    ' Stop all node processes
    shell.Run "taskkill /F /IM node.exe /T", 0, False
    
    Set logF = fso.OpenTextFile(traceFile, 8, True)
    logF.WriteLine "[" & Now & "] [V3-LAUNCHER] Action: STOP initiated"
    logF.Close
    
ElseIf action = "update" Then
    ' Run update in a visible window so user can see progress
    shell.Run "cmd /c start update_metabot.bat", 1, False
    
    Set logF = fso.OpenTextFile(traceFile, 8, True)
    logF.WriteLine "[" & Now & "] [V3-LAUNCHER] Action: UPDATE initiated"
    logF.Close
Else
    Set logF = fso.OpenTextFile(traceFile, 8, True)
    logF.WriteLine "[" & Now & "] [V3-LAUNCHER] Unknown action: " & action
    logF.Close
End If
