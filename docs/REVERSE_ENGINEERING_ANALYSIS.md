# Claude Code CLI Reverse Engineering Analysis
**Version:** 2.1.5 | **Build Date:** 2026-01-11T21:29:41Z | **Package:** @anthropic-ai/claude-code

---

## Executive Summary

This document presents the findings from reverse engineering the Claude Code CLI. The CLI is distributed as a **pre-built, minified JavaScript bundle** (~10.6 MB) with no source code included. All analysis was performed through static analysis of the compiled bundle.

`★ Insight ─────────────────────────────────────`
- **Closed-source distribution model**: Anthropic follows a distribution-only model for the CLI, similar to how commercial software vendors distribute binaries. The bundle explicitly states "Want to see the unminified source? We're hiring!" - indicating the source is proprietary.
- **Hybrid architecture for performance**: The CLI combines JavaScript (esbuild bundle), WebAssembly (tree-sitter for parsing, resvg for SVG), and native binaries (ripgrep for search) - each technology chosen for its specific performance characteristics.
- **Extensibility through protocols, not code**: MCP (Model Context Protocol) is the primary extension mechanism, allowing external tools to integrate without modifying the core proprietary bundle.
`─────────────────────────────────────────────────`

---

## Phase 1: Bundle Structure Analysis

### 1.1 Bundle Metadata

**File:** `cli.js` (10,595,704 bytes / ~10.1 MB)

**Header Information:**
```javascript
#!/usr/bin/env node
// (c) Anthropic PBC. All rights reserved.
// Version: 2.1.5
// Want to see the unminified source? We're hiring!
// https://job-boards.greenhouse.io/anthropic/jobs/4816199008
```

**Embedded Metadata (extracted from bundle):**
```javascript
{
  VERSION: "2.1.5",
  BUILD_TIME: "2026-01-11T21:29:41Z",
  PACKAGE_URL: "@anthropic-ai/claude-code",
  README_URL: "https://code.claude.com/docs/en/overview",
  FEEDBACK_CHANNEL: "https://github.com/anthropics/claude-code/issues",
  ISSUES_EXPLAINER: "report the issue at https://github.com/anthropics/claude-code/issues"
}
```

**Bundler Fingerprint:**
- **Primary:** esbuild (evidenced by minification patterns, `createRequire` helpers, single-character variable names)
- **Potential toolchain:** Bun (suggested by presence of `bun.lock` file)
- **Module system:** ESM (`"type": "module"`)

**Bundle Statistics:**
- **Lines:** ~5,108 (very long lines due to minification, ~35,000 characters per line)
- **Format:** Minified JavaScript with extensive code obfuscation
- **Shebang:** `#!/usr/bin/env node` for direct execution

---

### 1.2 Entry Points Identified

The CLI supports multiple execution modes, detected through early command-line argument checks:

| Entry Point | Flag | Purpose |
|-------------|------|---------|
| Version output | `--version`, `-v` | Fast-path version display |
| MCP CLI mode | `--mcp-cli` | MCP server interaction mode |
| Ripgrep mode | `--ripgrep` | Direct ripgrep binary execution |
| Chrome MCP | `--claude-in-chrome-mcp` | Chrome extension integration |
| Chrome Native Host | `--chrome-native-host` | Chrome native messaging protocol |
| **Default** | *none* | Interactive CLI session |

**Execution Flow (simplified):**
```
cli.js entry
    ↓
Fast-path checks (--version, --mcp-cli, etc.)
    ↓
Commander.js argument parsing
    ↓
Setup phase:
  - Load permissions
  - Initialize MCP clients
  - Load plugins
    ↓
React/Ink terminal UI render
    ↓
Tool execution loop
```

---

### 1.3 Dependency Analysis

**Core Dependencies Identified:**

| Library | Purpose | Evidence |
|---------|---------|----------|
| **Commander.js** | CLI argument parsing | `.command()`, `.argument()`, `.action()` patterns |
| **React/Ink** | Terminal UI rendering | `createElement`, `useState`, `useEffect`, JSX patterns |
| **Sentry** | Error tracking | `Sentry.addTracingExtensions()`, `Sentry.init()` |
| **@anthropic-ai/sdk** | Claude API | `new Anthropic({ apiKey, dangerouslyAllowBrowser: true })` |

**Built-in/Standard Library Usage:**
- `node:module` - Module system (createRequire)
- `node:fs` - File system operations
- `node:path` - Path manipulation
- `node:child_process` - Process spawning (for ripgrep, bash)
- `node:stream` - Stream handling

