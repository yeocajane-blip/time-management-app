#!/bin/bash
# Flutter Time Management App - Build Script
# This script builds the APK with all real-time features enabled

echo "================================"
echo "Time Management App - APK Build"
echo "================================"
echo ""

# Set working directory
cd c:\xampp\htdocs\time-management-app\flutter_app

# Step 1: Clean previous builds
echo "[1/5] Cleaning previous builds..."
flutter clean
if [ $? -ne 0 ]; then
    echo "Error: Flutter clean failed"
    exit 1
fi

# Step 2: Get dependencies
echo "[2/5] Getting dependencies..."
flutter pub get
if [ $? -ne 0 ]; then
    echo "Error: Flutter pub get failed"
    exit 1
fi

# Step 3: Analyze code
echo "[3/5] Analyzing code..."
flutter analyze
if [ $? -ne 0 ]; then
    echo "Warning: Code analysis found issues"
fi

# Step 4: Build debug APK
echo "[4/5] Building debug APK..."
flutter build apk --debug --no-shrink
if [ $? -ne 0 ]; then
    echo "Error: Debug APK build failed"
    exit 1
fi

# Step 5: Build release APK (optional)
echo "[5/5] Building release APK..."
flutter build apk --release
if [ $? -ne 0 ]; then
    echo "Error: Release APK build failed"
    exit 1
fi

echo ""
echo "================================"
echo "✓ Build Complete!"
echo "================================"
echo ""
echo "Generated APKs:"
echo "DEBUG:   build/app/outputs/apk/debug/app-debug.apk"
echo "RELEASE: build/app/outputs/apk/release/app-release.apk"
echo ""
echo "To install debug APK:"
echo "  flutter install"
echo ""
echo "To install release APK manually:"
echo "  adb install -r build/app/outputs/apk/release/app-release.apk"
echo ""
