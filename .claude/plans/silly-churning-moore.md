# Claude Code CLI Reverse Engineering Analysis Plan

## Executive Summary

The Claude Code CLI (`@anthropic-ai/claude-code@2.1.5`) is distributed as a **pre-built, minified JavaScript bundle** (~10.6 MB) with no source code included. This plan outlines a systematic approach to analyze its core architecture, extract meaningful information from the bundle, and understand its extensibility model.

---

## Core Files Identified

### Primary Bundle
| File | Size | Purpose |
|------|------|---------|
| `cli.js` | 10.6 MB | Main executable (esbuild-bundled, minified) |
| `sdk-tools.d.ts` | 66 KB | TypeScript definitions for SDK tools |
| `package.json` | 1.2 KB | Package metadata |

### WebAssembly Modules
| File | Size | Purpose |
|------|------|---------|
| `tree-sitter.wasm` | 205 KB | Core code parser |
| `tree-sitter-bash.wasm` | 1.4 MB | Bash grammar parser |
| `resvg.wasm` | 2.5 MB | SVG rendering |

### Native Binaries (vendor/ripgrep/)
| Platform | Size | Purpose |
|----------|------|---------|
| arm64-darwin, x64-darwin, arm64-linux, x64-linux, x64-win32 | 53 MB total | Fast text search |

### File Paths
```
/Volumes/T9/npm/claude-code/node_modules/.pnpm/@anthropic-ai+claude-code@2.1.5/node_modules/@anthropic-ai/claude-code/
├── cli.js                          # Main bundle
├── sdk-tools.d.ts                  # API definitions
├── tree-sitter*.wasm               # Code parsing
├── resvg.wasm                      # SVG rendering
├── vendor/ripgrep/*/               # Native binaries
└── package.json                    # Metadata
```

---

## Phase 1: Bundle Structure Analysis

### 1.1 De-obfuscation & Pretty-Printing
**Goal:** Make the minified bundle human-readable

**Actions:**
1. Use a JavaScript beautifier/prettifier on `cli.js`
2. Extract and analyze the bundle header metadata (VERSION, BUILD_TIME, PACKAGE_URL)
3. Identify the bundler fingerprint (confirmed: esbuild with potential Bun toolchain)
4. Map out the module structure within the bundle

**Tools:** `js-beautify`, `prettier`, or manual analysis

**Expected Output:** Readable JavaScript structure, identified module boundaries

---

### 1.2 Dependency Extraction
**Goal:** Identify all external dependencies and libraries used

**Known Dependencies (from initial analysis):**
- Commander.js - CLI argument parsing
- React/Ink - Terminal UI rendering
- Sentry - Error tracking
- MCP (Model Context Protocol) - Extension system

**Actions:**
1. Search for characteristic patterns of common libraries
2. Extract version strings from import patterns
3. Map out the dependency tree
4. Identify any proprietary or custom Anthropic libraries

**Expected Output:** Complete dependency inventory with versions

---

### 1.3 Entry Point Mapping
**Goal:** Understand CLI execution flow

**Known Entry Points:**
- `--version/-v` - Version output
- `--mcp-cli` - MCP server mode
- `--ripgrep` - Native binary execution
- `--claude-in-chrome-mcp` - Chrome extension
- `--chrome-native-host` - Chrome native messaging
- Default - Interactive CLI session

**Actions:**
1. Trace the main execution path from shebang to UI render
2. Map command routing logic
3. Identify initialization sequence (permissions, MCP, plugins)
4. Document the React/Ink component tree

**Expected Output:** Execution flow diagram

---

## Phase 2: SDK & API Surface Analysis

### 2.1 Tool Interface Deep Dive
**Goal:** Understand all 17 SDK tool interfaces

**Actions:**
1. Read and analyze `sdk-tools.d.ts` completely
2. Document each tool's:
   - Input parameters
   - Output structure
   - Permission requirements
   - Sandbox behavior
