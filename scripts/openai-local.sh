#!/bin/bash
# Saves an OpenAI key on this Mac only (.env.local, ignored by git) and switches local testing to OpenAI.
# The key is pasted here, never shown, and never leaves this file.
file="$(cd "$(dirname "$0")/.." && pwd)/.env.local"
printf 'Paste your OpenAI key, then press Return (it stays hidden): '
read -rs key; echo
key=$(printf %s "$key" | tr -d '[:space:]')
case "$key" in sk-?????????????????*) ;; *) echo "That doesn't look like an OpenAI key, so nothing changed. Run this again to retry."; exit 1 ;; esac
case "${key#sk-}" in *sk-proj-*) echo "That was pasted more than once, so nothing changed. Run this again and paste once."; exit 1 ;; esac
umask 077
next="${file%.local}.new.local" # also ignored by git
{ [ -f "$file" ] && grep -vE '^(OPENAI_API_KEY|MELODYLUST_AI_PROVIDER)=' "$file"; printf 'MELODYLUST_AI_PROVIDER=openai\nOPENAI_API_KEY=%s\n' "$key"; } > "$next"
mv "$next" "$file" && echo "Saved the key ending in ${key: -4}. Local testing now uses OpenAI. Restart the preview to pick it up."
