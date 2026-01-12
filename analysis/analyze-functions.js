#!/usr/bin/env node

/**
 * Function Analyzer - Extracts functions and builds call graph
 * Usage: node analysis/analyze-functions.js
 */

const fs = require('fs');
const path = require('path');

const CLI_PATH = path.join(__dirname, '../node_modules/.pnpm/@anthropic-ai+claude-code@2.1.5/node_modules/@anthropic-ai/claude-code/cli.js');
const OUTPUT_DIR = __dirname;
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'function-analysis.json');
const CALL_GRAPH_FILE = path.join(OUTPUT_DIR, 'call-graph.json');

console.log('🔍 Analyzing functions in CLI bundle...\n');

try {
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
      analysisTimeMs: 0
    },
    functions: [],
    statistics: {
      totalFunctions: 0,
      anonymousFunctions: 0,
      namedFunctions: 0,
      arrowFunctions: 0,
      asyncFunctions: 0,
      averageFunctionLength: 0
    },
    callGraph: {
      nodes: [],
      edges: []
    }
  };

  // Regex patterns for function detection
  const patterns = {
    namedFunction: /(?:function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(|([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=\s*(?:async\s+)?function\s*\(|([a-zA-Z_$][a-zA-Z0-9_$]*)\s*:\s*(?:async\s+)?function\s*\()/g,
    arrowFunction: /(?:const|let|var)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=\s*(?:async\s+)?\([^)]*\)\s*=>/g,
    methodDefinition: /([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\([^)]*\)\s*{/g,
    classMethod: /(?:class\s+\w+\s*{[^}]*)?([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\([^)]*\)\s*{/g
  };

  const functionSet = new Set();
  const callRelationships = new Map();

  // Track functions per line for call graph
  const lineToFunction = new Map();

  // Extract function definitions
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNumber = i + 1;

    // Named functions: function name() {}
    let match;
    const funcRegex = /(?:function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)|(?:const|let|var)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=\s*(?:async\s+)?function)\s*\(/g;
    while ((match = funcRegex.exec(line)) !== null) {
      const funcName = match[1] || match[2];
      if (funcName && !functionSet.has(funcName)) {
        functionSet.add(funcName);
        results.functions.push({
          name: funcName,
          type: 'named',
          lineNumber,
          isAsync: line.includes('async'),
          line: line.trim().substring(0, 200)
        });
        lineToFunction.set(lineNumber, funcName);
        callRelationships.set(funcName, new Set());
      }
    }

    // Arrow functions: const name = () => {}
    const arrowRegex = /(?:const|let|var)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=\s*(?:async\s+)?\([^)]*\)\s*=>/g;
    while ((match = arrowRegex.exec(line)) !== null) {
      const funcName = match[1];
      if (funcName && !functionSet.has(funcName)) {
        functionSet.add(funcName);
        results.functions.push({
          name: funcName,
          type: 'arrow',
          lineNumber,
          isAsync: line.includes('async'),
          line: line.trim().substring(0, 200)
        });
        lineToFunction.set(lineNumber, funcName);
        callRelationships.set(funcName, new Set());
      }
    }

    // Class methods and shorthand methods
    const methodRegex = /(?:^|\s)([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\([^)]*\)\s*{/g;
    while ((match = methodRegex.exec(line)) !== null) {
      const methodName = match[1];
      // Skip common keywords
      if (!['if', 'while', 'for', 'catch', 'switch'].includes(methodName)) {
        const fullName = `method:${methodName}`;
        if (!functionSet.has(fullName)) {
          functionSet.add(fullName);
          results.functions.push({
            name: methodName,
            type: 'method',
            lineNumber,
            isAsync: line.includes('async'),
            line: line.trim().substring(0, 200)
          });
          callRelationships.set(fullName, new Set());
        }
      }
    }
  }

  // Build call graph by finding function calls
  console.log('📊 Building call graph...');
  const functionNames = Array.from(functionSet)
    .map(f => f.replace(/^method:/, ''))
    .filter(f => f.length > 2 && f.length < 50);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const currentFunc = lineToFunction.get(i + 1);

    if (currentFunc) {
      // Find function calls within this function's scope
      // Look ahead until end of function
      let braceCount = 0;
      let inFunction = false;

      for (let j = i; j < Math.min(i + 100, lines.length); j++) {
        const funcLine = lines[j];
        braceCount += (funcLine.match(/{/g) || []).length;
        braceCount -= (funcLine.match(/}/g) || []).length;

        if (j > i && inFunction && braceCount === 0) break;
        inFunction = true;

        // Find function calls
        functionNames.forEach(calledFunc => {
          const callPattern = new RegExp(`\\b${calledFunc}\\s*\\(`, 'g');
          if (callPattern.test(funcLine) && !funcLine.includes('function ')) {
            if (callRelationships.has(currentFunc)) {
              callRelationships.get(currentFunc).add(calledFunc);
            }
          }
        });
      }
    }
  }

  // Build call graph structure
  results.callGraph.nodes = Array.from(functionSet).map(funcName => ({
    id: funcName,
    name: funcName.replace(/^method:/, ''),
    type: funcName.startsWith('method:') ? 'method' : 'function'
  }));

  results.callGraph.edges = [];
  callRelationships.forEach((calledFuncs, callingFunc) => {
    calledFuncs.forEach(calledFunc => {
      results.callGraph.edges.push({
        from: callingFunc,
        to: calledFunc,
        type: 'calls'
      });
    });
  });

  // Calculate statistics
  results.statistics.totalFunctions = results.functions.length;
  results.statistics.namedFunctions = results.functions.filter(f => f.type === 'named').length;
  results.statistics.arrowFunctions = results.functions.filter(f => f.type === 'arrow').length;
  results.statistics.asyncFunctions = results.functions.filter(f => f.isAsync).length;

  results.metadata.analysisTimeMs = Date.now() - startTime;

  // Write outputs
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(results, null, 2));
  fs.writeFileSync(CALL_GRAPH_FILE, JSON.stringify(results.callGraph, null, 2));

  console.log('✅ Analysis complete!\n');
  console.log('📊 Statistics:');
  console.log(`   Total Functions       : ${results.statistics.totalFunctions.toLocaleString()}`);
  console.log(`   Named Functions       : ${results.statistics.namedFunctions.toLocaleString()}`);
  console.log(`   Arrow Functions       : ${results.statistics.arrowFunctions.toLocaleString()}`);
  console.log(`   Async Functions       : ${results.statistics.asyncFunctions.toLocaleString()}`);
  console.log(`   Call Graph Edges      : ${results.callGraph.edges.length.toLocaleString()}`);
  console.log(`\n⏱️  Time taken: ${results.metadata.analysisTimeMs}ms`);
  console.log(`📁 Results saved to:`);
  console.log(`   - ${OUTPUT_FILE}`);
  console.log(`   - ${CALL_GRAPH_FILE}\n`);

} catch (error) {
  console.error('❌ Error during analysis:', error.message);
  process.exit(1);
}