3. Map tool interdependencies and chaining patterns

**Tools to Analyze:**
- FileRead, FileWrite, FileEdit, Glob, Grep
- Bash, TaskOutput, KillShell
- NotebookEdit
- Agent (spawn)
- McpInput, ListMcpResources, ReadMcpResource
- AskUserQuestion, WebSearch, WebFetch
- TodoWrite, Config, ExitPlanMode

**Expected Output:** Comprehensive API documentation

---

### 2.2 MCP Integration Architecture
**Goal:** Understand Model Context Protocol implementation

**Actions:**
1. Search bundle for MCP-related code patterns
2. Identify transport types (stdio, SSE, HTTP)
3. Document MCP server discovery and loading
4. Map resource and tool invocation flow
5. Analyze enterprise MCP configuration support

**Expected Output:** MCP architecture diagram and integration points

---

### 2.3 Skills & Permissions System
**Goal:** Understand extensibility through skills

**Actions:**
1. Analyze skill naming pattern (domain:function)
2. Document permission grant/deny system
3. Map skill loading and validation
4. Understand local settings vs global settings

**Known Skill:** `Skill(superpowers:using-superpowers)`

**Expected Output:** Skills architecture documentation

---

## Phase 3: Native Module Analysis

### 3.1 WebAssembly Disassembly
**Goal:** Understand WASM module functionality

**Actions:**
1. Disassemble `tree-sitter.wasm` using wasm2wat
2. Analyze exported functions and memory layout
3. Understand WASM loading pattern in bundle
4. Document incremental parsing usage

**Tools:** `wasm2wat`, `wabt`, `wasm-objdump`

**Expected Output:** WASM export documentation

---

### 3.2 Native Binary Analysis
**Goal:** Understand ripgrep integration

**Actions:**
1. Analyze `ripgrep.node` native addon interface
2. Document FFI boundary between Node.js and native code
3. Understand platform-specific binary selection
4. Map ripgrep invocation patterns

**Tools:** `nm`, `otool` (macOS), `objdump` (Linux), `strings`

**Expected Output:** Native integration documentation

---

## Phase 4: Extension & Plugin System

### 4.1 Plugin Architecture
**Goal:** Understand plugin loading and validation

**Known Commands:**
- `claude plugin validate`
- `claude plugin marketplace`
- `--plugin-dir` flag

**Actions:**
1. Search bundle for plugin loading code
2. Document manifest validation requirements
3. Map plugin lifecycle (load, initialize, teardown)
4. Understand marketplace integration

**Expected Output:** Plugin development guide outline

---

### 4.2 Agent/Spawner System
**Goal:** Understand sub-agent architecture

**Actions:**
1. Document `AgentInput` parameters and behaviors
2. Map agent types and specializations
3. Understand resume/background execution
4. Analyze agent communication patterns

**Known Parameters:**
- subagent_type, model, resume, run_in_background, max_turns

**Expected Output:** Agent system architecture

---

### 4.3 Hooks & Events
**Goal:** Identify lifecycle hooks

**Potential Hooks (inferred):**
- PreToolUse, PostToolUse, Stop
- SessionStart, SessionEnd
- UserPromptSubmit

**Actions:**
1. Search bundle for hook registration patterns
2. Document event emission and handling
3. Identify hook execution order
4. Map hook permission requirements

**Expected Output:** Hook system documentation

---

## Phase 5: Configuration & State Management

### 5.1 Settings Layer Analysis
**Goal:** Understand configuration hierarchy

**Known Layers:**
- User settings
- Project settings
- Local settings (`.claude/settings.local.json`)

**Actions:**
1. Document config key schema (theme, model, permissions.defaultMode)
2. Understand config merge/priority logic
3. Map state persistence mechanisms
4. Analyze session state management

**Expected Output:** Configuration reference

---

### 5.2 Security & Sandboxing
**Goal:** Understand security boundaries

