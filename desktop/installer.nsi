Unicode true
ManifestLongPathAware true
RequestExecutionLevel user
SetCompressor zlib

!include "MUI2.nsh"
!include "WinVer.nsh"
!include "x64.nsh"

!define APP "Phone Commander"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PhoneCommander"
!define AGENT_PROTOCOL "Software\Classes\phone-commander"
Var LiteralDollar

Name "${APP}"
Caption "Cài đặt ${APP}"
OutFile "${SETUP}"
InstallDir "$LOCALAPPDATA\Programs\${APP}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1066 "ProductName" "${APP}"
VIAddVersionKey /LANG=1066 "FileDescription" "Bộ cài ${APP}"
VIAddVersionKey /LANG=1066 "CompanyName" "${APP}"
VIAddVersionKey /LANG=1066 "LegalCopyright" "Phone Commander"
VIAddVersionKey /LANG=1066 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1066 "ProductVersion" "${VERSION}"

!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Cài đặt ${APP}"
!define MUI_WELCOMEPAGE_TEXT "Bộ cài sẽ thêm ${APP} vào menu Start. Bấm Tiếp để cài đặt."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Phone Commander.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Mở ${APP}"
!define MUI_FINISHPAGE_NOREBOOTSUPPORT
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Vietnamese"

Function .onInit
  SetShellVarContext current
  ${IfNot} ${AtLeastWin10}
  ${OrIfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Bộ cài cần Windows 10 hoặc Windows 11 64-bit." /SD IDOK
    Abort
  ${EndIf}
  ${If} $LOCALAPPDATA == ""
    MessageBox MB_ICONSTOP "Không tìm thấy thư mục ứng dụng của tài khoản Windows hiện tại." /SD IDOK
    SetErrorLevel 1
    Abort
  ${EndIf}
  ; Do not resume an old installer into a stale or protected registry path.
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\${APP}"
FunctionEnd

Section "Phone Commander"
  ClearErrors
  SetOutPath "$INSTDIR"
  IfErrors install_error
  SetOverwrite try
  File /r "${PAYLOAD}\*"
  IfErrors install_error
  IfFileExists "$INSTDIR\Phone Commander.exe" +2
  Goto install_error
  IfFileExists "$INSTDIR\resources\phone-commander-server\server.js" +2
  Goto install_error
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  IfErrors install_error
  WriteRegStr HKCU "${UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
  IfErrors install_error
  CreateShortCut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\Phone Commander.exe"
  IfErrors install_error
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "Publisher" "${APP}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\Phone Commander.exe,0"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "UninstallString" '$\"$INSTDIR\Uninstall.exe$\"'
  WriteRegStr HKCU "${UNINSTALL_KEY}" "QuietUninstallString" '$\"$INSTDIR\Uninstall.exe$\" /S'
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoRepair" 1
  WriteRegStr HKCU "${AGENT_PROTOCOL}" "" "URL:Phone Commander"
  WriteRegStr HKCU "${AGENT_PROTOCOL}" "URL Protocol" ""
  WriteRegStr HKCU "${AGENT_PROTOCOL}\shell\open\command" "" '$\"$INSTDIR\Phone Commander.exe$\" $\"%1$\"'
  IfErrors install_error
  Goto install_done
  install_error:
    MessageBox MB_ICONSTOP "Windows không ghi được toàn bộ tệp vào:$\r$\n$INSTDIR$\r$\nHãy đóng Phone Commander nếu đang mở, kiểm tra dung lượng và thử lại." /SD IDOK
    SetErrorLevel 1
    Abort
  install_done:
SectionEnd

Function un.onInit
  SetShellVarContext current
  GetFullPathName $INSTDIR "$INSTDIR"
  ReadRegStr $0 HKCU "${UNINSTALL_KEY}" "InstallLocation"
  ${If} $0 != $INSTDIR
    MessageBox MB_ICONSTOP "Hãy gỡ Phone Commander từ phần Ứng dụng trong Cài đặt Windows." /SD IDOK
    Abort
  ${EndIf}
FunctionEnd

Section "Uninstall"
  ClearErrors
  Delete "$INSTDIR\Phone Commander.exe"
  IfErrors uninstall_error
  StrCpy $LiteralDollar "$$"
  !include "${UNINSTALL_FILES}"
  Delete "$INSTDIR\Uninstall.exe"
  Delete "$SMPROGRAMS\${APP}.lnk"
  DeleteRegKey HKCU "${UNINSTALL_KEY}"
  ReadRegStr $0 HKCU "${AGENT_PROTOCOL}\shell\open\command" ""
  ${If} $0 == '$\"$INSTDIR\Phone Commander.exe$\" $\"%1$\"'
    DeleteRegKey HKCU "${AGENT_PROTOCOL}"
  ${EndIf}
  RMDir "$INSTDIR"
  Goto uninstall_done
  uninstall_error:
    MessageBox MB_ICONSTOP "Đóng Phone Commander trước khi gỡ cài đặt." /SD IDOK
    SetErrorLevel 1
    Abort
  uninstall_done:
SectionEnd
