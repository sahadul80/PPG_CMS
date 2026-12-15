#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(pwd)"
CSS_FILE="$PROJECT_ROOT/src/app/globals.css"
PATCH_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PATCH_CSS="$PATCH_DIR/ppg-button-active-colors.css"

if [[ ! -f "$CSS_FILE" ]]; then
  echo "Error: src/app/globals.css was not found. Run this script from the People-Pulse-Global project root." >&2
  exit 1
fi
if [[ ! -f "$PATCH_CSS" ]]; then
  echo "Error: ppg-button-active-colors.css is missing from the extracted patch." >&2
  exit 1
fi

if grep -q "PPG navigation and button contrast correction" "$CSS_FILE"; then
  echo "The PPG button/active-state fix is already present. No changes made."
  exit 0
fi

printf '\n' >> "$CSS_FILE"
cat "$PATCH_CSS" >> "$CSS_FILE"
printf '\n' >> "$CSS_FILE"
echo "Applied PPG navigation and button contrast fixes to src/app/globals.css."
echo "No source files, database tables, or environment files were changed."