**Actions:**
1. Document sandbox behavior for Bash tool
2. Analyze `dangerouslyDisableSandbox` usage
3. Map permission enforcement points
4. Understand enterprise security features

**Expected Output:** Security model documentation

---

## Verification & Testing

### Analysis Validation
1. Cross-reference findings with official documentation
2. Test MCP server integration locally
3. Create a test plugin to validate plugin system
4. Verify skill loading behavior
5. Document any discrepancies between bundle and docs

### Output Artifacts
- Decompiled bundle (pretty-printed)
- API documentation
- Architecture diagrams
- Extension development guides
- Security analysis report

---

## Critical Files Summary

| File | Purpose | Analysis Priority |
|------|---------|-------------------|
| `cli.js` | Main bundle | HIGH - Core functionality |
| `sdk-tools.d.ts` | API definitions | HIGH - Public API surface |
| `package.json` | Metadata | MEDIUM - Build/deployment info |
| `tree-sitter*.wasm` | Code parsing | LOW - Standard library |
| `resvg.wasm` | SVG rendering | LOW - Standard library |
| `vendor/ripgrep/` | Native search | MEDIUM - Performance critical |

---

---

## Phase 1: Bundle Structure Analysis - COMPLETED ✓

### 1.1 Bundle Header Analysis - COMPLETED ✓

**File Metadata:**
- **Size**: 11 MB (10,608,640 bytes)
- **Lines**: 5,108 lines
- **Version**: 2.1.5
- **Build Time**: 2026-01-11T21:29:41Z
- **Bundler**: esbuild
- **License**: Copyright Anthropic PBC

**Bundle Header:**
```javascript
#!/usr/bin/env node
// (c) Anthropic PBC. All rights reserved.
// Version: 2.1.5
// Want to see the unminified source? We're hiring!
// https://job-boards.greenhouse.io/anthropic/jobs/4816199008
```

**Metadata Constants Found:**
```javascript
{
  VERSION: "2.1.5",
  BUILD_TIME: "2026-01-11T21:29:41Z",
  PACKAGE_URL: "@anthropic-ai/claude-code",
  README_URL: "https://code.claude.com/docs/en/overview",
  ISSUES_EXPLAINER: "report at https://github.com/anthropics/claude-code/issues",
  FEEDBACK_CHANNEL: "https://github.com/anthropics/claude-code/issues"
}
```

---

### 1.2 Dependency Extraction - COMPLETED ✓

**Confirmed Dependencies:**
- **Ink/React** - Terminal UI rendering (React for CLIs)
- **esbuild** - Module bundling (evident from module structure)
- **MCP SDK** - Model Context Protocol integration
- **ripgrep** - Fast text search (native binaries)

**Module Organization:**
- ESM-based (import/export)
- Lazy loading with `w()` wrapper function
- WeakMap-based module caching
- No explicit `require()` - uses esbuild's bundling

---

### 1.3 Key Systems Discovered - COMPLETED ✓

#### MCP Integration (Lines 441, 1065-1127, 1708-1737, 2740-2750)

```javascript
// MCP Tool Loading Pattern
- MCPSearch Tool: Searches/selects MCP tools
- Deferred Loading: Tools loaded after discovery
- Configuration: .mcp.json files
- Marketplace: https://github.com/anthropics/claude-code.git
```

**Key MCP Patterns:**
- `select:<tool_name>` - Direct tool selection
- `search:<query>` - Search for relevant tools
- MCP Resource Reading - Read resources from MCP servers

#### Hook System (Lines 1008-1014, 2863-3090, 3903-3935)

**Complete Hook List:**
```javascript
{
  PreToolUse: { matcherMetadata: { fieldToMatch: "tool_name" } },
  PostToolUse: { matcherMetadata: { fieldToMatch: "tool_name" } },
  PostToolUseFailure: { matcherMetadata: { fieldToMatch: "tool_name" } },
  SessionStart: { matcherMetadata: { fieldToMatch: "source" } },
  SessionEnd: { matcherMetadata: { fieldToMatch: "reason" } },
  UserPromptSubmit: {},
  PreCompact: {},
  Notification: {},
  SubagentStart: {},
  SubagentStop: {},
  PermissionRequest: {}
}
```

