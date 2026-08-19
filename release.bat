@echo off
setlocal EnableExtensions EnableDelayedExpansion

title VeyroxClient Release

echo.
echo ========================================
echo          VEYROXCLIENT RELEASE
echo ========================================
echo.

for /f "tokens=2 delims=: " %%A in ('findstr /r /c:"\"version\"" package.json') do (
    set "VERSION=%%~A"
    goto :versionFound
)

:versionFound
set "VERSION=%VERSION:"=%"
set "VERSION=%VERSION:,=%"

echo Current version: %VERSION%
echo.

set /p NEW_VERSION=Enter new version (example 1.0.1): 

if "%NEW_VERSION%"=="" (
    echo.
    echo ERROR: No version entered.
    pause
    exit /b 1
)

echo.
echo Updating version to %NEW_VERSION%...
call npm version %NEW_VERSION% --no-git-tag-version

if errorlevel 1 (
    echo.
    echo ERROR: Failed to update version.
    pause
    exit /b 1
)

echo.
echo Building VeyroxClient...
call npm run dist

if errorlevel 1 (
    echo.
    echo ========================================
    echo             BUILD FAILED
    echo ========================================
    pause
    exit /b 1
)

set "EXE=dist\VeyroxClient-Setup-%NEW_VERSION%.exe"
set "BLOCKMAP=dist\VeyroxClient-Setup-%NEW_VERSION%.exe.blockmap"

if not exist "%EXE%" (
    echo.
    echo ERROR: Installer was not found:
    echo %EXE%
    pause
    exit /b 1
)

echo.
echo Build completed successfully.
echo.

echo Committing release...
git add package.json package-lock.json main optimizer preload renderer assets LICENSE .gitignore release.bat

git commit -m "Release %NEW_VERSION%"

if errorlevel 1 (
    echo.
    echo WARNING: Git commit failed.
    echo The installer was still built successfully.
    pause
    exit /b 1
)

echo.
echo Creating Git tag v%NEW_VERSION%...
git tag "v%NEW_VERSION%"

if errorlevel 1 (
    echo.
    echo ERROR: Failed to create Git tag.
    pause
    exit /b 1
)

echo.
echo Pushing code...
git push origin main

if errorlevel 1 (
    echo.
    echo ERROR: Failed to push main branch.
    pause
    exit /b 1
)

echo.
echo Pushing release tag...
git push origin "v%NEW_VERSION%"

if errorlevel 1 (
    echo.
    echo ERROR: Failed to push release tag.
    pause
    exit /b 1
)

where gh >nul 2>&1

if errorlevel 1 (
    echo.
    echo ========================================
    echo GitHub CLI was not found.
    echo.
    echo Build and Git push succeeded.
    echo Create the GitHub release manually:
    echo Tag: v%NEW_VERSION%
    echo.
    echo Installer:
    echo %EXE%
    echo ========================================
    pause
    exit /b 0
)

echo.
echo Creating GitHub release...

if exist "%BLOCKMAP%" (
    gh release create "v%NEW_VERSION%" "%EXE%" "%BLOCKMAP%" --title "VeyroxClient %NEW_VERSION%" --generate-notes
) else (
    gh release create "v%NEW_VERSION%" "%EXE%" --title "VeyroxClient %NEW_VERSION%" --generate-notes
)

if errorlevel 1 (
    echo.
    echo ========================================
    echo GitHub release creation FAILED.
    echo ========================================
    echo.
    echo The build, commit, tag and push were successful.
    echo You can create the release manually.
    pause
    exit /b 1
)

echo.
echo ========================================
echo       RELEASE %NEW_VERSION% COMPLETE
echo ========================================
echo.
echo Git tag: v%NEW_VERSION%
echo Installer: %EXE%
echo.
echo GitHub release created successfully.
echo.

pause