#!/usr/bin/env node

/**
 * Generate BSV OP_RETURN fixtures for testing
 *
 * Reads JSON files in /fixtures and generates expected OP_RETURN scripts
 * using the BSV-only implementation. Outputs results to expected-scripts.json.
 *
 * ⚠️ BSV-ONLY: Uses only Node.js built-ins and our BSV implementation
 */

const fs = require("fs");
const path = require("path");
const { encodeOpReturn, decodeOpReturn } = require("../starter/index");

async function generateFixtures() {
  console.log("🏗️  Generating BSV OP_RETURN fixtures...\n");

  const fixturesDir = path.join(__dirname, "../fixtures");
  const expectedScripts = {};

  // List of fixture files to process
  const fixtureFiles = [
    "empty.json",
    "sample.json",
    "unicode-test.json",
    "large-payload.json",
  ];

  for (const filename of fixtureFiles) {
    const filepath = path.join(fixturesDir, filename);

    if (!fs.existsSync(filepath)) {
      console.warn(`⚠️  Fixture file not found: ${filename}`);
      continue;
    }

    try {
      console.log(`🔧 Processing ${filename}...`);

      // Read and parse JSON fixture
      const jsonData = JSON.parse(fs.readFileSync(filepath, "utf8"));

      // Generate OP_RETURN script
      const scriptHex = await encodeOpReturn(jsonData);

      // Verify round-trip consistency
      const decoded = await decodeOpReturn(scriptHex);
      const isConsistent = JSON.stringify(decoded) === JSON.stringify(jsonData);

      // Analyze script structure
      const scriptBuffer = Buffer.from(scriptHex, "hex");
      const analysis = analyzeScript(scriptBuffer);

      // Store results
      const fixtureKey = filename.replace(".json", "");
      expectedScripts[fixtureKey] = {
        input: jsonData,
        scriptHex: scriptHex,
        scriptLength: scriptHex.length / 2,
        roundTripConsistent: isConsistent,
        analysis: analysis,
        generatedAt: new Date().toISOString(),
      };

      console.log(`   ✅ Generated ${scriptHex.length / 2} byte script`);
      console.log(`   ✅ Round-trip consistent: ${isConsistent}`);
      console.log(`   ✅ Uses ${analysis.opcodeType} for payload\n`);
    } catch (error) {
      console.error(`   ❌ Error processing ${filename}:`, error.message);
      expectedScripts[filename.replace(".json", "")] = {
        error: error.message,
        generatedAt: new Date().toISOString(),
      };
    }
  }

  // Write expected-scripts.json
  const outputPath = path.join(fixturesDir, "expected-scripts.json");
  fs.writeFileSync(outputPath, JSON.stringify(expectedScripts, null, 2));

  console.log("✅ BSV OP_RETURN fixtures generated successfully!");
  console.log(`   📄 Output: ${outputPath}`);
  console.log(
    `   📊 Generated ${Object.keys(expectedScripts).length} fixtures`
  );

  // Summary
  const successful = Object.values(expectedScripts).filter(
    (f) => !f.error
  ).length;
  const failed = Object.values(expectedScripts).filter((f) => f.error).length;

  console.log(`   ✅ Successful: ${successful}`);
  if (failed > 0) {
    console.log(`   ❌ Failed: ${failed}`);
  }
}

/**
 * Analyze script structure to determine opcode types used
 *
 * @param {Buffer} scriptBuffer - Script buffer to analyze
 * @returns {Object} Analysis results
 */
function analyzeScript(scriptBuffer) {
  const analysis = {
    startsWithVTRIPrefix: false,
    opcodeType: "unknown",
    vtriTagFound: false,
    payloadSize: 0,
  };

  // Check if starts with OP_FALSE OP_RETURN VTRI (006a0456545249)
  const expectedPrefix = "006a0456545249";
  const actualPrefix = scriptBuffer.slice(0, 7).toString("hex");
  analysis.startsWithVTRIPrefix = actualPrefix === expectedPrefix;

  if (scriptBuffer.length < 7) {
    return analysis;
  }

  // Find VTRI tag
  const vtriHex = "56545249"; // "VTRI" in hex
  analysis.vtriTagFound = scriptBuffer.toString("hex").includes(vtriHex);

  // Analyze payload opcode (after OP_FALSE OP_RETURN PUSH4(VTRI))
  let offset = 7; // Skip OP_FALSE(1) + OP_RETURN(1) + PUSH4(1) + VTRI(4) = 7 bytes

  if (offset < scriptBuffer.length) {
    const payloadOpcode = scriptBuffer[offset];

    if (payloadOpcode >= 1 && payloadOpcode <= 75) {
      analysis.opcodeType = `PUSH${payloadOpcode}`;
      analysis.payloadSize = payloadOpcode;
    } else if (payloadOpcode === 0x4c) {
      analysis.opcodeType = "PUSHDATA1";
      if (offset + 1 < scriptBuffer.length) {
        analysis.payloadSize = scriptBuffer[offset + 1];
      }
    } else if (payloadOpcode === 0x4d) {
      analysis.opcodeType = "PUSHDATA2";
      if (offset + 2 < scriptBuffer.length) {
        analysis.payloadSize = scriptBuffer.readUInt16LE(offset + 1);
      }
    } else if (payloadOpcode === 0x4e) {
      analysis.opcodeType = "PUSHDATA4";
      if (offset + 4 < scriptBuffer.length) {
        analysis.payloadSize = scriptBuffer.readUInt32LE(offset + 1);
      }
    }
  }

  return analysis;
}

// Run the generator
if (require.main === module) {
  generateFixtures().catch((error) => {
    console.error("💥 Fixture generation failed:", error);
    process.exit(1);
  });
}

module.exports = { generateFixtures, analyzeScript };