#### Skills System (Lines 8, 906, 2878, 2882, 3044, 3213)

- Dynamic skill loading
- Skill invocation through dedicated Skill tool
- Built-in skills: "superpowers" and others
- Skills have names, descriptions, and parameters

#### Subagent System (Lines 1969, 2484-2489, 3922-3926, 4152-4159)

```javascript
// Agent Types Found:
- file-search: File search specialist
- learning: Learning agent
- code: Code agent

// Agent Sources:
projectSettings, userSettings, localSettings,
flagSettings, policySettings, plugin, built-in

// Agent Parameters:
subagent_type, model, resume, run_in_background, max_turns
```

#### Built-in Tools (Lines 511-570, 1430-1436, 3695)

```javascript
Tool Names:
- Glob     // File pattern matching
- Grep     // Content search (ripgrep-based)
- Read     // Read files
- Write    // Write files
- Bash     // Execute shell commands
- Edit     // Edit files (sed-like)
- NotebookEdit // Edit Jupyter notebooks
- AskUserQuestion // User interaction
- WebSearch // Web search capabilities
- Skill    // Invoke skills
```

---

### Configuration System (Lines 2142, 2577-2587, 2743, 3039)

**Configuration Files:**
```
~/.claude/settings.json           // User settings
~/.claude/settings.local.json     // Local settings
.claude/settings.local.json       // Project-local
CLAUDE.md                         // Project documentation
CLAUDE.local.md                   // Local project memory
.claude-plugin/plugin.json        // Plugin manifest
.claude-plugin/marketplace.json   // Marketplace manifest
.mcp.json                         // MCP server config
```

**Environment Variables:**
```javascript
CLAUDE_CODE_OTEL_SHUTDOWN_TIMEOUT_MS
CLAUDE_CODE_ENABLE_TELEMETRY
CLAUDE_CODE_DISABLE_BACKGROUND_TASKS
DEBUG
AZURE_CLIENT_ID, AZURE_TENANT_ID, AZURE_FEDERATED_TOKEN_FILE
DEV
```

---

### Security Features (Lines 1400, 1470, 406, 4408-4410, 4942)

- Command prefix approval system
- Permission dialogs for tool usage
- Sandbox violation detection
- Network request allowlist
- Secrets detection (.env, credentials.json)
- Blocks interactive git commands (git rebase -i, git add -i)
- Sandbox mode for file operations

---

### CLI Arguments (Lines 4942-4948)

```javascript
--prompt / -p     // Direct prompt input
--print           // Print mode
--editor          // Editor mode
--help            // Help
--version         // Version info
--mcp-cli         // MCP CLI mode
```

---

---

## Phase 2: MCP Integration Architecture - COMPLETED ✓

### MCP Server Configuration

**Transport Types Supported:**
- **stdio** - Standard input/output transport (default)
- **http** - HTTP-based transport
- **sse** - Server-Sent Events transport

**Configuration Scope Hierarchy:**
```javascript
// Servers are loaded from multiple scopes:
1. Local scope (current directory .claude/settings.local.json)
2. Project scope (.claude/settings.json)
3. User scope (~/.claude/settings.json)
4. Dynamic scope (plugins, Chrome integration)
```

**Configuration Structure:**
```javascript
{
  type: "stdio" | "http" | "sse",
  command?: string,      // for stdio
  args?: string[],       // for stdio
  env?: Record<string, string>,  // for stdio
  url?: string,          // for http/sse
  headers?: Record<string, string>,  // for http
  scope: "dynamic"       // for dynamically added servers
}
```

### MCP Tool Management

