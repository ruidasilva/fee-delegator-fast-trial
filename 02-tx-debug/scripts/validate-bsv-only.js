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

const FORBIDDEN_PATTERNS = [
  /BIP143/gi,
  /BIP341/gi,
  /segwit/gi,
  /witness/gi,
  /taproot/gi,
  /require\s*\(\s*['"`]bitcoinjs-lib['"`]\s*\)/gi,
  /import.*from\s*['"`]bitcoinjs-lib['"`]/gi,
];

const REQUIRED_PATTERNS = [/@bsv\/sdk/gi];

function scanFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return { valid: true, issues: [] };
  }

  const content = fs.readFileSync(filePath, "utf8");
  const issues = [];

  // Check for forbidden imports
  FORBIDDEN_IMPORTS.forEach((forbidden) => {
    if (content.includes(forbidden)) {
      issues.push(`Forbidden import detected: ${forbidden}`);
    }
  });

  // Check for forbidden patterns
  FORBIDDEN_PATTERNS.forEach((pattern) => {
    const matches = content.match(pattern);
    if (matches) {
      issues.push(`Forbidden pattern detected: ${matches[0]}`);
    }
  });

  // Check for required BSV SDK usage
  const hasBsvSdk = REQUIRED_PATTERNS.some((pattern) => pattern.test(content));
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