**Utility Libraries (detected via patterns):**
- YAML parser/stringifier (configuration handling)
- Markdown parser (documentation rendering)
- Colored terminal output (chalk or similar)

---

### 1.4 CLI Commands Structure

**Top-level Commands (from Commander.js patterns):**

```
claude
├── mcp
│   ├── add <name> <url>        # Add MCP server configuration
│   ├── remove <name>           # Remove MCP server
│   ├── list                    # List configured MCP servers
│   ├── get <name>              # Get MCP server details
│   └── serve                   # Start MCP server mode
├── plugin
│   ├── enable <plugin>         # Enable a plugin
│   ├── disable <plugin>        # Disable a plugin
│   ├── validate                # Validate plugin manifest
│   └── marketplace             # Plugin marketplace commands
└── setup-token                 # Configure authentication token
```

**Plugin Scope Options:**
- User, Project, Local (installation scopes)

---

## Phase 2: MCP Integration Architecture

### 2.1 MCP CLI Commands

The `--mcp-cli` mode provides comprehensive MCP server interaction:

**Commands:**
```bash
mcp-cli info <server>/<tool>     # View JSON schema (REQUIRED before calls)
mcp-cli call <server>/<tool>     # Call MCP tool
mcp-cli servers                  # List connected servers
mcp-cli tools [server]           # List available tools
mcp-cli grep <pattern>           # Search tool names/descriptions
mcp-cli resources [server]       # List MCP resources
mcp-cli read <server>/<resource> # Read MCP resource
```

**Critical Rule (from bundle documentation):**
> **You MUST call 'mcp-cli info <server>/<tool>' BEFORE ANY 'mcp-cli call'**

**Example workflow:**
```javascript
// WRONG - Direct call without schema check
mcp-cli call slack/search_private '{"query": "test"}'

// RIGHT - Check schema first, then call
mcp-cli info slack/search_private  // Returns JSON schema
mcp-cli call slack/search_private '{"query": "test"}'  // Now valid
```

---

### 2.2 MCP Transport Types

**Supported Transports (detected):**
- **stdio** - Standard input/output (most common for CLI tools)
- **SSE** - Server-Sent Events (for web-based integrations)
- **HTTP** - REST-style HTTP endpoints

**Enterprise MCP Configuration:**
The bundle includes references to enterprise MCP configuration, suggesting:
- Centralized server management
- Authentication/authorization for MCP servers
- Corporate proxy/network support

---

### 2.3 MCP Integration Points

**In Bundle:**
```javascript
// MCP client initialization pattern (detected)
mcpClients: [
  {
    name: "server-name",
    transport: "stdio" | "sse" | "http",
    url: "...",
    config: {...}
  }
]

// Tool invocation pattern
mcp-cli call <server>/<tool> '<json>'
```

**Resource Access:**
- `ListMcpResources` - Discover available resources
- `ReadMcpResource` - Read specific resource by URI
- Server filtering supported

---

## Phase 3: Agent System Architecture

### 3.1 Agent Types

**Built-in Agents (from bundle analysis):**

| Agent Type | Purpose | When to Use |
|------------|---------|-------------|
| **Explore** | Fast codebase exploration | Quick searches, finding files |
| **Plan** | Software architecture planning | Designing implementation strategies |
| **feature-dev:code-explorer** | Deep feature analysis | Understanding existing features |
| **feature-dev:code-architect** | Feature architecture design | Designing new features |
| **feature-dev:code-reviewer** | Code review | Reviewing implementations |
| **code-simplifier:code-simplifier** | Code simplification | Refactoring for clarity |
| **episodic-memory:search-conversations** | Search conversation history | Finding past decisions |

**Agent Definition Pattern (detected):**
```javascript
agentDefinitions: {
  activeAgents: [
    {
      agentType: "string",
      source: "built-in" | "plugin",
      whenToUse: "string"
    }
  ]
}
```

---

### 3.2 Agent Spawning

**AgentInput Parameters:**
```typescript
interface AgentInput {
  subagent_type: string;      // Type of agent to spawn
  model?: "sonnet" | "opus" | "haiku";  // Model selection
  resume?: string;            // Resume from previous agent ID
  run_in_background?: boolean; // Async execution
  max_turns?: number;         // Maximum iterations
  prompt: string;             // Task description
  description: string;        // Short description
}
```

**Background Execution:**
- Background agents produce output files
- Retrieve results via `TaskOutput` tool or `tail` command
- Agent ID tracking for resume capability

---

## Phase 4: SDK Tools API

### 4.1 Complete Tool Inventory

