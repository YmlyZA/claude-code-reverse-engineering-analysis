#!/usr/bin/env node

/**
 * String Extractor - Extracts and categorizes string literals from cli.js
 * Usage: node analysis/extract-strings.js
 */

const fs = require('fs');
const path = require('path');

const CLI_PATH = path.join(__dirname, '../node_modules/.pnpm/@anthropic-ai+claude-code@2.1.5/node_modules/@anthropic-ai/claude-code/cli.js');
const OUTPUT_DIR = __dirname;
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'extracted-strings.json');

console.log('🔍 Extracting strings from CLI bundle...');
console.log(`📁 Source: ${CLI_PATH}`);
console.log(`📊 Output: ${OUTPUT_FILE}\n`);

try {
  const startTime = Date.now();
  const content = fs.readFileSync(CLI_PATH, 'utf8');
  const fileLines = content.split('\n');

  const results = {
    metadata: {
      timestamp: new Date().toISOString(),
      sourceFile: CLI_PATH,
      totalLines: fileLines.length,
      fileSizeBytes: content.length,
      extractionTimeMs: 0
    },
    categories: {
      urls: [],
      errorMessages: [],
      constants: [],
      fileReferences: [],
      commandNames: [],
      otherStrings: []
    },
    statistics: {
      totalStrings: 0,
      uniqueStrings: 0,
      categoryCounts: {}
    }
  };

  // Regex patterns for different string types
  const patterns = {
    urls: /https?:\/\/[^\s"'`<>{}|\\^`\[\]]+/g,
    errorMessages: /(?:throw\s+(?:new\s+)?Error|console\.(?:error|warn))\s*\(\s*['"`]([^'"`]+)['"`]/gi,
    constants: /(?:const|let|var)\s+([A-Z_][A-Z0-9_]*)\s*=\s*['"`]([^'"`]+)['"`]/g,
    fileReferences: /['"`](\.[\/\.][^'"`]*\.(?:js|ts|json|wasm|md|txt))['"`]/g,
    commandNames: /['"`](?:\/[a-z][a-z0-9-]*)['"`]/gi
  };

  // Extract URLs
  const urlMatches = content.match(patterns.urls) || [];
  results.categories.urls = [...new Set(urlMatches)].sort();

  // Extract error messages
  let errorMatch;
  const errorMessages = new Set();
  const errorRegex = /(?:throw\s+(?:new\s+)?Error|console\.(?:error|warn))\s*\(\s*['"`]([^'"`]{5,})['"`]/gi;
  while ((errorMatch = errorRegex.exec(content)) !== null) {
    errorMessages.add(errorMatch[1].trim());
  }
  results.categories.errorMessages = Array.from(errorMessages).sort();

  // Extract constants
  let constMatch;
  const constants = new Map();
  const constRegex = /(?:const|let|var)\s+([A-Z_][A-Z0-9_]*)\s*=\s*['"`]([^'"`]+)['"`]/g;
  while ((constMatch = constRegex.exec(content)) !== null) {
    constants.set(constMatch[1], constMatch[2]);
  }
  results.categories.constants = Array.from(constants.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => a.name.localeCompare(b.name));

  // Extract file references
  const fileMatches = content.match(patterns.fileReferences) || [];
  results.categories.fileReferences = [...new Set(fileMatches)].sort();

  // Extract command names
  const commandMatches = content.match(patterns.commandNames) || [];
  results.categories.commandNames = [...new Set(commandMatches)]
    .map(cmd => cmd.replace(/[`'"]/g, ''))
    .sort();

  // Find other interesting strings (length > 15, likely important)
  const otherStrings = new Set();
  const stringRegex = /['"`]([a-zA-Z0-9_\-\/\.\:@]{15,})['"`]/g;
  let stringMatch;
  while ((stringMatch = stringRegex.exec(content)) !== null) {
    const str = stringMatch[1];
    if (!str.includes('http') && !str.includes('.') && /[a-zA-Z]/.test(str)) {
      otherStrings.add(str);
    }
  }
  results.categories.otherStrings = Array.from(otherStrings).sort().slice(0, 1000);

  // Calculate statistics
  results.statistics.totalStrings =
    results.categories.urls.length +
    results.categories.errorMessages.length +
    results.categories.constants.length +
    results.categories.fileReferences.length +
    results.categories.commandNames.length +
    results.categories.otherStrings.length;

  results.statistics.uniqueStrings = results.statistics.totalStrings;

  results.statistics.categoryCounts = {
    urls: results.categories.urls.length,
    errorMessages: results.categories.errorMessages.length,
    constants: results.categories.constants.length,
    fileReferences: results.categories.fileReferences.length,
    commandNames: results.categories.commandNames.length,
    otherStrings: results.categories.otherStrings.length
  };

  results.metadata.extractionTimeMs = Date.now() - startTime;

  // Write output
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(results, null, 2));

  console.log('✅ Extraction complete!\n');
  console.log('📊 Statistics:');
  Object.entries(results.statistics.categoryCounts).forEach(([cat, count]) => {
    console.log(`   ${cat.padEnd(20)}: ${count.toLocaleString()}`);
  });
  console.log(`   ${'Total'.padEnd(20)}: ${results.statistics.totalStrings.toLocaleString()}`);
  console.log(`\n⏱️  Time taken: ${results.metadata.extractionTimeMs}ms`);
  console.log(`📁 Results saved to: ${OUTPUT_FILE}\n`);

} catch (error) {
  console.error('❌ Error during extraction:', error.message);
  process.exit(1);
}