**MCPSearch Tool** - BLOCKING REQUIREMENT for MCP tool discovery:
```javascript
// Query modes:
1. Direct selection: "select:mcp__slack__read_channel"
   - Returns just that tool if it exists

2. Keyword search: "list directory", "read file", "slack message"
   - Returns up to 5 matching tools ranked by relevance
```

**Deferred Loading:**
- MCP tools are NOT loaded by default
- Must be explicitly discovered via MCPSearch before use
- Calling MCP tool without loading will fail

**Tool Naming Convention:**
```
mcp__<server_name>__<tool_name>
```

Examples:
- `mcp__filesystem__list_directory`
- `mcp__slack__read_channel`
- `mcp__claude-in-chrome__tabs_context_mcp`

### MCP Resource System

```javascript
// List resources from all servers or specific server
listMcpResources()
listMcpResources({ server: "myserver" })

// Read a specific resource
readMcpResource({ server: "myserver", uri: "my-resource-uri" })
```

### MCP CLI Commands

```bash
# Add HTTP server
claude mcp add --transport http sentry https://mcp.sentry.dev/mcp

# Add HTTP with headers
claude mcp add --transport http corridor https://app.corridor.dev/api/mcp --header "Authorization: Bearer ..."

# Add stdio with environment variables
claude mcp add -e API_KEY=xxx my-server -- npx my-mcp-server

# Add SSE server
claude mcp add --transport sse myserver https://example.com/sse

# Remove server (with scope)
claude mcp remove "server-name" -s <scope>  # local, project, user

# List servers (with health check)
claude mcp list
```

### Chrome Integration MCP

**Special Setup:**
```javascript
// Chrome integration provides MCP tools through native messaging
// Must be loaded via MCPSearch first:
MCPSearch("select:mcp__claude-in-chrome__tabs_context_mcp")
mcp__claude-in-chrome__tabs_context_mcp()
```

---

## Phase 4: Plugin System Architecture - COMPLETED ✓

### Plugin Discovery and Loading

**Plugin Directory Structure:**
- Plugins discovered in `.claude-plugin` directories
- Manifest files: `plugin.json` or `marketplace.json`
- When both exist, `marketplace.json` takes precedence

**Discovery Methods:**
1. **Local Plugins** - Auto-discovered in project directories
2. **Marketplace Plugins** - Installed via `/plugin install` command
3. **Custom Plugin Directory** - Via `--plugin-dir` flag

### Plugin Manifest Schema

**Required Fields:**
- `name` - Plugin identifier
- `version` - Semantic version
- `description` - Plugin description

**Optional Fields:**
- `displayName` - Human-readable name
- `author` - Plugin author
- `license` - License type
- `homepage` - URL to homepage
- `repository` - Repository URL
- `keywords` - Search keywords
- `category` - Plugin category
- `icon` / `iconPath` - Plugin icon (SVG)

**Plugin Components:**
- `commands[]` - Slash commands
- `agents[]` - Subagent definitions
- `skills[]` - Skill definitions
- `hooks[]` - Hook definitions
- `mcpServers` - MCP server configurations

### Plugin Lifecycle

```javascript
1. Discovery → Scan for .claude-plugin directories
2. Manifest Parse → Read plugin.json or marketplace.json
3. Validation → Check manifest structure and required fields
4. Component Registration → Register commands, agents, skills, hooks
5. Initialization → Execute startup hooks
6. Ready → Plugin available for use
```

### Plugin Commands

**Core Plugin Management:**
```bash
# Validate plugin manifest
/plugin validate .claude-plugin/plugin.json
/plugin validate /path/to/plugin-directory
/plugin validate .

# Manage marketplace sources
/plugin marketplace add anthropics/claude-code

# Install plugins
/plugin install frontend-design@claude-code-plugins

# List installed plugins
/plugin list

# Uninstall plugins
/plugin uninstall <plugin>
```

### Plugin Validation

