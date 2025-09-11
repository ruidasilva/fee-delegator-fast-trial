/**
 * CLI Tests for BSV Transaction Debugger
 *
 * Tests the command-line interface functionality with BSV-only enforcement.
 * ⚠️ IMPORTANT: Tests must fail if bitcoinjs-lib or other BTC libraries are used.
 */

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

// Load test fixtures
const expectedResults = require("../fixtures/expected_diagnosis.json");
let advancedFixtures;

// Try to load advanced fixtures if they exist
try {
  advancedFixtures = require("../fixtures/advanced_fixtures.json");
} catch (e) {
  console.warn("Advanced fixtures not available:", e.message);
}

describe("CLI Interface", () => {
  const cliPath = path.join(__dirname, "../starter/cli.js");
  const fixturesDir = path.join(__dirname, "../fixtures");

  let tempDir;

  beforeEach(() => {
    // Create temporary directory for output files
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "tx-debug-test-"));
  });

  afterEach(() => {
    // Clean up temporary directory
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe("Diagnose Command", () => {
    test("should diagnose failing transaction via CLI", () => {
      const cmd = `node ${cliPath} diagnose --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json`;

      const output = execSync(cmd, { encoding: "utf8" });

      expect(output).toContain("Failing Input Index: 0");
      expect(output).toContain("Rule: NULLDUMMY");
      expect(output).toContain("null dummy");
    });

    test("should handle valid transaction via CLI", () => {
      const cmd = `node ${cliPath} diagnose --tx ${fixturesDir}/expected_fixed.hex --prevouts ${fixturesDir}/prevouts.json`;

      const output = execSync(cmd, { encoding: "utf8" });

      expect(output).toContain("Transaction is valid");
    });

    test("should handle missing files gracefully", () => {
      const cmd = `node ${cliPath} diagnose --tx nonexistent.hex --prevouts ${fixturesDir}/prevouts.json`;

      expect(() => {
        execSync(cmd, { encoding: "utf8" });
      }).toThrow();
    });

    test("should require all parameters", () => {
      const cmd = `node ${cliPath} diagnose --tx ${fixturesDir}/failing_tx.hex`;

      expect(() => {
        execSync(cmd, { encoding: "utf8" });
      }).toThrow();
    });
  });

  describe("Fix Command", () => {
    test("should fix transaction via CLI", () => {
      const outputFile = path.join(tempDir, "fixed.hex");
      const cmd = `node ${cliPath} fix --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json --out ${outputFile}`;

      const output = execSync(cmd, { encoding: "utf8" });

      expect(output).toContain(`Fixed transaction written to ${outputFile}`);
      expect(fs.existsSync(outputFile)).toBe(true);

      // Verify the fixed transaction is valid
      const fixedHex = fs.readFileSync(outputFile, "utf8").trim();
      expect(fixedHex).toMatch(/^[0-9a-fA-F]+$/); // Valid hex
      expect(fixedHex.length).toBeGreaterThan(0);
    });

    test("should create output file with fixed transaction", () => {
      const outputFile = path.join(tempDir, "test-fixed.hex");
      const cmd = `node ${cliPath} fix --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json --out ${outputFile}`;

      execSync(cmd, { encoding: "utf8" });

      expect(fs.existsSync(outputFile)).toBe(true);

      const fixedHex = fs.readFileSync(outputFile, "utf8").trim();
      expect(fixedHex).toBeDefined();
      expect(fixedHex.length).toBeGreaterThan(100); // Reasonable transaction size
    });

    test("should produce deterministic output", () => {
      const outputFile1 = path.join(tempDir, "fixed1.hex");
      const outputFile2 = path.join(tempDir, "fixed2.hex");

      const cmd1 = `node ${cliPath} fix --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json --out ${outputFile1}`;
      const cmd2 = `node ${cliPath} fix --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json --out ${outputFile2}`;

      execSync(cmd1, { encoding: "utf8" });
      execSync(cmd2, { encoding: "utf8" });

      const fixed1 = fs.readFileSync(outputFile1, "utf8");
      const fixed2 = fs.readFileSync(outputFile2, "utf8");

      expect(fixed1).toBe(fixed2);
    });

    test("should require all parameters", () => {
      const cmd = `node ${cliPath} fix --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json`;

      expect(() => {
        execSync(cmd, { encoding: "utf8" });
      }).toThrow();
    });

    test("should handle output file creation errors", () => {
      const invalidOutputFile = "/invalid/path/fixed.hex";
      const cmd = `node ${cliPath} fix --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json --out ${invalidOutputFile}`;

      expect(() => {
        execSync(cmd, { encoding: "utf8" });
      }).toThrow();
    });
  });

  describe("BSV Validation", () => {
    test("should validate BSV-only compliance", () => {
      const cmd = `node ${cliPath} validate-bsv`;

      const output = execSync(cmd, { encoding: "utf8" });

      expect(output).toContain("BSV-only validation passed");
      expect(output).toContain("@bsv/sdk");
    });

    test("should enforce BSV-only in diagnose command", () => {
      const cmd = `node ${cliPath} diagnose --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json`;

      const output = execSync(cmd, { encoding: "utf8" });

      expect(output).toContain("BSV-only validation passed");
      expect(output).toContain("BSV transaction");
    });

    test("should enforce BSV-only in fix command", () => {
      const outputFile = path.join(tempDir, "bsv-fixed.hex");
      const cmd = `node ${cliPath} fix --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json --out ${outputFile}`;

      const output = execSync(cmd, { encoding: "utf8" });

      expect(output).toContain("BSV-only validation passed");
      expect(output).toContain("BSV transaction");
    });
  });

  describe("Help and Version", () => {
    test("should show help information", () => {
      const cmd = `node ${cliPath} --help`;

      const output = execSync(cmd, { encoding: "utf8" });

      expect(output).toContain("Usage:");
      expect(output).toContain("diagnose");
      expect(output).toContain("fix");
      expect(output).toContain("validate-bsv");
    });

    test("should show version information", () => {
      const cmd = `node ${cliPath} --version`;

      const output = execSync(cmd, { encoding: "utf8" });

      expect(output).toMatch(/\d+\.\d+\.\d+/); // Version number format
    });
  });

  describe("Advanced Coverage", () => {
    describe("Multiple Failure Types", () => {
      test("should handle malformed hex input", () => {
        const malformedHex = path.join(tempDir, "malformed.hex");
        fs.writeFileSync(malformedHex, "not_valid_hex_data");

        const cmd = `node ${cliPath} diagnose --tx ${malformedHex} --prevouts ${fixturesDir}/prevouts.json --skip-validation`;

        const output = execSync(cmd, { encoding: "utf8" });
        expect(output).toContain("PARSE_ERROR");
      });

      test("should handle empty input file", () => {
        const emptyHex = path.join(tempDir, "empty.hex");
        fs.writeFileSync(emptyHex, "");

        const cmd = `node ${cliPath} diagnose --tx ${emptyHex} --prevouts ${fixturesDir}/prevouts.json --skip-validation`;

        expect(() => {
          execSync(cmd, { encoding: "utf8" });
        }).toThrow();
      });

      test("should handle missing prevout data", () => {
        const emptyPrevouts = path.join(tempDir, "empty-prevouts.json");
        fs.writeFileSync(emptyPrevouts, "[]");

        const cmd = `node ${cliPath} diagnose --tx ${fixturesDir}/failing_tx.hex --prevouts ${emptyPrevouts} --skip-validation`;

        const output = execSync(cmd, { encoding: "utf8" });
        expect(output).toContain("MISSING_PREVOUT");
      });

      test("should handle NONLOW_S violations via CLI", () => {
        if (!advancedFixtures?.nonlow_s) return;

        const txFile = path.join(tempDir, "nonlow-s.hex");
        const prevoutsFile = path.join(tempDir, "nonlow-s-prevouts.json");

        fs.writeFileSync(txFile, advancedFixtures.nonlow_s.failing);
        fs.writeFileSync(
          prevoutsFile,
          JSON.stringify(advancedFixtures.nonlow_s.prevouts)
        );

        const cmd = `node ${cliPath} diagnose --tx ${txFile} --prevouts ${prevoutsFile} --skip-validation`;

        const output = execSync(cmd, { encoding: "utf8" });
        expect(output).toContain("Rule: NONLOW_S");
        expect(output).toContain("low");
      });

      test("should handle CLEANSTACK violations via CLI", () => {
        if (!advancedFixtures?.cleanstack) return;

        const txFile = path.join(tempDir, "cleanstack.hex");
        const prevoutsFile = path.join(tempDir, "cleanstack-prevouts.json");

        fs.writeFileSync(txFile, advancedFixtures.cleanstack.failing);
        fs.writeFileSync(
          prevoutsFile,
          JSON.stringify(advancedFixtures.cleanstack.prevouts)
        );

        const cmd = `node ${cliPath} diagnose --tx ${txFile} --prevouts ${prevoutsFile} --skip-validation`;

        const output = execSync(cmd, { encoding: "utf8" });
        expect(output).toContain("Rule: CLEANSTACK");
        expect(output).toContain("stack");
      });

      test("should handle REDEEMSCRIPT_MISMATCH violations via CLI", () => {
        if (!advancedFixtures?.redeemscript_mismatch) return;

        const txFile = path.join(tempDir, "redeemscript-mismatch.hex");
        const prevoutsFile = path.join(
          tempDir,
          "redeemscript-mismatch-prevouts.json"
        );

        fs.writeFileSync(
          txFile,
          advancedFixtures.redeemscript_mismatch.failing
        );
        fs.writeFileSync(
          prevoutsFile,
          JSON.stringify(advancedFixtures.redeemscript_mismatch.prevouts)
        );

        const cmd = `node ${cliPath} diagnose --tx ${txFile} --prevouts ${prevoutsFile} --skip-validation`;

        const output = execSync(cmd, { encoding: "utf8" });
        expect(output).toContain("Rule: REDEEMSCRIPT_MISMATCH");
        expect(output).toContain("hash");
      });
    });

    describe("Invariant Checks", () => {
      test("should verify round-trip serialization", () => {
        const outputFile = path.join(tempDir, "roundtrip.hex");
        const cmd = `node ${cliPath} fix --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json --out ${outputFile} --skip-validation`;

        execSync(cmd, { encoding: "utf8" });

        const fixedHex = fs.readFileSync(outputFile, "utf8").trim();

        // Verify it's valid hex
        expect(fixedHex).toMatch(/^[0-9a-fA-F]+$/);

        // Verify it's longer than original (due to added OP_0)
        const originalHex = fs
          .readFileSync(path.join(fixturesDir, "failing_tx.hex"), "utf8")
          .trim();
        expect(fixedHex.length).toBeGreaterThan(originalHex.length);

        // Verify the fixed transaction validates
        const verifyCmd = `node ${cliPath} diagnose --tx ${outputFile} --prevouts ${fixturesDir}/prevouts.json --skip-validation`;
        const verifyOutput = execSync(verifyCmd, { encoding: "utf8" });
        expect(verifyOutput).toContain("Transaction is valid");
      });

      test("should maintain transaction structure", () => {
        const outputFile = path.join(tempDir, "structure-test.hex");
        const cmd = `node ${cliPath} fix --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json --out ${outputFile} --skip-validation`;

        execSync(cmd, { encoding: "utf8" });

        const fixedHex = fs.readFileSync(outputFile, "utf8").trim();

        // Basic structure checks
        expect(fixedHex.length % 2).toBe(0); // Even length (valid hex)
        expect(fixedHex.length).toBeGreaterThan(200); // Reasonable minimum size
        expect(fixedHex.length).toBeLessThan(10000); // Reasonable maximum size
      });
    });

    describe("Edge Cases", () => {
      test("should handle very long file paths", () => {
        const longPath = path.join(tempDir, "a".repeat(100) + ".hex");
        const cmd = `node ${cliPath} diagnose --tx ${longPath} --prevouts ${fixturesDir}/prevouts.json --skip-validation`;

        expect(() => {
          execSync(cmd, { encoding: "utf8" });
        }).toThrow(); // Should fail gracefully
      });

      test("should handle concurrent CLI calls", async () => {
        const promises = [];

        for (let i = 0; i < 5; i++) {
          const outputFile = path.join(tempDir, `concurrent-${i}.hex`);
          const cmd = `node ${cliPath} fix --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json --out ${outputFile} --skip-validation`;

          promises.push(
            new Promise((resolve, reject) => {
              try {
                const output = execSync(cmd, { encoding: "utf8" });
                resolve({ output, file: outputFile });
              } catch (error) {
                reject(error);
              }
            })
          );
        }

        const results = await Promise.all(promises);

        // All should succeed
        expect(results).toHaveLength(5);

        // All outputs should be identical (deterministic)
        const firstResult = fs.readFileSync(results[0].file, "utf8");
        results.forEach((result) => {
          const content = fs.readFileSync(result.file, "utf8");
          expect(content).toBe(firstResult);
        });
      });

      test("should handle invalid JSON in prevouts", () => {
        const invalidJson = path.join(tempDir, "invalid.json");
        fs.writeFileSync(invalidJson, "{ invalid json }");

        const cmd = `node ${cliPath} diagnose --tx ${fixturesDir}/failing_tx.hex --prevouts ${invalidJson} --skip-validation`;

        expect(() => {
          execSync(cmd, { encoding: "utf8" });
        }).toThrow();
      });
    });

    describe("Stress Testing", () => {
      test("should handle batch processing of multiple transactions", () => {
        const batchSize = 10;
        const results = [];

        for (let i = 0; i < batchSize; i++) {
          const outputFile = path.join(tempDir, `batch-${i}.hex`);
          const cmd = `node ${cliPath} fix --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json --out ${outputFile} --skip-validation`;

          const start = Date.now();
          execSync(cmd, { encoding: "utf8" });
          const elapsed = Date.now() - start;

          results.push(elapsed);
        }

        // All should complete reasonably quickly
        const avgTime =
          results.reduce((sum, time) => sum + time, 0) / results.length;
        expect(avgTime).toBeLessThan(1000); // Less than 1 second average

        // No individual operation should be extremely slow
        results.forEach((time) => {
          expect(time).toBeLessThan(5000); // Less than 5 seconds each
        });
      });

      test("should handle rapid sequential calls", () => {
        const iterations = 20;
        const times = [];

        for (let i = 0; i < iterations; i++) {
          const start = Date.now();
          const cmd = `node ${cliPath} diagnose --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json --skip-validation`;

          execSync(cmd, { encoding: "utf8" });
          times.push(Date.now() - start);
        }

        // Performance should be consistent
        const avgTime =
          times.reduce((sum, time) => sum + time, 0) / times.length;
        expect(avgTime).toBeLessThan(
          expectedResults.performance.diagnose_max_ms
        );

        // No significant performance degradation over time
        const firstHalf = times.slice(0, iterations / 2);
        const secondHalf = times.slice(iterations / 2);

        const firstAvg =
          firstHalf.reduce((sum, time) => sum + time, 0) / firstHalf.length;
        const secondAvg =
          secondHalf.reduce((sum, time) => sum + time, 0) / secondHalf.length;

        // Second half shouldn't be more than 50% slower than first half
        expect(secondAvg).toBeLessThan(firstAvg * 1.5);
      });
    });

    describe("Performance Verification", () => {
      test("should complete diagnosis under performance budget", () => {
        const start = Date.now();
        const cmd = `node ${cliPath} diagnose --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json --skip-validation`;

        execSync(cmd, { encoding: "utf8" });
        const elapsed = Date.now() - start;

        expect(elapsed).toBeLessThan(
          expectedResults.performance.diagnose_max_ms
        );
      });

      test("should complete fix under performance budget", () => {
        const outputFile = path.join(tempDir, "perf-test.hex");
        const start = Date.now();
        const cmd = `node ${cliPath} fix --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json --out ${outputFile} --skip-validation`;

        execSync(cmd, { encoding: "utf8" });
        const elapsed = Date.now() - start;

        expect(elapsed).toBeLessThan(expectedResults.performance.fix_max_ms);
      });

      test("should handle simple transactions under strict performance budget", () => {
        const start = Date.now();
        const cmd = `node ${cliPath} diagnose --tx ${fixturesDir}/failing_tx.hex --prevouts ${fixturesDir}/prevouts.json --skip-validation`;

        execSync(cmd, { encoding: "utf8" });
        const elapsed = Date.now() - start;

        expect(elapsed).toBeLessThan(
          expectedResults.performance.simple_tx_max_ms
        );
      });
    });
  });
});
