#!/usr/bin/env node

/**
 * Pattern Finder - Searches for regex patterns in cli.js
 * Usage: node analysis/find-patterns.js [pattern1] [pattern2] ...
 * If no patterns provided, uses default patterns
 */

const fs = require('fs');
const path = require('path');

const CLI_PATH = path.join(__dirname, '../node_modules/.pnpm/@anthropic-ai+claude-code@2.1.5/node_modules/@anthropic-ai/claude-code/cli.js');
const OUTPUT_DIR = __dirname;
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'pattern-matches.json');

// Default patterns to search for
const DEFAULT_PATTERNS = [
  { name: 'api_keys', pattern: /(?:api[_-]?key|apikey|api_key)["'`\s]*[:=]["'`\s]*([a-zA-Z0-9\-_]+)/gi },
  { name: 'environment_vars', pattern: /process\.env\.([A-Z_][A-Z0-9_]*)/g },
  { name: 'file_paths', pattern: /['"`]([\/~][^\s"'`]{5,})['"`]/g },
  { name: 'function_calls', pattern: /([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(/g },
  { name: 'class_definitions', pattern: /class\s+([A-Z][a-zA-Z0-9_]*)/g },
  { name: 'imports', pattern: /import\s+.*?from\s+['"`]([^'"`]+)['"`]/g },
  { name: 'exports', pattern: /export\s+(?:default\s+)?(?:class|const|function|async\s+function)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/g },
  { name: 'tool_definitions', pattern: /(?:name|tool|method)["'`\s]*[:=]["'`\s]*['"`]([a-zA-Z_][a-zA-Z0-9_]*)['"`]/gi }
];

console.log('🔍 Searching for patterns in CLI bundle...\n');

async function searchPatterns(patterns) {
  const startTime = Date.now();

  console.log(`📁 Reading: ${CLI_PATH}`);
  const content = fs.readFileSync(CLI_PATH, 'utf8');
  const lines = content.split('\n');

  const results = {
    metadata: {
      timestamp: new Date().toISOString(),
      sourceFile: CLI_PATH,
      totalLines: lines.length,
      fileSizeBytes: content.length,
      patternsSearched: patterns.length,
      searchTimeMs: 0
    },
    matches: {}
  };

  console.log(`\n🔎 Searching ${patterns.length} pattern(s)...\n`);

  for (const patternDef of patterns) {
    console.log(`   Searching: ${patternDef.name}...`);
    const patternMatches = [];
    let matchCount = 0;

    // Search line by line for better context
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      patternDef.pattern.lastIndex = 0; // Reset regex

      let match;
      while ((match = patternDef.pattern.exec(line)) !== null) {
        matchCount++;

        // Get context (surrounding lines)
        const contextStart = Math.max(0, i - 2);
        const contextEnd = Math.min(lines.length - 1, i + 2);

        patternMatches.push({
          lineNumber: i + 1,
          match: match[1] || match[0],
          fullMatch: match[0],
          column: match.index + 1,
          context: {
            before: lines.slice(contextStart, i).join('\n'),
            line: line,
            after: lines.slice(i + 1, contextEnd + 1).join('\n')
          }
        });

        // Limit matches per pattern to avoid huge output
        if (matchCount >= 500) {
          console.log(`      ⚠️  Limited to first 500 matches`);
          break;
        }
      }

      if (matchCount >= 500) break;
    }

    results.matches[patternDef.name] = {
      pattern: patternDef.pattern.toString(),
      totalMatches: matchCount,
      matches: patternMatches
    };

    console.log(`      Found ${matchCount.toLocaleString()} match(es)`);
  }

  results.metadata.searchTimeMs = Date.now() - startTime;

  // Write output
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(results, null, 2));

  console.log(`\n✅ Search complete!`);
  console.log(`⏱️  Time taken: ${results.metadata.searchTimeMs}ms`);
  console.log(`📁 Results saved to: ${OUTPUT_FILE}\n`);

  // Print summary
  console.log('📊 Summary:');
  Object.entries(results.matches).forEach(([name, data]) => {
    console.log(`   ${name.padEnd(25)}: ${data.totalMatches.toLocaleString()} matches`);
  });
  console.log('');
}

// Main execution
(async () => {
  try {
    let patterns = DEFAULT_PATTERNS;

    // Allow custom patterns from command line
    if (process.argv.length > 2) {
      console.log('📝 Using custom patterns from command line\n');
      patterns = process.argv.slice(2).map((arg, idx) => ({
        name: `custom_pattern_${idx + 1}`,
        pattern: new RegExp(arg, 'gi')
      }));
    } else {
      console.log('📝 Using default patterns\n');
    }

    await searchPatterns(patterns);

  } catch (error) {
    console.error('❌ Error during search:', error.message);
    if (error.message.includes('Invalid regular expression')) {
      console.error('\n💡 Tip: Make sure your regex patterns are properly escaped');
    }
    process.exit(1);
  }
})();
