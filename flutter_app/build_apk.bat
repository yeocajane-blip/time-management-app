@echo off
REM Flutter Time Management App - Build Script for Windows
REM This script builds the APK with all real-time features enabled

setlocal enabledelayedexpansion

echo ================================
echo Time Management App - APK Build
echo ================================
echo.

REM Set working directory
cd /d c:\xampp\htdocs\time-management-app\flutter_app

REM Step 1: Clean previous builds
echo [1/5] Cleaning previous builds...
call flutter clean
if errorlevel 1 (
    echo Error: Flutter clean failed
    exit /b 1
)

REM Step 2: Get dependencies
echo [2/5] Getting dependencies...
call flutter pub get
if errorlevel 1 (
    echo Error: Flutter pub get failed
    exit /b 1
)

REM Step 3: Analyze code
echo [3/5] Analyzing code...
call flutter analyze
if errorlevel 1 (
    echo Warning: Code analysis found issues
)

REM Step 4: Build debug APK
echo [4/5] Building debug APK...
call flutter build apk --debug --no-shrink
if errorlevel 1 (
    echo Error: Debug APK build failed
    exit /b 1
)

REM Step 5: Build release APK (optional)
echo [5/5] Building release APK...
call flutter build apk --release
if errorlevel 1 (
    echo Error: Release APK build failed
    exit /b 1
)

echo.
echo ================================
echo. Build Complete!
echo ================================
echo.
echo Generated APKs:
echo DEBUG:   build\app\outputs\apk\debug\app-debug.apk
echo RELEASE: build\app\outputs\apk\release\app-release.apk
echo.
echo To install debug APK:
echo   flutter install
echo.
echo To install release APK manually:
echo   adb install -r build\app\outputs\apk\release\app-release.apk
echo.
pause
