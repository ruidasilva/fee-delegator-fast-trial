/**
 * CLI Tests for VTRI OP_RETURN Builder
 *
 * Tests the command-line interface functionality for encoding and decoding.
 */

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

// TODO: Implement CLI encode/decode. Currently skipped in baseline.
// These tests will pass once the buildOpReturnOutput and decodeOpReturnOutput methods are implemented.
describe.skip("CLI Interface", () => {
  const cliPath = path.join(__dirname, "../starter/cli.js");
  const fixturesDir = path.join(__dirname, "../fixtures");

  let tempDir;

  beforeEach(() => {
    // Create temporary directory for output files
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "vtri-test-"));
  });

  afterEach(() => {
    // Clean up temporary directory
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe("Encode Command", () => {
    test("should encode JSON file to script hex", () => {
      const outputFile = path.join(tempDir, "encoded.hex");
      const cmd = `node ${cliPath} encode --in ${fixturesDir}/sample.json --out ${outputFile}`;

      const output = execSync(cmd, { encoding: "utf8" });

      expect(output).toContain(`Encoded script written to ${outputFile}`);
      expect(output).toContain("Script length:");
      expect(output).toContain("Assembly:");

      // Check output file exists and has content
      expect(fs.existsSync(outputFile)).toBe(true);
      const scriptHex = fs.readFileSync(outputFile, "utf8").trim();
      expect(scriptHex).toMatch(/^[0-9a-fA-F]+$/); // Valid hex
      expect(scriptHex.startsWith("006a")).toBe(true); // OP_FALSE OP_RETURN
    });

    test("should handle unicode data", () => {
      const outputFile = path.join(tempDir, "unicode.hex");
      const cmd = `node ${cliPath} encode --in ${fixturesDir}/unicode-test.json --out ${outputFile}`;

      const output = execSync(cmd, { encoding: "utf8" });

      expect(output).toContain("Encoded script written");
      expect(fs.existsSync(outputFile)).toBe(true);
    });

    test("should handle large payloads", () => {
      const outputFile = path.join(tempDir, "large.hex");
      const cmd = `node ${cliPath} encode --in ${fixturesDir}/large-payload.json --out ${outputFile}`;

      const output = execSync(cmd, { encoding: "utf8" });

      expect(output).toContain("Encoded script written");
      expect(fs.existsSync(outputFile)).toBe(true);

      // Large payload should result in longer script
      const scriptHex = fs.readFileSync(outputFile, "utf8").trim();
      expect(scriptHex.length).toBeGreaterThan(100); // Should be reasonably long
    });

    test("should require all parameters", () => {
      const cmd = `node ${cliPath} encode --in ${fixturesDir}/sample.json`;

      expect(() => {
        execSync(cmd, { encoding: "utf8" });
      }).toThrow();
    });

    test("should handle missing input files", () => {
      const outputFile = path.join(tempDir, "output.hex");
      const cmd = `node ${cliPath} encode --in nonexistent.json --out ${outputFile}`;

      expect(() => {
        execSync(cmd, { encoding: "utf8" });
      }).toThrow();
    });

    test("should handle invalid JSON", () => {
      const invalidJsonFile = path.join(tempDir, "invalid.json");
      fs.writeFileSync(invalidJsonFile, "{ invalid json }");

      const outputFile = path.join(tempDir, "output.hex");
      const cmd = `node ${cliPath} encode --in ${invalidJsonFile} --out ${outputFile}`;

      expect(() => {
        execSync(cmd, { encoding: "utf8" });
      }).toThrow();
    });
  });

  describe("Decode Command", () => {
    test("should decode script hex to JSON", () => {
      // First encode a file
      const scriptFile = path.join(tempDir, "script.hex");
      const encodeCmd = `node ${cliPath} encode --in ${fixturesDir}/sample.json --out ${scriptFile}`;
      execSync(encodeCmd, { encoding: "utf8" });

      // Then decode it
      const outputFile = path.join(tempDir, "decoded.json");
      const decodeCmd = `node ${cliPath} decode --in ${scriptFile} --out ${outputFile}`;

      const output = execSync(decodeCmd, { encoding: "utf8" });

      expect(output).toContain(`Decoded JSON written to ${outputFile}`);
      expect(output).toContain("Tag: VTRI");
      expect(output).toContain("Payload type:");

      // Check output file exists and has valid JSON
      expect(fs.existsSync(outputFile)).toBe(true);
      const decodedData = JSON.parse(fs.readFileSync(outputFile, "utf8"));

      // Should match original
      const originalData = JSON.parse(
        fs.readFileSync(path.join(fixturesDir, "sample.json"), "utf8")
      );
      expect(decodedData).toEqual(originalData);
    });

    test("should maintain round-trip consistency", () => {
      const scriptFile = path.join(tempDir, "script.hex");
      const decodedFile = path.join(tempDir, "decoded.json");

      // Encode
      const encodeCmd = `node ${cliPath} encode --in ${fixturesDir}/unicode-test.json --out ${scriptFile}`;
      execSync(encodeCmd, { encoding: "utf8" });

      // Decode
      const decodeCmd = `node ${cliPath} decode --in ${scriptFile} --out ${decodedFile}`;
      execSync(decodeCmd, { encoding: "utf8" });

      // Compare
      const original = JSON.parse(
        fs.readFileSync(path.join(fixturesDir, "unicode-test.json"), "utf8")
      );
      const decoded = JSON.parse(fs.readFileSync(decodedFile, "utf8"));

      expect(decoded).toEqual(original);
    });

    test("should handle large payloads", () => {
      const scriptFile = path.join(tempDir, "large-script.hex");
      const decodedFile = path.join(tempDir, "large-decoded.json");

      // Encode large payload
      const encodeCmd = `node ${cliPath} encode --in ${fixturesDir}/large-payload.json --out ${scriptFile}`;
      execSync(encodeCmd, { encoding: "utf8" });

      // Decode it back
      const decodeCmd = `node ${cliPath} decode --in ${scriptFile} --out ${decodedFile}`;
      execSync(decodeCmd, { encoding: "utf8" });

      // Verify consistency
      const original = JSON.parse(
        fs.readFileSync(path.join(fixturesDir, "large-payload.json"), "utf8")
      );
      const decoded = JSON.parse(fs.readFileSync(decodedFile, "utf8"));

      expect(decoded).toEqual(original);
    });

    test("should require all parameters", () => {
      const cmd = `node ${cliPath} decode --in script.hex`;

      expect(() => {
        execSync(cmd, { encoding: "utf8" });
      }).toThrow();
    });

    test("should handle invalid script hex", () => {
      const invalidScriptFile = path.join(tempDir, "invalid.hex");
      fs.writeFileSync(invalidScriptFile, "invalid_hex");

      const outputFile = path.join(tempDir, "output.json");
      const cmd = `node ${cliPath} decode --in ${invalidScriptFile} --out ${outputFile}`;

      expect(() => {
        execSync(cmd, { encoding: "utf8" });
      }).toThrow();
    });

    test("should handle missing script files", () => {
      const outputFile = path.join(tempDir, "output.json");
      const cmd = `node ${cliPath} decode --in nonexistent.hex --out ${outputFile}`;

      expect(() => {
        execSync(cmd, { encoding: "utf8" });
      }).toThrow();
    });
  });

  describe("Help and Version", () => {
    test("should show help information", () => {
      const cmd = `node ${cliPath} --help`;

      const output = execSync(cmd, { encoding: "utf8" });

      expect(output).toContain("Usage:");
      expect(output).toContain("encode");
      expect(output).toContain("decode");
      expect(output).toContain("BSV OP_RETURN builder");
    });

    test("should show version information", () => {
      const cmd = `node ${cliPath} --version`;

      const output = execSync(cmd, { encoding: "utf8" });

      expect(output).toMatch(/\d+\.\d+\.\d+/); // Version number format
    });

    test("should show command-specific help", () => {
      const encodeHelp = execSync(`node ${cliPath} encode --help`, {
        encoding: "utf8",
      });
      const decodeHelp = execSync(`node ${cliPath} decode --help`, {
        encoding: "utf8",
      });

      expect(encodeHelp).toContain("Encode JSON data");
      expect(encodeHelp).toContain("--in");
      expect(encodeHelp).toContain("--out");

      expect(decodeHelp).toContain("Decode OP_RETURN script");
      expect(decodeHelp).toContain("--in");
      expect(decodeHelp).toContain("--out");
    });
  });

  describe("Error Handling", () => {
    test("should provide clear error messages", () => {
      const invalidJsonFile = path.join(tempDir, "invalid.json");
      fs.writeFileSync(invalidJsonFile, "{ broken json");

      const outputFile = path.join(tempDir, "output.hex");
      const cmd = `node ${cliPath} encode --in ${invalidJsonFile} --out ${outputFile}`;

      try {
        execSync(cmd, { encoding: "utf8" });
        fail("Should have thrown an error");
      } catch (error) {
        expect(error.stdout || error.stderr).toContain("error");
      }
    });

    test("should handle file permission errors gracefully", () => {
      const readOnlyFile = path.join(tempDir, "readonly.json");
      fs.writeFileSync(readOnlyFile, '{"test": true}');

      // Try to write to a directory that doesn't exist
      const invalidOutputFile = "/nonexistent/directory/output.hex";
      const cmd = `node ${cliPath} encode --in ${readOnlyFile} --out ${invalidOutputFile}`;

      expect(() => {
        execSync(cmd, { encoding: "utf8" });
      }).toThrow();
    });
  });
});
