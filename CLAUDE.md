# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a minimal Node.js wrapper package for the official Claude Code CLI tool published by Anthropic (`@anthropic-ai/claude-code`). The package installs the pre-built CLI as a dependency and provides local configuration through the `.claude/` directory.

**Key characteristics:**
- Uses pnpm as the package manager (version 10.21.0)
- Requires Node.js 18+
- The actual CLI is distributed as a pre-bundled 11MB JavaScript binary
- No source code or build process exists in this wrapper project

## Development Commands

```bash
# Install dependencies
pnpm install

# Run Claude Code CLI locally
npx claude

# Update the claude-code dependency
pnpm update @anthropic-ai/claude-code
```

**Note:** The `test` script is a placeholder only (`echo "Error: no test specified" && exit 1`).

## Architecture

The installed `@anthropic-ai/claude-code` package contains:

- **cli.js** - The main bundled CLI executable (11MB)
- **WebAssembly modules** - tree-sitter for code parsing, resvg for SVG rendering
- **vendor/ripgrep/** - Platform-specific native binaries for fast text search (darwin-arm64, darwin-x64, win32, linux-x64, linux-arm64)
- **sdk-tools.d.ts** - TypeScript definitions for the SDK tools available to Claude Code

## Configuration

The `.claude/settings.local.json` file controls which skills and capabilities are available:

```json
{
  "permissions": {
    "allow": [
      "Skill(superpowers:using-superpowers)"
    ]
  }
}
```

This enables the "using-superpowers" skill which provides enhanced development capabilities.

## Resources

- Official documentation: https://code.claude.com/docs/en/overview
- GitHub repository: https://github.com/anthropics/claude-code
- Bug reports: Use `/bug` command within Claude Code or file GitHub issues
- Discord community: https://anthropic.com/discord
