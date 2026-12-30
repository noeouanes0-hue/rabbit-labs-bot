#!/bin/bash
# Construit « Rabbit Labs.app » à partir des fichiers du projet.
set -euo pipefail
cd "$(dirname "$0")/.."
A="app/Rabbit Labs.app/Contents"
mkdir -p "$A/MacOS" "$A/Resources/web"
rsync -a --delete index.html css js lib "$A/Resources/web/"
[ -f app/icone.icns ] && cp app/icone.icns "$A/Resources/"
cat > "$A/Info.plist" <<'P'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Rabbit Labs</string>
<key>CFBundleIdentifier</key><string>local.rabbitlabs</string>
<key>CFBundleExecutable</key><string>RabbitLabs</string>
<key>CFBundleIconFile</key><string>icone</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>LSMinimumSystemVersion</key><string>14.0</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
P
swiftc -O -target arm64-apple-macos14.0 app/main.swift -o "$A/MacOS/RabbitLabs"
codesign --force --deep -s - "app/Rabbit Labs.app"
echo "Prêt : $(pwd)/app/Rabbit Labs.app ($(du -sh "app/Rabbit Labs.app" | cut -f1))"
