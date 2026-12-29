#!/usr/bin/env bash
# Trailmeet installer for macOS (Apple Silicon).
# Usage:
#   curl -fsSL https://github.com/raahikodes/trailmeet/releases/latest/download/install.sh | bash
set -euo pipefail

REPO="raahikodes/trailmeet"
APP_NAME="Trailmeet"
DEST="/Applications/${APP_NAME}.app"

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "This installer supports macOS only. Build Trailmeet from source on other platforms." >&2
  exit 1
fi

if [[ "$(uname -m)" != "arm64" ]]; then
  echo "Trailmeet macOS releases require Apple Silicon (arm64)." >&2
  exit 1
fi

TAG_URL="$(curl -fsSLI -o /dev/null -w '%{url_effective}' "https://github.com/${REPO}/releases/latest")"
TAG="${TAG_URL##*/}"
if [[ ! "$TAG" =~ ^v[0-9] ]]; then
  echo "Could not resolve the latest Trailmeet release (got '${TAG_URL}')." >&2
  exit 1
fi
VERSION="${TAG#v}"
DMG_URL="https://github.com/${REPO}/releases/download/${TAG}/${APP_NAME}-${VERSION}-arm64.dmg"

WORK_DIR="$(mktemp -d "${TMPDIR:-/tmp}/trailmeet-install.XXXXXX")"
MOUNT_DIR="${WORK_DIR}/mnt"
MOUNTED=0

cleanup() {
  if [[ "${MOUNTED}" == "1" ]]; then
    hdiutil detach "${MOUNT_DIR}" -quiet >/dev/null 2>&1 || true
  fi
  rm -rf "${WORK_DIR}"
}
trap cleanup EXIT

mkdir -p "${MOUNT_DIR}"
echo "Downloading Trailmeet ${VERSION}…"
curl -fsSL "${DMG_URL}" -o "${WORK_DIR}/Trailmeet.dmg"

echo "Mounting disk image…"
if ! hdiutil attach "${WORK_DIR}/Trailmeet.dmg" -nobrowse -readonly -mountpoint "${MOUNT_DIR}" >/dev/null 2>&1; then
  echo "Failed to mount the downloaded DMG." >&2
  exit 1
fi
MOUNTED=1

SRC="${MOUNT_DIR}/${APP_NAME}.app"
if [[ ! -d "${SRC}" ]]; then
  echo "Trailmeet.app was not found inside the downloaded DMG." >&2
  exit 1
fi

if ! codesign --verify --deep --strict "${SRC}" >/dev/null 2>&1; then
  echo "Downloaded Trailmeet.app has an invalid code signature; aborting." >&2
  exit 1
fi

osascript -e 'tell application "Trailmeet" to quit' >/dev/null 2>&1 || true

if [[ -e "${DEST}" ]]; then
  echo "Replacing existing ${DEST}…"
  rm -rf "${DEST}"
fi

ditto "${SRC}" "${DEST}"
xattr -dr com.apple.quarantine "${DEST}" >/dev/null 2>&1 || true

hdiutil detach "${MOUNT_DIR}" -quiet >/dev/null 2>&1 || true
MOUNTED=0

if ! codesign --verify --deep --strict "${DEST}" >/dev/null 2>&1; then
  echo "Installed ${DEST} failed code signature verification." >&2
  exit 1
fi

echo "Installed ${APP_NAME} ${VERSION} to ${DEST}."
open "${DEST}"
