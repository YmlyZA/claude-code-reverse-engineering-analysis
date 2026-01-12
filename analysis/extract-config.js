#!/usr/bin/env node

/**
 * Configuration Extractor - Finds config files, env vars, and config paths
 * Usage: node analysis/extract-config.js
 */

const fs = require('fs');
const path = require('path');

const CLI_PATH = path.join(__dirname, '../node_modules/.pnpm/@anthropic-ai+claude-code@2.1.5/node_modules/@anthropic-ai/claude-code/cli.js');
const OUTPUT_DIR = __dirname;
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'configuration-extract.json');

console.log('🔍 Extracting configuration from CLI bundle...\n');

try {
  const startTime = Date.now();
  console.log(`📁 Reading: ${CLI_PATH}`);
  const content = fs.readFileSync(CLI_PATH, 'utf8');

  const results = {
    metadata: {
      timestamp: new Date().toISOString(),
      sourceFile: CLI_PATH,
      fileSizeBytes: content.length,
      extractionTimeMs: 0
    },
    configuration: {
      environmentVariables: [],
      configFiles: [],
      configKeys: [],
      configPaths: [],
      cliFlags: [],
      settings: []
    },
    statistics: {
      totalEnvVars: 0,
      totalConfigFiles: 0,
      totalConfigKeys: 0,
      totalCliFlags: 0
    }
  };

  // Extract environment variables
  console.log('🔍 Searching for environment variables...');
  const envVarRegex = /process\.env\.([A-Z_][A-Z0-9_]*)/g;
  const envVars = new Set();
  let match;
  while ((match = envVarRegex.exec(content)) !== null) {
    envVars.add(match[1]);
  }
  results.configuration.environmentVariables = Array.from(envVars).sort();
  results.statistics.totalEnvVars = envVars.size;

  // Extract config file references
  console.log('🔍 Searching for config file references...');
  const configFilePatterns = [
    /['"`]([\/\w\-\.]+\.(?:json|yaml|yml|toml|ini|conf|config))['"`]/gi,
    /['"`](?:\.\/|\.\.\/)[\w\-\/]+\.(?:json|yaml|yml|toml|ini|conf|config)['"`]/gi,
    /['"`][\w\-]+\.rc['"`]/gi,
    /['"`]\.[\w\-]+\/[\w\-]+['"`]/gi
  ];

  const configFiles = new Set();
  configFilePatterns.forEach(pattern => {
    while ((match = pattern.exec(content)) !== null) {
      configFiles.add(match[1]);
    }
  });
  results.configuration.configFiles = Array.from(configFiles).sort();
  results.statistics.totalConfigFiles = configFiles.size;

  // Extract config keys (common patterns)
  console.log('🔍 Searching for configuration keys...');
  const configKeyPatterns = [
    /(?:config|settings|options)\s*[\[\.]?['"`]([a-z][a-z0-9_\-]*)['"`]/gi,
    /['"`](?:api[_-]?key|token|endpoint|url|host|port)['"`]\s*:/gi,
    /['"`](?:timeout|retries|verbose|debug|log[_-]?level)['"`]\s*:/gi
  ];

  const configKeys = new Set();
  configKeyPatterns.forEach(pattern => {
    while ((match = pattern.exec(content)) !== null) {
      if (match[1]) {
        configKeys.add(match[1]);
      }
    }
  });
  results.configuration.configKeys = Array.from(configKeys).sort();
  results.statistics.totalConfigKeys = configKeys.size;

  // Extract config paths (nested object paths)
  console.log('🔍 Searching for configuration paths...');
  const configPathRegex = /(?:config|settings|options)(?:\.|\[['"`])([\w\.]+)['"`]?\]/g;
  const configPaths = new Set();
  while ((match = configPathRegex.exec(content)) !== null) {
    configPaths.add(match[1]);
  }
  results.configuration.configPaths = Array.from(configPaths).sort();

  // Extract CLI flags
  console.log('🔍 Searching for CLI flags...');
  const cliFlagPatterns = [
    /['"`]--([a-z][a-z0-9\-]*)['"`]/gi,
    /['"`](-[a-z])['"`]/gi,
    /commander\s*\.\s*(?:option|flag)\s*\(\s*['"`](-[a-z]|--[a-z][a-z0-9\-]*)/gi,
    /yargs\s*\.\s*(?:option|alias)\s*\(\s*['"`](-[a-z]|--[a-z][a-z0-9\-]*)/gi
  ];

  const cliFlags = new Set();
  cliFlagPatterns.forEach(pattern => {
    while ((match = pattern.exec(content)) !== null) {
      cliFlags.add(match[1]);
    }
  });
  results.configuration.cliFlags = Array.from(cliFlags).sort();
  results.statistics.totalCliFlags = cliFlags.size;

  // Extract specific settings (key-value pairs)
  console.log('🔍 Searching for setting definitions...');
  const settingsPatterns = [
    /(?:defaultSettings|defaults|configuration)\s*=\s*{([^}]+)}/g,
    /['"`](?:enable|disable|allow|deny)[A-Z][a-zA-Z]+['"`]\s*:/g
  ];

  const settings = [];
  settingsPatterns.forEach(pattern => {
    while ((match = pattern.exec(content)) !== null) {
      if (match[1] || match[0]) {
        settings.push({
          raw: match[0],
          excerpt: match[0].substring(0, 200)
        });
      }
    }
  });
  results.configuration.settings = settings.slice(0, 100); // Limit output

  results.metadata.extractionTimeMs = Date.now() - startTime;

  // Write output
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(results, null, 2));

  console.log('\n✅ Extraction complete!\n');
  console.log('📊 Statistics:');
  console.log(`   Environment Variables  : ${results.statistics.totalEnvVars}`);
  console.log(`   Config Files          : ${results.statistics.totalConfigFiles}`);
  console.log(`   Config Keys           : ${results.statistics.totalConfigKeys}`);
  console.log(`   CLI Flags             : ${results.statistics.totalCliFlags}`);
  console.log(`   Config Paths          : ${results.configuration.configPaths.length}`);
  console.log(`   Settings Found        : ${results.configuration.settings.length}`);
  console.log(`\n⏱️  Time taken: ${results.metadata.extractionTimeMs}ms`);
  console.log(`📁 Results saved to: ${OUTPUT_FILE}\n`);

  // Show sample findings
  console.log('🔍 Sample Environment Variables:');
  results.configuration.environmentVariables.slice(0, 10).forEach(env => {
    console.log(`   - ${env}`);
  });
  if (results.configuration.environmentVariables.length > 10) {
    console.log(`   ... and ${results.configuration.environmentVariables.length - 10} more`);
  }

  console.log('\n🔍 Sample Config Files:');
  results.configuration.configFiles.slice(0, 10).forEach(file => {
    console.log(`   - ${file}`);
  });
  if (results.configuration.configFiles.length > 10) {
    console.log(`   ... and ${results.configuration.configFiles.length - 10} more`);
  }
  console.log('');

} catch (error) {
  console.error('❌ Error during extraction:', error.message);
  process.exit(1);
}
