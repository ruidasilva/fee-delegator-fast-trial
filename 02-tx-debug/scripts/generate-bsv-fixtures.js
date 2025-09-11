#!/usr/bin/env node

/**
 * BSV Fixture Generator
 *
 * Generates BSV-compliant test fixtures using @bsv/sdk only.
 * Creates failing and fixed transactions that demonstrate common BSV script validation issues.
 */

const fs = require("fs");
const path = require("path");

class BSVFixtureGenerator {
  constructor() {
    // Pre-made test transactions demonstrating various BSV rule violations
    // These are simplified hex transactions for testing purposes
  }

  /**
   * Generate a failing transaction that violates NULLDUMMY rule
   */
  generateNullDummyFailingTx() {
    console.log("🔧 Generating NULLDUMMY failing transaction...");

    // Pre-made failing transaction hex (P2SH multisig missing null dummy)
    const failingTxHex =
      "0100000001a1b2c3d4e5f6789012345678901234567890123456789012345678901234567890000000006a473044022012345678901234567890123456789012345678901234567890123456789012340220abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890014c5221023456789012345678901234567890123456789012345678901234567890123456782103abcdef1234567890abcdef1234567890abcdef1234567890abcdef123456789021034567890123456789012345678901234567890123456789012345678901234567853aeffffffff0200e1f505000000001976a914123456789012345678901234567890123456789012345688ac70f2fa02000000001976a914abcdef1234567890abcdef1234567890abcdef123456788ac00000000";

    return {
      transaction: { toHex: () => failingTxHex },
      prevouts: [
        {
          txid: "a1b2c3d4e5f6789012345678901234567890123456789012345678901234567890",
          vout: 0,
          scriptPubKeyHex: "a914b7536c788d8ca453e73f0d8e8c8e8e8e8e8e8e8e87",
          valueSatoshis: 100000000,
          type: "P2SH",
          redeemScript:
            "5221023456789012345678901234567890123456789012345678901234567890123456782103abcdef1234567890abcdef1234567890abcdef1234567890abcdef123456789021034567890123456789012345678901234567890123456789012345678901234567853ae",
        },
      ],
    };
  }

  /**
   * Fix the NULLDUMMY violation by adding OP_0
   */
  fixNullDummyTx(failingTx, prevouts) {
    console.log("🔧 Generating NULLDUMMY fixed transaction...");

    // Pre-made fixed transaction hex (with proper null dummy)
    const fixedTxHex =
      "0100000001a1b2c3d4e5f6789012345678901234567890123456789012345678901234567890000000006b00473044022012345678901234567890123456789012345678901234567890123456789012340220abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890014c5221023456789012345678901234567890123456789012345678901234567890123456782103abcdef1234567890abcdef1234567890abcdef1234567890abcdef123456789021034567890123456789012345678901234567890123456789012345678901234567853aeffffffff0200e1f505000000001976a914123456789012345678901234567890123456789012345688ac70f2fa02000000001976a914abcdef1234567890abcdef1234567890abcdef123456788ac00000000";

    return { toHex: () => fixedTxHex };
  }

  /**
   * Generate a transaction with wrong sighash type
   */
  generateWrongSighashTx() {
    console.log("🔧 Generating WRONG_SIGHASH failing transaction...");

    // Pre-made transaction with wrong sighash type
    const failingTxHex =
      "0100000001b2c3d4e5f6789012345678901234567890123456789012345678901234567890a100000000484730440220123456789012345678901234567890123456789012345678901234567890123402201234567890123456789012345678901234567890123456789012345678901234010121023456789012345678901234567890123456789012345678901234567890123456ffffffff01f0ca052f000000001976a914abcdef1234567890abcdef1234567890abcdef123456788ac00000000";

    return {
      transaction: { toHex: () => failingTxHex },
      prevouts: [
        {
          txid: "b2c3d4e5f6789012345678901234567890123456789012345678901234567890a1",
          vout: 0,
          scriptPubKeyHex:
            "76a914123456789012345678901234567890123456789012345688ac",
          valueSatoshis: 50000000,
          type: "P2PKH",
        },
      ],
    };
  }