**Validation Output:**
```
Validating {fileType} manifest: {filePath}
✓ Found X error(s):
  pointer {path}: {message}
⚠ Found X warning(s):
  pointer {path}: {message}
✓ Validation passed (with warnings|)
✗ Validation failed
```

**Exit Codes:**
- `0` - Success (with or without warnings)
- Non-zero - Validation failed

### Marketplace Integration

**Features:**
- GitHub repository-based plugins
- Format: `org/repo` or `plugin@org`
- Automatic discovery and installation
- Network error handling for downloads

**Error Handling:**
- Network timeouts
- HTTP errors (404, 403, etc.)
- Authentication failures
- Clone failures

---

## Extraction Scripts - COMPLETED ✓

### Created Scripts (in `/Volumes/T9/npm/claude-code/analysis/`)

| Script | Purpose | Output |
|--------|---------|--------|
| `extract-strings.js` | Extract string literals | `extracted-strings.json` |
| `find-patterns.js` | Search for regex patterns | `pattern-matches.json` |
| `analyze-functions.js` | Function analysis & call graph | `function-analysis.json`, `call-graph.json` |
| `extract-config.js` | Configuration extraction | `configuration-extract.json` |
| `extract-tools.js` | Tool registry extraction | `tool-registry.json` |

### Extraction Results Summary

**String Extraction:**
- URLs: 268
- Error messages: 1,434
- Constants: 114
- File references: 21
- Command names: 66
- Other strings: 1,000
- **Total: 2,903 strings**

**Configuration Extraction:**
- Environment variables: 395
- Config files: 42
- CLI flags: 609
- Config paths: 16

**Tool Registry:**
- Total tools: 553
- MCP tools: 17
- Builtin tools: 1
- Filesystem tools: 1
- Other: 534

**Key Environment Variables Found:**
```
ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN, ANTHROPIC_BASE_URL
ANTHROPIC_BEDROCK_BASE_URL, ANTHROPIC_BETAS
CLAUDE_CODE_OTEL_SHUTDOWN_TIMEOUT_MS
CLAUDE_CODE_ENABLE_TELEMETRY
CLAUDE_CODE_DISABLE_BACKGROUND_TASKS
DEBUG, DEV
```

**Key Config Files Found:**
```
.claude/settings.json, .claude/settings.local.json
.claude-plugin/plugin.json, .claude-plugin/marketplace.json
.mcp.json
.github/workflows/claude-code-review.yml
.github/workflows/claude.yml
```

---

## Architecture Insights

### Key Architectural Patterns

1. **Deferred Loading** - MCP tools loaded on-demand via MCPSearch
2. **Multi-Scope Configuration** - Local, project, user, dynamic scopes
3. **Transport Abstraction** - Unified stdio/HTTP/SSE support
4. **Plugin Integration** - Dynamic MCP servers via plugins
5. **Event-Driven Hooks** - 11 lifecycle events for extensibility

### Extension Points

| Extension Type | Description | Example |
|---------------|-------------|---------|
| **Skills** | Simple parameterized behaviors | `superpowers:using-superpowers` |
| **Plugins** | Full-featured extensions | Commands, agents, skills, hooks, MCP |
| **Agents** | Specialized sub-agents | file-search, learning, code |
| **Hooks** | Event-driven customization | PreToolUse, SessionStart |
| **MCP** | External tool integration | filesystem, slack, chrome |

---

## Next Steps

1. **Phase 3.1** - WebAssembly disassembly (optional)
2. **Phase 3.2** - Native binary analysis (optional)
3. **Create test plugin** - Validate plugin system
4. **Test MCP server** - Validate MCP integration
5. **Documentation** - Build comprehensive architecture docs

---

## Notes

- Source code is NOT included in the npm package
- The actual development repository is private to Anthropic
- The bundle header states: "Want to see the unminified source? We're hiring!"
- Direct npm publishing is blocked (requires `AUTHORIZED` env var)
- All analysis must be done through reverse engineering the compiled bundle
