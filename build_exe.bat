@echo off
echo ============================================
echo   Building Research Paper Explainer EXE
echo ============================================
echo.

REM Install PyInstaller if needed
pip install pyinstaller

echo.
echo Building EXE...
if exist launcher.spec (
  pyinstaller launcher.spec --clean
) else (
  pyinstaller --name ResearchPaperExplainer --onedir --clean launcher.py
)

echo.
echo ============================================
echo   Build complete!
echo   Output: dist\ResearchPaperExplainer\
echo   Run:    dist\ResearchPaperExplainer\ResearchPaperExplainer.exe
echo ============================================
pause