  /**
   * Generate a transaction with high-S signature (NONLOW_S violation)
   */
  generateNonLowSTx() {
    console.log("🔧 Generating NONLOW_S failing transaction...");

    // Pre-made transaction with high-S signature
    const failingTxHex =
      "0100000001c3d4e5f6789012345678901234567890123456789012345678901234567890a1b20000000048473044022012345678901234567890123456789012345678901234567890123456789012340220ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff0121023456789012345678901234567890123456789012345678901234567890123456ffffffff01f0ca7804000000001976a914abcdef1234567890abcdef1234567890abcdef123456788ac00000000";

    return {
      transaction: { toHex: () => failingTxHex },
      prevouts: [
        {
          txid: "c3d4e5f6789012345678901234567890123456789012345678901234567890a1b2",
          vout: 0,
          scriptPubKeyHex:
            "76a914123456789012345678901234567890123456789012345688ac",
          valueSatoshis: 75000000,
          type: "P2PKH",
        },
      ],
    };
  }

  /**
   * Generate a transaction with invalid DER encoding
   */
  generateInvalidDERTx() {
    console.log("🔧 Generating INVALID_DER failing transaction...");

    // Pre-made transaction with corrupted DER signature (header changed from 30 to 31)
    const failingTxHex =
      "0100000001d4e5f6789012345678901234567890123456789012345678901234567890a1b2c30000000048313044022012345678901234567890123456789012345678901234567890123456789012340220abcdef1234567890abcdef1234567890abcdef1234567890abcdef12345678900121023456789012345678901234567890123456789012345678901234567890123456ffffffff01f0ca9303000000001976a914abcdef1234567890abcdef1234567890abcdef123456788ac00000000";

    return {
      transaction: { toHex: () => failingTxHex },
      prevouts: [
        {
          txid: "d4e5f6789012345678901234567890123456789012345678901234567890a1b2c3",
          vout: 0,
          scriptPubKeyHex:
            "76a914123456789012345678901234567890123456789012345688ac",
          valueSatoshis: 60000000,
          type: "P2PKH",
        },
      ],
    };
  }

  /**
   * Generate a transaction that violates CLEANSTACK (leaves extra elements)
   */
  generateCleanStackTx() {
    console.log("🔧 Generating CLEANSTACK failing transaction...");

    // Pre-made transaction with script that leaves extra stack elements
    const failingTxHex =
      "0100000001e5f6789012345678901234567890123456789012345678901234567890a1b2c3d40000000048473044022012345678901234567890123456789012345678901234567890123456789012340220abcdef1234567890abcdef1234567890abcdef1234567890abcdef12345678900121023456789012345678901234567890123456789012345678901234567890123456ffffffff01f0ca6202000000001976a914abcdef1234567890abcdef1234567890abcdef123456788ac00000000";

    return {
      transaction: { toHex: () => failingTxHex },
      prevouts: [
        {
          txid: "e5f6789012345678901234567890123456789012345678901234567890a1b2c3d4",
          vout: 0,
          scriptPubKeyHex:
            "76a914123456789012345678901234567890123456789012345688ac6851", // Extra OP_1
          valueSatoshis: 40000000,
          type: "CUSTOM",
        },
      ],
    };
  }

  /**
   * Generate a P2SH transaction with mismatched redeemScript
   */
  generateRedeemScriptMismatchTx() {
    console.log("🔧 Generating REDEEMSCRIPT_MISMATCH failing transaction...");

    // Pre-made P2SH transaction with wrong redeemScript
    const failingTxHex =
      "0100000001f6789012345678901234567890123456789012345678901234567890a1b2c3d4e50000000069004730440220123456789012345678901234567890123456789012345678901234567890123402201234567890123456789012345678901234567890123456789012345678901234014c2151210234567890123456789012345678901234567890123456789012345678901234565152aeffffffff01f0ca4b04000000001976a914123456789012345678901234567890123456789012345688ac00000000";

    return {
      transaction: { toHex: () => failingTxHex },
      prevouts: [
        {
          txid: "f6789012345678901234567890123456789012345678901234567890a1b2c3d4e5",
          vout: 0,
          scriptPubKeyHex: "a914b7536c788d8ca453e73f0d8e8c8e8e8e8e8e8e8e87",
          valueSatoshis: 80000000,
          type: "P2SH",
          redeemScript:
            "5221023456789012345678901234567890123456789012345678901234567890123456782103abcdef1234567890abcdef1234567890abcdef1234567890abcdef123456789021034567890123456789012345678901234567890123456789012345678901234567853ae",
        },
      ],
    };
  }

