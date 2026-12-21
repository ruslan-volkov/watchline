#!/usr/bin/env bash
set -euo pipefail

HOG_VERSION=1.3.4

if [ -z "${HOG_PERSONAL_API_KEY:-}" ]; then
  echo "No HOG_PERSONAL_API_KEY in this build's EAS environment: no hog, and no source map or symbol upload."
  exit 0
fi

npm install --global "hog@${HOG_VERSION}"
echo "hog $(hog --version) installed at $(command -v hog)"