**File System Operations (6 tools):**
| Tool | Purpose | Key Parameters |
|------|---------|----------------|
| `FileRead` | Read file contents | path, offset, limit |
| `FileWrite` | Write/create files | path, content |
| `FileEdit` | Edit existing files | path, old_string, new_string, replace_all |
| `Glob` | Pattern file search | pattern, path |
| `Grep` | Content search | pattern, glob, output_mode, -A/-B/-C, multiline |
| `NotebookEdit` | Edit Jupyter notebooks | notebook_path, cell_id, new_source, edit_mode |

**Execution Tools (3 tools):**
| Tool | Purpose | Key Parameters |
|------|---------|----------------|
| `Bash` | Execute shell commands | command, timeout, run_in_background, dangerouslyDisableSandbox |
| `TaskOutput` | Get background task output | task_id, block, timeout |
| `KillShell` | Terminate background shell | shell_id |

**Agent & Task Management (3 tools):**
| Tool | Purpose | Key Parameters |
|------|---------|----------------|
| `Agent` | Spawn sub-agent | subagent_type, model, resume, run_in_background, max_turns |
| `TodoWrite` | Manage task lists | todos: [{content, status, activeForm}] |
| `ExitPlanMode` | Exit planning mode | (no parameters) |

**MCP Integration (3 tools):**
| Tool | Purpose | Key Parameters |
|------|---------|----------------|
| `McpInput` | Generic MCP tool call | Dynamic properties per tool |
| `ListMcpResources` | List MCP resources | server (optional filter) |
| `ReadMcpResource` | Read MCP resource | server_name, uri |

**User & Web (3 tools):**
| Tool | Purpose | Key Parameters |
|------|---------|----------------|
| `AskUserQuestion` | Interactive prompts | questions: [{question, header, options, multiSelect}] |
| `WebSearch` | Search web | query, allowed_domains, blocked_domains |
| `WebFetch` | Fetch web content | url |

**Configuration (1 tool):**
| Tool | Purpose | Key Parameters |
|------|---------|----------------|
| `Config` | Runtime settings | Dot-notation keys (theme, model, permissions.*) |

---

### 4.2 Permission System

**Dangerous Operations (require explicit permission):**
```typescript
dangerouslyDisableSandbox: boolean  // Bash tool
dangerouslyDisableSandbox: boolean  // Overall tool use
```

**Permission Types (from .claude/settings.local.json):**
```json
{
  "permissions": {
    "allow": [
      "Skill(superpowers:using-superpowers)"
    ]
  }
}
```

**Skill Naming Pattern:**
- Format: `Skill(domain:function)`
- Example: `Skill(superpowers:using-superpowers)`
- Requires explicit grant in settings

---

## Phase 5: Native Modules Analysis

### 5.1 WebAssembly Modules

| Module | Size | Purpose | Type |
|--------|------|---------|------|
| `tree-sitter.wasm` | 205 KB | Core code parser | WASM MVP (0x1) |
| `tree-sitter-bash.wasm` | 1.4 MB | Bash grammar parser | WASM |
| `resvg.wasm` | 2.5 MB | SVG rendering (Rust) | WASM |

**Loading Pattern (detected):**
```javascript
await loadWebAssemblyModule(await wasmPath, {loadAsync: true})
```

**WASM Features:**
- Incremental parsing for code understanding
- Cross-platform consistency
- Near-native performance

---

### 5.2 Native Binaries (ripgrep)

**Location:** `vendor/ripgrep/`

**Platform Distribution:**
```
ripgrep/
├── arm64-darwin/     # Apple Silicon (M1/M2/M3)
│   ├── rg (4.4 MB)   # Native executable
│   └── ripgrep.node (6.2 MB)  # Node.js FFI wrapper
├── x64-darwin/       # Intel Mac
├── arm64-linux/      # ARM64 Linux
├── x64-linux/        # x64 Linux
└── x64-win32/        # Windows x64
    ├── rg.exe (5.4 MB)
    └── ripgrep.node (7.0 MB)
```

**License:** Dual-licensed (Unlicense + MIT)

**Purpose:** High-performance regex search (significantly faster than JavaScript alternatives)

---

## Phase 6: Plugin Architecture

### 6.1 Plugin Commands

**Available Commands:**
```bash
claude plugin enable <plugin> [--scope <scope>]
claude plugin disable <plugin> [--scope <scope>]
claude plugin validate
claude plugin marketplace
claude plugin setup-token
```

**Scopes:**
- `user` - User-wide installation
- `project` - Project-specific
- `local` - Local directory

