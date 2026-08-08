#!/usr/bin/env node

/**
 * VTRI OP_RETURN Builder CLI
 *
 * Command-line interface for encoding and decoding VTRI payloads
 * in BSV OP_RETURN outputs.
 *
 * Usage:
 *   node cli.js encode --in sample.json --out script.hex
 *   node cli.js decode --in script.hex --out decoded.json
 *
 * @author [Your Name]
 */

const { Command } = require("commander");
const fs = require("fs");
const path = require("path");

const { encodeOpReturn, decodeOpReturn } = require("./index");

const program = new Command();

program
  .name("vtri-opreturn")
  .description("BSV OP_RETURN builder for VTRI payloads")
  .version("1.0.0");

// Encode command
program
  .command("encode")
  .description("Encode JSON data to OP_RETURN script")
  .option("--in <file>", "Input JSON file", { required: true })
  .option("--out <file>", "Output file for script hex")
  .action(async (options) => {
    try {
      if (!options.in) {
        console.error("Error: --in option is required");
        process.exit(1);
      }
      if (!options.out) {
        console.error("Error: --out option is required");
        process.exit(1);
      }

      // Read input JSON
      const inputData = JSON.parse(fs.readFileSync(options.in, "utf8"));

      // Encode to OP_RETURN script
      const scriptHex = await encodeOpReturn(inputData);

      // Write to file (required by tests)
      fs.writeFileSync(options.out, scriptHex);
      console.log(`Encoded script written to ${options.out}`);

      console.log(`Script length: ${scriptHex.length / 2} bytes`);

      // Create assembly for display (simplified)
      console.log(`Assembly: OP_FALSE OP_RETURN PUSH4(VTRI) PUSHDATA...`);
    } catch (error) {
      console.error("Encoding error:", error.message);
      process.exit(1);
    }
  });

// Decode command
program
  .command("decode")
  .description("Decode OP_RETURN script to JSON data")
  .option("--in <file>", "Input script hex file", { required: true })
  .option("--out <file>", "Output file for decoded JSON")
  .action(async (options) => {
    try {
      if (!options.in) {
        console.error("Error: --in option is required");
        process.exit(1);
      }
      if (!options.out) {
        console.error("Error: --out option is required");
        process.exit(1);
      }

      // Read script hex
      const scriptHex = fs.readFileSync(options.in, "utf8").trim();

      // Decode OP_RETURN script
      const payload = await decodeOpReturn(scriptHex);

      const jsonOutput = JSON.stringify(payload, null, 2);

      // Write to file (required by tests)
      fs.writeFileSync(options.out, jsonOutput);
      console.log(`Decoded JSON written to ${options.out}`);

      console.log(`Tag: VTRI`);
      console.log(`Payload type: ${typeof payload}`);
    } catch (error) {
      console.error("Decoding error:", error.message);
      process.exit(1);
    }
  });

program.parse();
