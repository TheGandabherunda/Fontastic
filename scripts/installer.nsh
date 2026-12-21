!ifdef BUILD_UNINSTALLER
  Var ClearAppData
  Var AppDataDialog
  Var AppDataKeepRadio
  Var AppDataClearRadio
!endif

!macro customUnWelcomePage
  !insertmacro MUI_UNPAGE_WELCOME
  UninstPage custom un.AppDataChoicePage un.AppDataChoiceLeave
!macroend

!macro customHeader
  !ifdef BUILD_UNINSTALLER
    !include "nsDialogs.nsh"

    Function un.AppDataChoicePage
      ${If} ${Silent}
      ${OrIf} ${isUpdated}
        Abort
      ${EndIf}

      !insertmacro MUI_HEADER_TEXT "Application Data" "Choose whether to keep or remove Fontastic data"

      nsDialogs::Create 1018
      Pop $AppDataDialog
      ${If} $AppDataDialog == error
        Abort
      ${EndIf}

      ${NSD_CreateLabel} 0 0 100% 28u "Do you want to clear all data related to Fontastic, or keep your data and uninstall?"
      Pop $0

      ${NSD_CreateRadioButton} 0 36u 100% 14u "Keep my data and uninstall (Recommended)"
      Pop $AppDataKeepRadio
      ${NSD_Check} $AppDataKeepRadio

      ${NSD_CreateLabel} 14u 52u 92% 24u "Keeps your SQLite font index, collections, tags, settings, logs, and downloaded Google Fonts cache so you can reinstall anytime."
      Pop $0

      ${NSD_CreateRadioButton} 0 84u 100% 14u "Clear all data related to Fontastic and uninstall"
      Pop $AppDataClearRadio

      ${NSD_CreateLabel} 14u 100u 92% 24u "Deletes Fontastic app data, logs, and caches. Your original indexed font folders remain untouched on disk."
      Pop $0

      nsDialogs::Show
    FunctionEnd

    Function un.AppDataChoiceLeave
      ${NSD_GetState} $AppDataClearRadio $0
      ${If} $0 == ${BST_CHECKED}
        StrCpy $ClearAppData "1"
      ${Else}
        StrCpy $ClearAppData "0"
      ${EndIf}
    FunctionEnd
  !endif
!macroend

!macro customUnInstall
  ${IfNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Fontastic"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.fontastic.app"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "Fontastic"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "com.fontastic.app"

    ${If} $ClearAppData == "1"
      ${If} $installMode == "all"
        SetShellVarContext current
      ${EndIf}

      RMDir /r "$APPDATA\${APP_FILENAME}"
      !ifdef APP_PRODUCT_FILENAME
        RMDir /r "$APPDATA\${APP_PRODUCT_FILENAME}"
      !endif
      !ifdef APP_PACKAGE_NAME
        RMDir /r "$APPDATA\${APP_PACKAGE_NAME}"
        RMDir /r "$LOCALAPPDATA\${APP_PACKAGE_NAME}-updater"
      !endif
      RMDir /r "$LOCALAPPDATA\Fontastic-updater"

      ${If} $installMode == "all"
        SetShellVarContext all
      ${EndIf}
    ${EndIf}
  ${EndIf}
!macroend