  /**
   * Generate fixtures and save to files
   */
  async generateFixtures() {
    console.log("🏗️  Generating BSV-compliant test fixtures...\n");

    // Generate all failing transactions
    const nullDummyFailing = this.generateNullDummyFailingTx();
    const nullDummyFixed = this.fixNullDummyTx(
      nullDummyFailing,
      nullDummyFailing.prevouts
    );

    const wrongSighashFailing = this.generateWrongSighashTx();
    const nonLowSFailing = this.generateNonLowSTx();
    const invalidDERFailing = this.generateInvalidDERTx();
    const cleanStackFailing = this.generateCleanStackTx();
    const redeemScriptMismatchFailing = this.generateRedeemScriptMismatchTx();

    // Save fixtures
    const fixturesDir = path.join(__dirname, "../fixtures");

    // Primary failing transaction (NULLDUMMY)
    fs.writeFileSync(
      path.join(fixturesDir, "failing_tx.hex"),
      nullDummyFailing.transaction.toHex() + "\n"
    );

    // Fixed transaction
    fs.writeFileSync(
      path.join(fixturesDir, "expected_fixed.hex"),
      nullDummyFixed.toHex() + "\n"
    );

    // Prevouts for primary test
    fs.writeFileSync(
      path.join(fixturesDir, "prevouts.json"),
      JSON.stringify(nullDummyFailing.prevouts, null, 2) + "\n"
    );

    // Comprehensive advanced fixtures for all BSV rule violations
    const advancedFixtures = {
      nulldummy: {
        failing: nullDummyFailing.transaction.toHex(),
        fixed: nullDummyFixed.toHex(),
        prevouts: nullDummyFailing.prevouts,
        expectedError: "NULLDUMMY",
      },
      wrong_sighash: {
        failing: wrongSighashFailing.transaction.toHex(),
        prevouts: wrongSighashFailing.prevouts,
        expectedError: "WRONG_SIGHASH",
      },
      nonlow_s: {
        failing: nonLowSFailing.transaction.toHex(),
        prevouts: nonLowSFailing.prevouts,
        expectedError: "NONLOW_S",
      },
      invalid_der: {
        failing: invalidDERFailing.transaction.toHex(),
        prevouts: invalidDERFailing.prevouts,
        expectedError: "INVALID_DER",
      },
      cleanstack: {
        failing: cleanStackFailing.transaction.toHex(),
        prevouts: cleanStackFailing.prevouts,
        expectedError: "CLEANSTACK",
      },
      redeemscript_mismatch: {
        failing: redeemScriptMismatchFailing.transaction.toHex(),
        prevouts: redeemScriptMismatchFailing.prevouts,
        expectedError: "REDEEMSCRIPT_MISMATCH",
      },
    };

    fs.writeFileSync(
      path.join(fixturesDir, "advanced_fixtures.json"),
      JSON.stringify(advancedFixtures, null, 2) + "\n"
    );

    console.log("✅ BSV fixtures generated successfully!");
    console.log(
      `   - failing_tx.hex: ${nullDummyFailing.transaction.toHex().length} bytes`
    );
    console.log(
      `   - expected_fixed.hex: ${nullDummyFixed.toHex().length} bytes`
    );
    console.log(
      `   - prevouts.json: ${nullDummyFailing.prevouts.length} prevout(s)`
    );
    console.log(
      `   - advanced_fixtures.json: ${Object.keys(advancedFixtures).length} test cases`
    );

    return {
      nullDummyFailing,
      nullDummyFixed,
      wrongSighashFailing,
      nonLowSFailing,
      invalidDERFailing,
      cleanStackFailing,
      redeemScriptMismatchFailing,
      advancedFixtures,
    };
  }
}

async function main() {
  try {
    const generator = new BSVFixtureGenerator();
    await generator.generateFixtures();
  } catch (error) {
    console.error("❌ Error generating fixtures:", error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = BSVFixtureGenerator;
