#!/usr/bin/env node

/**
 * Tool Registry Extractor - Extracts tool definitions and schemas
 * Usage: node analysis/extract-tools.js
 */

const fs = require('fs');
const path = require('path');

const CLI_PATH = path.join(__dirname, '../node_modules/.pnpm/@anthropic-ai+claude-code@2.1.5/node_modules/@anthropic-ai/claude-code/cli.js');
const SDK_TYPES_PATH = path.join(__dirname, '../node_modules/.pnpm/@anthropic-ai+claude-code@2.1.5/node_modules/@anthropic-ai/claude-code/sdk-tools.d.ts');
const OUTPUT_DIR = __dirname;
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'tool-registry.json');

console.log('🔍 Extracting tool definitions from CLI bundle...\n');

try {
  const startTime = Date.now();
  console.log(`📁 Reading: ${CLI_PATH}`);
  const cliContent = fs.readFileSync(CLI_PATH, 'utf8');

  const results = {
    metadata: {
      timestamp: new Date().toISOString(),
      sourceFile: CLI_PATH,
      sdkTypesFile: SDK_TYPES_PATH,
      extractionTimeMs: 0
    },
    tools: [],
    permissions: [],
    schemas: {
      inputSchemas: {},
      outputSchemas: {}
    },
    statistics: {
      totalTools: 0,
      toolsByCategory: {},
      toolsRequiringPermissions: 0
    }
  };

  // Extract tool definitions
  console.log('🔍 Searching for tool definitions...');

  // Pattern 1: Tool objects with name, description, inputSchema
  const toolPattern1 = /{[^}]*name\s*:\s*['"`]([a-zA-Z_][a-zA-Z0-9_]*)['"`][^}]*description\s*:\s*['"`]([^'"`]+)['"`][^}]*inputSchema\s*:\s*({[^}]*})/g;

  // Pattern 2: Tool registration calls
  const toolPattern2 = /(?:registerTool|defineTool|addTool)\s*\(\s*['"`]([a-zA-Z_][a-zA-Z0-9_]*)['"`]\s*,\s*{([^}]+)}/g;

  // Pattern 3: MCP tool definitions
  const toolPattern3 = /mcpTool\s*\(\s*['"`]([a-zA-Z_][a-zA-Z0-9_]*)['"`]/g;

  const toolNames = new Set();
  const toolsMap = new Map();

  let match;
  let toolCount = 0;

  // Search for all tool name patterns
  const namePatterns = [
    /name\s*:\s*['"`]([a-zA-Z_][a-zA-Z0-9_]*)['"`]/g,
    /tool\s*:\s*['"`]([a-zA-Z_][a-zA-Z0-9_]*)['"`]/g,
    /['"`]tool[_-]?name['"`]\s*:\s*['"`]([a-zA-Z_][a-zA-Z0-9_]*)['"`]/g,
    /Skill\s*\(\s*['"`]([a-zA-Z_][a-zA-Z0-9_\-]+)['"`]/g
  ];

  namePatterns.forEach(pattern => {
    pattern.lastIndex = 0;
    while ((match = pattern.exec(cliContent)) !== null) {
      const toolName = match[1];
      if (toolName.length > 2 && toolName.length < 100 && !toolNames.has(toolName)) {
        toolNames.add(toolName);

        // Try to find description and schema near this match
        const before = cliContent.substring(Math.max(0, match.index - 500), match.index);
        const after = cliContent.substring(match.index, Math.min(cliContent.length, match.index + 2000));

        const descMatch = after.match(/description\s*:\s*['"`]([^'"`]{10,})['"`]/i);
        const schemaMatch = after.match(/inputSchema\s*:\s*({[^}]*})/i);
        const permissionMatch = after.match(/permission[s]?\s*:\s*['"`]([^'"`]+)['"`]/i);

        toolsMap.set(toolName, {
          name: toolName,
          description: descMatch ? descMatch[1].substring(0, 200) : '',
          hasInputSchema: !!schemaMatch,
          inputSchema: schemaMatch ? schemaMatch[1].substring(0, 500) : '',
          requiresPermission: !!permissionMatch,
          permission: permissionMatch ? permissionMatch[1] : undefined,
          context: after.substring(0, 300).replace(/\s+/g, ' ')
        });
      }
    }
  });

  results.tools = Array.from(toolsMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  results.statistics.totalTools = results.tools.length;

  // Categorize tools by naming patterns
  console.log('📊 Categorizing tools...');
  results.statistics.toolsByCategory = {
    builtin: results.tools.filter(t =>
      ['Bash', 'Read', 'Write', 'Glob', 'Grep', 'Edit'].includes(t.name)
    ).length,
    skills: results.tools.filter(t => t.name.includes(':')).length,
    mcp: results.tools.filter(t =>
      t.name.startsWith('mcp__') || t.context.includes('mcp')
    ).length,
    browser: results.tools.filter(t =>
      t.name.includes('browser') || t.context.includes('playwright')
    ).length,
    filesystem: results.tools.filter(t =>
      ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Bash'].includes(t.name)
    ).length,
    other: 0
  };

  results.statistics.toolsByCategory.other =
    results.statistics.totalTools -
    Object.values(results.statistics.toolsByCategory).reduce((a, b) => a + b, 0);

  // Extract permission requirements
  console.log('🔍 Extracting permission requirements...');
  const permissionPatterns = [
    /permission[s]?\s*[:=]\s*['"`]([^'"`]+)['"`]/gi,
    /allow\s*[:=]\s*\[([^\]]+)\]/gi,
    /Skill\s*\(\s*['"`]([^'"`]+)['"`]/gi
  ];

  const permissions = new Set();
  permissionPatterns.forEach(pattern => {
    pattern.lastIndex = 0;
    while ((match = pattern.exec(cliContent)) !== null) {
      const perm = match[1] || match[0];
      if (perm.length > 3 && perm.length < 200) {
        permissions.add(perm.replace(/[\[\]'"]/g, '').trim());
      }
    }
  });
  results.permissions = Array.from(permissions).sort();
  results.statistics.toolsRequiringPermissions = results.tools.filter(t => t.requiresPermission).length;

  // Try to read SDK types for additional schema info
  console.log('📁 Reading SDK type definitions...');
  try {
    if (fs.existsSync(SDK_TYPES_PATH)) {
      const sdkContent = fs.readFileSync(SDK_TYPES_PATH, 'utf8');

      // Extract interface definitions for tools
      const interfacePattern = /interface\s+(\w+Tool)\s*{([^}]+)}/g;
      while ((match = interfacePattern.exec(sdkContent)) !== null) {
        const toolName = match[1].replace('Tool', '');
        const schemaContent = match[2];

        if (!results.tools.find(t => t.name === toolName)) {
          results.tools.push({
            name: toolName,
            description: '',
            fromSdkTypes: true,
            schema: schemaContent.substring(0, 500)
          });
        }
      }
    }
  } catch (err) {
    console.log('   ⚠️  Could not read SDK types file (optional)');
  }

  results.metadata.extractionTimeMs = Date.now() - startTime;

  // Write output
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(results, null, 2));

  console.log('\n✅ Extraction complete!\n');
  console.log('📊 Statistics:');
  console.log(`   Total Tools               : ${results.statistics.totalTools}`);
  console.log(`   Requiring Permissions     : ${results.statistics.toolsRequiringPermissions}`);
  console.log(`   Unique Permissions        : ${results.permissions.length}`);
  console.log('\n   Tools by Category:');
  Object.entries(results.statistics.toolsByCategory).forEach(([cat, count]) => {
    console.log(`      ${cat.padEnd(15)}: ${count}`);
  });
  console.log(`\n⏱️  Time taken: ${results.metadata.extractionTimeMs}ms`);
  console.log(`📁 Results saved to: ${OUTPUT_FILE}\n`);

  // Show sample tools
  console.log('🔍 Sample Tools:');
  results.tools.slice(0, 15).forEach(tool => {
    const desc = tool.description ? `: ${tool.description.substring(0, 60)}...` : '';
    console.log(`   - ${tool.name}${desc}`);
  });
  if (results.tools.length > 15) {
    console.log(`   ... and ${results.tools.length - 15} more`);
  }
  console.log('');

} catch (error) {
  console.error('❌ Error during extraction:', error.message);
  process.exit(1);
}
