#!/bin/bash
# Runs the newest Claude Code on this Mac: the copy the Claude desktop app keeps up to date, or else `claude`.
# For local testing only. CLAUDE_CLI_PATH in .env.local points here.
newest=$(ls -t "$HOME/Library/Application Support/Claude/claude-code/"*/*/claude.app/Contents/MacOS/claude 2>/dev/null | head -1)
for name in $(compgen -e); do case "$name" in CLAUDECODE|CLAUDE_CODE_*|ANTHROPIC_*) unset "$name" ;; esac; done
exec "${newest:-claude}" "$@"