---

### 6.2 Plugin Marketplace

**Detected Patterns:**
```bash
# Marketplace URL format
https://github.com/anthropics/claude-code.git

# Add plugin from marketplace
claude plugin marketplace add anthropics/claude-code
```

**GitHub Actions Integration:**
```yaml
# .github/workflows/claude-code.yml
steps:
  - uses: anthropics/claude-code-action@v1
    with:
      anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
      plugin_marketplaces: 'https://github.com/anthropics/claude-code.git'
```

---

## Phase 7: Configuration & State

### 7.1 Configuration Hierarchy

**Settings Layers (inferred order of precedence):**
1. **User settings** - `~/.claude/settings.json`
2. **Project settings** - `<project>/.claude/settings.json`
3. **Local settings** - `<project>/.claude/settings.local.json`

**Config Keys (from sdk-tools.d.ts):**
```typescript
ConfigInput keys:
- "theme"                  // UI theme
- "model"                  // Default model
- "permissions.defaultMode" // Default permission behavior
```

---

### 7.2 Security Model

**Sandbox Behavior:**
- Bash commands run in sandbox by default
- `dangerouslyDisableSandbox` flag available (explicit permission required)
- Enterprise security features available

**Permission Enforcement:**
- Tool-level permissions (e.g., Bash sandbox)
- Skill-level permissions (e.g., Skill grants)
- MCP server permissions
- Plugin permissions

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                      Claude Code CLI                         │
│                       (cli.js bundle)                        │
└─────────────────────────────────────────────────────────────┘
                              │
         ┌────────────────────┼────────────────────┐
         │                    │                    │
         ▼                    ▼                    ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│   CLI Commands  │  │   MCP System    │  │   Agent System  │
│  (Commander.js) │  │  (std/http/sse) │  │  (subagent_type)│
└─────────────────┘  └─────────────────┘  └─────────────────┘
         │                    │                    │
         └────────────────────┼────────────────────┘
                              ▼
                    ┌─────────────────────┐
                    │   Tool Execution    │
                    │  (17 SDK tools)     │
                    └─────────────────────┘
                              │
         ┌────────────────────┼────────────────────┐
         │                    │                    │
         ▼                    ▼                    ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│  File System    │  │  Web/Network    │  │  User/System    │
│  (Read/Edit/...)│  │  (Search/Fetch) │  │  (Bash/Ask)     │
└─────────────────┘  └─────────────────┘  └─────────────────┘
                              │
                              ▼
                    ┌─────────────────────┐
                    │   Native Modules    │
                    │  • ripgrep (search) │
                    │  • tree-sitter (parsing)│
                    │  • resvg (SVG)      │
                    └─────────────────────┘
```

---

## Key Findings Summary

### Technical Architecture
1. **Single-file distribution** - All code in ~10.6 MB minified bundle
2. **Hybrid runtime** - JavaScript + WebAssembly + Native binaries
3. **React-based UI** - Terminal rendering via Ink
4. **Modular extensions** - MCP protocol for external tools

### Security Model
1. **Sandbox-first** - Bash commands sandboxed by default
2. **Explicit permissions** - Skills, tools, and plugins require grants
3. **Enterprise support** - Corporate configuration options

### Extension Points
1. **MCP servers** - External tool/resource providers
2. **Plugins** - Packaged extensions with marketplace
3. **Skills** - Permission-gated capability modules
4. **Agents** - Specialized sub-agents for delegation

### Build Information
1. **esbuild bundler** - Minified, ESM module system
2. **Bun toolchain** - Suggested by bun.lock presence
3. **Private source** - No source code in npm package
4. **Version tracking** - Embedded metadata (2.1.5, 2026-01-11)

---

## Analysis Limitations

1. **Source unavailable** - All analysis from minified bundle
2. **No unit tests** - Test infrastructure not included
3. **Proprietary code** - Internal Anthropic libraries not accessible
4. **Dynamic behavior** - Some features only analyzable at runtime

---

## Next Steps for Deeper Analysis

1. **Runtime instrumentation** - Hook into Node.js to observe execution
2. **WASM disassembly** - Use `wasm2wat` to analyze WASM modules
3. **Native binary analysis** - Use `nm`/`otool` on ripgrep.node
4. **Network analysis** - Monitor API calls to Anthropic endpoints
5. **Plugin development** - Create test plugin to validate architecture

---

*Analysis completed: 2026-01-12*
*Package version: @anthropic-ai/claude-code@2.1.5*
*Node.js requirement: >=18.0.0*
