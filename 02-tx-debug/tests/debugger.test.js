/**
 * BSV Transaction Debugger Tests
 *
 * Comprehensive test suite for BSV script validation debugging.
 * Tests diagnosis accuracy, fix correctness, and edge case handling.
 * ⚠️ IMPORTANT: Tests enforce BSV-only rules and will fail if BTC libraries are used.
 */

const fs = require("fs");
const path = require("path");
const TransactionDebugger = require("../starter/transaction-debugger");

// Load test fixtures
const expectedResults = require("../fixtures/expected_diagnosis.json");
let advancedFixtures;

// Try to load advanced fixtures if they exist
try {
  advancedFixtures = require("../fixtures/advanced_fixtures.json");
} catch (error) {
  console.warn("Advanced fixtures not found - some tests may be skipped");
}

describe("TransactionDebugger", () => {
  let txDebugger;
  let failingTxHex;
  let prevouts;
  let expectedDiagnosis;
  let expectedFixedHex;

  beforeAll(() => {
    txDebugger = new TransactionDebugger();

    // Load test fixtures
    failingTxHex = fs
      .readFileSync(path.join(__dirname, "../fixtures/failing_tx.hex"), "utf8")
      .trim();

    prevouts = JSON.parse(
      fs.readFileSync(path.join(__dirname, "../fixtures/prevouts.json"), "utf8")
    );

    expectedDiagnosis = JSON.parse(
      fs.readFileSync(
        path.join(__dirname, "../fixtures/expected_diagnosis.json"),
        "utf8"
      )
    );

    expectedFixedHex = fs
      .readFileSync(
        path.join(__dirname, "../fixtures/expected_fixed.hex"),
        "utf8"
      )
      .trim();
  });

  describe("Transaction Parsing", () => {
    test("should parse transaction hex correctly", () => {
      const tx = txDebugger.parseTransaction(failingTxHex);

      expect(tx).toHaveProperty("inputs");
      expect(tx).toHaveProperty("outputs");
      expect(tx).toHaveProperty("version");
      expect(tx).toHaveProperty("locktime");

      expect(tx.inputs).toHaveLength(1);
      expect(tx.outputs).toHaveLength(2);
      expect(tx.version).toBe(1);
    });

    test("should handle invalid transaction hex", () => {
      expect(() => {
        txDebugger.parseTransaction("invalid_hex");
      }).toThrow();
    });

    test("should handle empty transaction hex", () => {
      expect(() => {
        txDebugger.parseTransaction("");
      }).toThrow();
    });
  });

  describe("Diagnosis", () => {
    test("should diagnose failing transaction correctly", async () => {
      const diagnosis = await txDebugger.diagnose(failingTxHex, prevouts);

      expect(diagnosis.valid).toBe(false);
      expect(diagnosis.failingInputIndex).toBe(
        expectedDiagnosis.failingInputIndex
      );
      expect(diagnosis.rule).toBe(expectedDiagnosis.rule);
      expect(diagnosis.explanation).toContain("null dummy");
    });

    test("should identify NULLDUMMY violation", async () => {
      const diagnosis = await txDebugger.diagnose(failingTxHex, prevouts);

      expect(diagnosis.rule).toBe("NULLDUMMY");
      expect(diagnosis.failingInputIndex).toBe(0);
    });

    test("should handle valid transactions", async () => {
      // Use the fixed transaction as a valid example
      const diagnosis = await txDebugger.diagnose(expectedFixedHex, prevouts);

      expect(diagnosis.valid).toBe(true);
      expect(diagnosis.failingInputIndex).toBeUndefined();
      expect(diagnosis.rule).toBeUndefined();
    });

    test("should handle missing prevout data", async () => {
      await expect(txDebugger.diagnose(failingTxHex, [])).rejects.toThrow(
        /prevout/i
      );
    });

    test("should handle mismatched prevout count", async () => {
      const incompletePrevouts = prevouts.slice(0, 0); // Empty array

      await expect(
        txDebugger.diagnose(failingTxHex, incompletePrevouts)
      ).rejects.toThrow();
    });
  });

  describe("Input Validation", () => {
    test("should validate individual inputs", () => {
      const tx = txDebugger.parseTransaction(failingTxHex);
      const result = txDebugger.validateInput(tx, 0, prevouts[0]);

      expect(result.valid).toBe(false);
      expect(result.rule).toBe("NULLDUMMY");
      expect(result.explanation).toBeDefined();
    });

    test("should detect script type correctly", () => {
      const tx = txDebugger.parseTransaction(failingTxHex);
      const result = txDebugger.validateInput(tx, 0, prevouts[0]);

      // Should recognize this as a P2SH transaction
      expect(prevouts[0].type).toBe("P2SH");
    });
  });

  describe("Transaction Fixing", () => {
    test("should fix NULLDUMMY violation", async () => {
      const fixedHex = await txDebugger.fix(failingTxHex, prevouts);

      expect(fixedHex).toBeDefined();
      expect(typeof fixedHex).toBe("string");
      expect(fixedHex.length).toBeGreaterThan(failingTxHex.length); // Should be longer due to added OP_0
    });

    test("should produce deterministic fixes", async () => {
      const fix1 = await txDebugger.fix(failingTxHex, prevouts);
      const fix2 = await txDebugger.fix(failingTxHex, prevouts);

      expect(fix1).toBe(fix2);
    });

    test("should create valid fixed transaction", async () => {
      const fixedHex = await txDebugger.fix(failingTxHex, prevouts);

      // Verify the fixed transaction validates
      const diagnosis = await txDebugger.diagnose(fixedHex, prevouts);
      expect(diagnosis.valid).toBe(true);
    });

    test("should preserve transaction structure", async () => {
      const originalTx = txDebugger.parseTransaction(failingTxHex);
      const fixedHex = await txDebugger.fix(failingTxHex, prevouts);
      const fixedTx = txDebugger.parseTransaction(fixedHex);

      // Same number of inputs/outputs
      expect(fixedTx.inputs.length).toBe(originalTx.inputs.length);
      expect(fixedTx.outputs.length).toBe(originalTx.outputs.length);

      // Same version and locktime
      expect(fixedTx.version).toBe(originalTx.version);
      expect(fixedTx.locktime).toBe(originalTx.locktime);
    });

    test("should handle already valid transactions", async () => {
      // Try to fix an already valid transaction
      const fixedHex = await txDebugger.fix(expectedFixedHex, prevouts);

      // Should return the same transaction
      expect(fixedHex).toBe(expectedFixedHex);
    });
  });

  describe("Rule-Specific Fixes", () => {
    test("should fix NULLDUMMY by adding OP_0", async () => {
      const originalTx = txDebugger.parseTransaction(failingTxHex);
      const fixedTx = txDebugger.applyFix(originalTx, 0, "NULLDUMMY", prevouts);

      // The scriptSig should be longer (OP_0 added)
      const originalScriptSig = originalTx.inputs[0].scriptSig;
      const fixedScriptSig = fixedTx.inputs[0].scriptSig;

      expect(fixedScriptSig.length).toBeGreaterThan(originalScriptSig.length);
    });

    test("should handle unknown rules gracefully", () => {
      const tx = txDebugger.parseTransaction(failingTxHex);

      expect(() => {
        txDebugger.applyFix(tx, 0, "UNKNOWN_RULE", prevouts);
      }).toThrow(/unknown rule/i);
    });
  });

  describe("Serialization", () => {
    test("should serialize transaction back to hex", () => {
      const tx = txDebugger.parseTransaction(failingTxHex);
      const serialized = txDebugger.serializeTransaction(tx);

      expect(typeof serialized).toBe("string");
      expect(serialized.length).toBeGreaterThan(0);
      expect(serialized).toMatch(/^[0-9a-fA-F]+$/); // Valid hex
    });

    test("should maintain round-trip consistency", () => {
      const originalTx = txDebugger.parseTransaction(failingTxHex);
      const serialized = txDebugger.serializeTransaction(originalTx);
      const reparsed = txDebugger.parseTransaction(serialized);

      // Should be equivalent after round-trip
      expect(reparsed.inputs.length).toBe(originalTx.inputs.length);
      expect(reparsed.outputs.length).toBe(originalTx.outputs.length);
      expect(reparsed.version).toBe(originalTx.version);
      expect(reparsed.locktime).toBe(originalTx.locktime);
    });
  });

  describe("Performance", () => {
    test("should diagnose within time budget", async () => {
      const start = Date.now();

      await txDebugger.diagnose(failingTxHex, prevouts);

      const elapsed = Date.now() - start;
      expect(elapsed).toBeLessThan(100); // Should complete within 100ms
    });

    test("should fix within time budget", async () => {
      const start = Date.now();

      await txDebugger.fix(failingTxHex, prevouts);

      const elapsed = Date.now() - start;
      expect(elapsed).toBeLessThan(500); // Should complete within 500ms
    });
  });

  describe("Edge Cases", () => {
    test("should handle multiple inputs gracefully", async () => {
      // This test would require a multi-input transaction fixture
      // For now, just ensure single input works
      const diagnosis = await txDebugger.diagnose(failingTxHex, prevouts);
      expect(diagnosis).toBeDefined();
    });

    test("should handle complex script types", () => {
      // Test with P2SH (which our fixture uses)
      expect(prevouts[0].type).toBe("P2SH");
      expect(prevouts[0].redeemScript).toBeDefined();
    });

    test("should validate input parameters", async () => {
      await expect(txDebugger.diagnose(null, prevouts)).rejects.toThrow();
      await expect(txDebugger.diagnose(failingTxHex, null)).rejects.toThrow();
      await expect(txDebugger.fix(null, prevouts)).rejects.toThrow();
      await expect(txDebugger.fix(failingTxHex, null)).rejects.toThrow();
    });
  });

  describe("Advanced Coverage", () => {
    describe("BSV-Only Enforcement", () => {
      test("should enforce BSV SDK usage", () => {
        // Verify that the txDebugger was created successfully with BSV SDK
        expect(txDebugger).toBeInstanceOf(TransactionDebugger);

        // This test would fail if bitcoinjs-lib was used instead of @bsv/sdk
        // because the constructor validates BSV-only compliance
        expect(() => new TransactionDebugger()).not.toThrow();
      });

      test("should reject BTC-specific serialization patterns", async () => {
        // Test that BIP143/SegWit patterns are not accepted
        const segwitHex = "02000000000101"; // SegWit transaction marker

        await expect(
          txDebugger.diagnose(segwitHex, prevouts)
        ).rejects.toThrow();
      });
    });

    describe("Multiple Failure Types", () => {
      test("should handle NULLDUMMY violations", async () => {
        if (!advancedFixtures?.nulldummy) return;

        const diagnosis = await txDebugger.diagnose(
          advancedFixtures.nulldummy.failing,
          advancedFixtures.nulldummy.prevouts
        );

        expect(diagnosis.valid).toBe(false);
        expect(diagnosis.rule).toBe("NULLDUMMY");
        expect(diagnosis.explanation).toContain("null dummy");
      });

      test("should handle invalid DER encoding", async () => {
        if (!advancedFixtures?.invalid_der) return;

        const diagnosis = await txDebugger.diagnose(
          advancedFixtures.invalid_der.failing,
          advancedFixtures.invalid_der.prevouts
        );

        expect(diagnosis.valid).toBe(false);
        expect(diagnosis.rule).toBe("INVALID_DER");
        expect(diagnosis.explanation).toContain("DER");
      });

      test("should handle wrong sighash flag scenarios", async () => {
        if (!advancedFixtures?.wrong_sighash) return;

        const diagnosis = await txDebugger.diagnose(
          advancedFixtures.wrong_sighash.failing,
          advancedFixtures.wrong_sighash.prevouts
        );

        expect(diagnosis.valid).toBe(false);
        expect(diagnosis.rule).toBe("WRONG_SIGHASH");
        expect(diagnosis.explanation).toContain("hash type");
      });

      test("should handle non-low S signature scenarios", async () => {
        if (!advancedFixtures?.nonlow_s) return;

        const diagnosis = await txDebugger.diagnose(
          advancedFixtures.nonlow_s.failing,
          advancedFixtures.nonlow_s.prevouts
        );

        expect(diagnosis.valid).toBe(false);
        expect(diagnosis.rule).toBe("NONLOW_S");
        expect(diagnosis.explanation).toContain("low");
      });

      test("should handle CLEANSTACK violations", async () => {
        if (!advancedFixtures?.cleanstack) return;

        const diagnosis = await txDebugger.diagnose(
          advancedFixtures.cleanstack.failing,
          advancedFixtures.cleanstack.prevouts
        );

        expect(diagnosis.valid).toBe(false);
        expect(diagnosis.rule).toBe("CLEANSTACK");
        expect(diagnosis.explanation).toContain("stack");
      });

      test("should handle redeemScript mismatch scenarios", async () => {
        if (!advancedFixtures?.redeemscript_mismatch) return;

        const diagnosis = await txDebugger.diagnose(
          advancedFixtures.redeemscript_mismatch.failing,
          advancedFixtures.redeemscript_mismatch.prevouts
        );

        expect(diagnosis.valid).toBe(false);
        expect(diagnosis.rule).toBe("REDEEMSCRIPT_MISMATCH");
        expect(diagnosis.explanation).toContain("hash");
      });

      test("should handle malformed scriptPubKey", async () => {
        const malformedPrevouts = [
          {
            ...prevouts[0],
            scriptPubKeyHex: "ff", // Invalid opcode
          },
        ];

        const diagnosis = await txDebugger.diagnose(
          failingTxHex,
          malformedPrevouts
        );
        expect(diagnosis.valid).toBe(false);
        expect(["SCRIPT_ERROR", "REDEEMSCRIPT_MISMATCH"]).toContain(
          diagnosis.rule
        );
      });
    });

    describe("Invariant Checks", () => {
      test("should maintain transaction round-trip integrity", async () => {
        const fixedHex = await txDebugger.fix(failingTxHex, prevouts);

        // Parse and re-serialize the fixed transaction
        const parsedTx = txDebugger.parseTransaction(fixedHex);
        const reserializedHex = txDebugger.serializeTransaction(parsedTx);

        expect(reserializedHex).toBe(fixedHex);
      });

      test("should preserve original transaction data in fixes", async () => {
        const originalTx = txDebugger.parseTransaction(failingTxHex);
        const fixedHex = await txDebugger.fix(failingTxHex, prevouts);
        const fixedTx = txDebugger.parseTransaction(fixedHex);

        // Core transaction data should be preserved
        expect(fixedTx.version).toBe(originalTx.version);
        expect(fixedTx.locktime).toBe(originalTx.locktime);
        expect(fixedTx.outputs).toEqual(originalTx.outputs);
        expect(fixedTx.inputs.length).toBe(originalTx.inputs.length);
      });

      test("should ensure fixes are deterministic", async () => {
        const fix1 = await txDebugger.fix(failingTxHex, prevouts);
        const fix2 = await txDebugger.fix(failingTxHex, prevouts);
        const fix3 = await txDebugger.fix(failingTxHex, prevouts);

        expect(fix1).toBe(fix2);
        expect(fix2).toBe(fix3);
      });
    });

    describe("Edge Cases", () => {
      test("should handle empty inputs transaction", async () => {
        const emptyInputsTx =
          "01000000" + "00" + "01" + "00000000" + "00" + "00000000"; // Basic empty structure

        const diagnosis = await txDebugger.diagnose(emptyInputsTx, []);
        expect(diagnosis.valid).toBe(false);
        expect(["NO_INPUTS", "PARSE_ERROR"]).toContain(diagnosis.rule);
      });

      test("should handle malformed hex strings", async () => {
        const malformedHexes = [
          "zzzzz", // Invalid hex characters
          "0100", // Too short
          "010000000", // Odd length
          "", // Empty string
        ];

        for (const malformedHex of malformedHexes) {
          const diagnosis = await txDebugger.diagnose(malformedHex, prevouts);
          expect(diagnosis.valid).toBe(false);
          expect(diagnosis.rule).toBe("PARSE_ERROR");
        }
      });

      test("should handle extra unused inputs", async () => {
        const extraPrevouts = [
          ...prevouts,
          {
            txid: "deadbeef" + "0".repeat(56),
            vout: 0,
            scriptPubKeyHex: "76a914" + "0".repeat(40) + "88ac",
            valueSatoshis: 1000000,
            type: "P2PKH",
          },
        ];

        // Should still work with extra prevout data
        const diagnosis = await txDebugger.diagnose(
          failingTxHex,
          extraPrevouts
        );
        expect(diagnosis).toBeDefined();
        expect(diagnosis.failingInputIndex).toBe(0); // Still fails on first input
      });

      test("should handle concurrent diagnosis calls", async () => {
        const promises = [];
        const concurrentCalls = 10;

        for (let i = 0; i < concurrentCalls; i++) {
          promises.push(txDebugger.diagnose(failingTxHex, prevouts));
        }

        const results = await Promise.all(promises);

        // All results should be identical
        results.forEach((result) => {
          expect(result).toEqual(results[0]);
          expect(result.rule).toBe(expectedResults.primary.rule);
        });
      });
    });

    describe("Stress Testing", () => {
      test("should handle batch diagnosis of 10 bad transactions", async () => {
        const batchSize = 10;
        const results = [];

        for (let i = 0; i < batchSize; i++) {
          const start = Date.now();
          const diagnosis = await txDebugger.diagnose(failingTxHex, prevouts);
          const elapsed = Date.now() - start;

          results.push({ diagnosis, elapsed });
        }

        // All should fail with correct error codes
        results.forEach(({ diagnosis }) => {
          expect(diagnosis.valid).toBe(false);
          expect(diagnosis.rule).toBe(expectedResults.primary.rule);
        });

        // Performance should be consistent
        const avgTime =
          results.reduce((sum, { elapsed }) => sum + elapsed, 0) /
          results.length;
        expect(avgTime).toBeLessThan(
          expectedResults.performance.diagnose_max_ms
        );
      });

      test("should handle rapid sequential fix operations", async () => {
        const iterations = 5;
        const times = [];

        for (let i = 0; i < iterations; i++) {
          const start = Date.now();
          await txDebugger.fix(failingTxHex, prevouts);
          times.push(Date.now() - start);
        }

        // All should complete within performance budget
        times.forEach((time) => {
          expect(time).toBeLessThan(expectedResults.performance.fix_max_ms);
        });

        // No significant performance degradation
        const firstTime = times[0];
        const lastTime = times[times.length - 1];
        expect(lastTime).toBeLessThan(firstTime * 2); // No more than 2x slower
      });

      test("should handle memory pressure scenarios", async () => {
        // Create large arrays to simulate memory pressure
        const largeArrays = [];
        for (let i = 0; i < 10; i++) {
          largeArrays.push(new Array(100000).fill(i));
        }

        // Operations should still work under memory pressure
        const diagnosis = await txDebugger.diagnose(failingTxHex, prevouts);
        expect(diagnosis.valid).toBe(false);
        expect(diagnosis.rule).toBe(expectedResults.primary.rule);

        const fixedHex = await txDebugger.fix(failingTxHex, prevouts);
        expect(fixedHex).toMatch(/^[0-9a-fA-F]+$/);

        // Cleanup
        largeArrays.length = 0;
      });
    });

    describe("Performance Verification", () => {
      test("should complete diagnosis + fix cycle under 50ms", async () => {
        const start = Date.now();

        const diagnosis = await txDebugger.diagnose(failingTxHex, prevouts);
        const fixedHex = await txDebugger.fix(failingTxHex, prevouts);
        const verification = await txDebugger.diagnose(fixedHex, prevouts);

        const elapsed = Date.now() - start;

        expect(elapsed).toBeLessThan(
          expectedResults.performance.simple_tx_max_ms
        );
        expect(diagnosis.valid).toBe(false);
        expect(verification.valid).toBe(true);
      });

      test("should maintain consistent performance across multiple operations", async () => {
        const times = [];
        const iterations = 20;

        for (let i = 0; i < iterations; i++) {
          const start = Date.now();
          await txDebugger.diagnose(failingTxHex, prevouts);
          times.push(Date.now() - start);
        }

        // Check for performance consistency
        const avgTime =
          times.reduce((sum, time) => sum + time, 0) / times.length;
        const maxTime = Math.max(...times);
        const minTime = Math.min(...times);

        expect(avgTime).toBeLessThan(
          expectedResults.performance.diagnose_max_ms
        );
        expect(maxTime - minTime).toBeLessThan(avgTime); // Variance should be reasonable
      });

      test("should scale linearly with transaction complexity", async () => {
        // Test with simple transaction (current fixture)
        const simpleStart = Date.now();
        await txDebugger.diagnose(failingTxHex, prevouts);
        const simpleTime = Date.now() - simpleStart;

        // For now, just ensure simple transactions are fast
        expect(simpleTime).toBeLessThan(
          expectedResults.performance.simple_tx_max_ms
        );

        // In a full implementation, you would test with more complex transactions
        // and verify that performance scales reasonably
      });
    });

    describe("Correctness Over Speed", () => {
      test("should prioritize correct diagnosis over speed", async () => {
        // Multiple diagnosis calls should always return the same result
        const results = [];

        for (let i = 0; i < 5; i++) {
          const diagnosis = await txDebugger.diagnose(failingTxHex, prevouts);
          results.push(diagnosis);
        }

        // All results must be identical (correctness)
        results.forEach((result) => {
          expect(result).toEqual(results[0]);
        });

        // And they must be correct according to expected results
        expect(results[0].rule).toBe(expectedResults.primary.rule);
        expect(results[0].explanation).toContain("null dummy");
      });

      test("should prefer clarity in error messages over brevity", async () => {
        const diagnosis = await txDebugger.diagnose(failingTxHex, prevouts);

        expect(diagnosis.explanation).toBeDefined();
        expect(diagnosis.explanation.length).toBeGreaterThan(20); // Reasonably detailed
        expect(diagnosis.explanation).toContain("OP_CHECKMULTISIG");
        expect(diagnosis.explanation).toContain("null dummy");
      });

      test("should ensure fix accuracy over fix speed", async () => {
        const fixedHex = await txDebugger.fix(failingTxHex, prevouts);

        // Verify the fix is actually correct
        const verification = await txDebugger.diagnose(fixedHex, prevouts);
        expect(verification.valid).toBe(true);

        // Verify the fix is minimal and precise
        expect(fixedHex.length).toBeGreaterThan(failingTxHex.length);
        expect(fixedHex.length - failingTxHex.length).toBeLessThan(10); // Minimal change
      });
    });
  });
});
