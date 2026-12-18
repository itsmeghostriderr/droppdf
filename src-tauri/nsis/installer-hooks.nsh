; DropPDF NSIS Installer & Uninstaller Hooks
; Registers per-user (HKCU, no admin required) cascading Windows Explorer
; right-click submenu for PDF & image files, and launches DropPDF in tray-only mode.

!macro NSIS_HOOK_POSTINSTALL
  ; PDF cascading submenu under HKCU\Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF" "MUIVerb" "DropPDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF" "Icon" "$INSTDIR\${MAINBINARYNAME}.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF" "SubCommands" ""

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF\shell\01Merge" "" "Merge"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF\shell\01Merge\command" "" '"$INSTDIR\${MAINBINARYNAME}.exe" --tool merge "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF\shell\02Compress" "" "Compress"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF\shell\02Compress\command" "" '"$INSTDIR\${MAINBINARYNAME}.exe" --tool compress "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF\shell\03ToWord" "" "Convert to Word"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF\shell\03ToWord\command" "" '"$INSTDIR\${MAINBINARYNAME}.exe" --tool pdfToWord "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF\shell\04OCR" "" "OCR"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF\shell\04OCR\command" "" '"$INSTDIR\${MAINBINARYNAME}.exe" --tool ocr "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF\shell\05Open" "" "Open with DropPDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF\shell\05Open\command" "" '"$INSTDIR\${MAINBINARYNAME}.exe" "%1"'

  ; Image cascading submenu under HKCU\Software\Classes\SystemFileAssociations\image\shell\DropPDF
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\image\shell\DropPDF" "MUIVerb" "DropPDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\image\shell\DropPDF" "Icon" "$INSTDIR\${MAINBINARYNAME}.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\image\shell\DropPDF" "SubCommands" ""

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\image\shell\DropPDF\shell\01Compress" "" "Compress"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\image\shell\DropPDF\shell\01Compress\command" "" '"$INSTDIR\${MAINBINARYNAME}.exe" --tool imageCompress "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\image\shell\DropPDF\shell\02OCR" "" "OCR"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\image\shell\DropPDF\shell\02OCR\command" "" '"$INSTDIR\${MAINBINARYNAME}.exe" --tool ocr "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\image\shell\DropPDF\shell\03Open" "" "Open with DropPDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\image\shell\DropPDF\shell\03Open\command" "" '"$INSTDIR\${MAINBINARYNAME}.exe" "%1"'

  ; Launch DropPDF after install in tray-only mode
  Exec '"$INSTDIR\${MAINBINARYNAME}.exe" --tray'
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF"
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\image\shell\DropPDF"
!macroend
