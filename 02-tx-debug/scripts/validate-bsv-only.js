#!/usr/bin/env node

/**
 * BSV-Only Validation Script
 *
 * Ensures that no BTC-specific libraries or serialization methods are used.
 * This script will fail if bitcoinjs-lib or BIP143/341 serialization is detected.
 */

const fs = require("fs");
const path = require("path");

const FORBIDDEN_IMPORTS = [
  "bitcoinjs-lib",
  "bitcoin-core",
  "bcoin",
  "bitcore-lib",
  "tiny-secp256k1",
];

// Detect explicit import/require of forbidden libs (case-insensitive).
const FORBIDDEN_IMPORT_REGEXES = [
  /require\s*\(\s*["']bitcoinjs-lib["']\s*\)/i,
  /import\s+.*from\s*["']bitcoinjs-lib["']/i,
  /require\s*\(\s*["']bitcoin-core["']\s*\)/i,
  /import\s+.*from\s*["']bitcoin-core["']/i,
  /require\s*\(\s*["']bcoin["']\s*\)/i,
  /import\s+.*from\s*["']bcoin["']/i,
  /require\s*\(\s*["']bitcore-lib["']\s*\)/i,
  /import\s+.*from\s*["']bitcore-lib["']/i,
  /require\s*\(\s*["']tiny-secp256k1["']\s*\)/i,
  /import\s+.*from\s*["']tiny-secp256k1["']/i,
];

// Detect BTC-only features usage (not comments): keywords like BIP143/BIP341/segwit/taproot.
// We still look for them but after stripping comments to avoid false positives.
const FORBIDDEN_FEATURE_REGEXES = [/BIP143/i, /BIP341/i, /segwit/i, /witness/i, /taproot/i];

// Required library usage — check without global stateful flags.
const REQUIRED_BSV_REGEX = /@bsv\/sdk/i;

// Basic JS/TS comment stripper (best-effort): removes // line comments and /* */ blocks.
function stripComments(source) {
  // Remove block comments
  let s = source.replace(/\/\*[\s\S]*?\*\//g, "");
  // Remove line comments
  s = s.replace(/(^|\s)\/\/.*$/gm, "");
  return s;
}

function scanFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return { valid: true, issues: [] };
  }

  const raw = fs.readFileSync(filePath, "utf8");
  const content = stripComments(raw);
  const issues = [];

  // Check for forbidden imports via require/import
  FORBIDDEN_IMPORT_REGEXES.forEach((regex) => {
    if (regex.test(content)) {
      issues.push(`Forbidden import detected: ${regex.source}`);
    }
  });

  // Check for forbidden BTC-only features
  FORBIDDEN_FEATURE_REGEXES.forEach((regex) => {
    if (regex.test(content)) {
      issues.push(`Forbidden pattern detected: ${regex.source}`);
    }
  });

  // Check for required BSV SDK usage
  const hasBsvSdk = REQUIRED_BSV_REGEX.test(content);
  if (!hasBsvSdk && content.trim().length > 0) {
    issues.push(
      "Missing required @bsv/sdk import - BSV-only implementation required"
    );
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

function scanDirectory(dirPath) {
  const results = [];

  function scanRecursive(currentPath) {
    const items = fs.readdirSync(currentPath);

    items.forEach((item) => {
      const itemPath = path.join(currentPath, item);
      const stat = fs.statSync(itemPath);

      if (
        stat.isDirectory() &&
        !item.startsWith(".") &&
        item !== "node_modules"
      ) {
        scanRecursive(itemPath);
      } else if (
        stat.isFile() &&
        (item.endsWith(".js") || item.endsWith(".ts"))
      ) {
        // Skip this validator and tests/scripts outside starter
        const rel = path.relative(path.join(__dirname, ".."), itemPath);
        // Only scan starter directory for task code under validation
        if (!rel.startsWith("starter")) {
          return;
        }
        // Skip this file explicitly
        if (itemPath === __filename) {
          return;
        }
        const result = scanFile(itemPath);
        if (!result.valid) {
          results.push({
            file: itemPath,
            issues: result.issues,
          });
        }
      }
    });
  }

  scanRecursive(dirPath);
  return results;
}

function main() {
  console.log("🔍 BSV-Only Validation Check");
  console.log("===============================\n");

  const projectRoot = path.join(__dirname, "..");
  const results = scanDirectory(projectRoot);

  if (results.length === 0) {
    console.log("✅ All files pass BSV-only validation!");
    console.log("   No forbidden BTC libraries or patterns detected.");
    process.exit(0);
  } else {
    console.log("❌ BSV-only validation failed!");
    console.log("   The following issues were detected:\n");

    results.forEach((result) => {
      console.log(`📄 ${result.file}`);
      result.issues.forEach((issue) => {
        console.log(`   ⚠️  ${issue}`);
      });
      console.log();
    });

    console.log(
      "🚨 IMPORTANT: This task must use Bitcoin SV (BSV) rules only."
    );
    console.log("   BTC libraries like bitcoinjs-lib are forbidden.");
    console.log("   Use @bsv/sdk for all transaction operations.");

    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { scanFile, scanDirectory };
