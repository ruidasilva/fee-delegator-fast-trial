/**
 * BSV OP_RETURN Builder for VTRI Payloads
 *
 * Implements gzip compression and proper Bitcoin script construction
 * for storing JSON data on the BSV blockchain using only Node.js built-ins.
 *
 * ⚠️ BSV-ONLY: No bitcoinjs-lib, bitcore-lib, or bsv library dependencies
 */

const zlib = require("zlib");
const { promisify } = require("util");

const gzip = promisify(zlib.gzip);
const gunzip = promisify(zlib.gunzip);

// Export simple functions for the required interface
async function encodeOpReturn(obj) {
  const builder = new VtriOpReturnBuilder();
  const result = await builder.buildOpReturnOutput(obj);
  return result.scriptHex;
}

async function decodeOpReturn(hex) {
  const builder = new VtriOpReturnBuilder();
  const result = await builder.decodeOpReturnOutput(hex);
  return result.payload;
}

class VtriOpReturnBuilder {
  constructor() {
    this.tag = "VTRI";
    this.maxPayloadSize = 100 * 1024; // 100 KB
  }

  /**
   * Build OP_RETURN output script from JSON data
   *
   * @param {any} data - JSON data to encode
   * @returns {Object} Script hex and assembly
   */
  async buildOpReturnOutput(data) {
    // TODO: Implement OP_RETURN script building
    //
    // This should:
    // 1. Validate input data
    // 2. Convert to JSON string and compress with gzip
    // 3. Build Bitcoin script: OP_FALSE OP_RETURN PUSH("VTRI") PUSHDATA(compressed)
    // 4. Return { scriptHex, asm }

    throw new Error("Not implemented yet");
  }

  /**
   * Decode OP_RETURN output script to extract VTRI payload
   *
   * @param {string} scriptHex - Script hex to decode
   * @returns {Object} Decoded payload with tag validation
   */
  async decodeOpReturnOutput(scriptHex) {
    // TODO: Implement OP_RETURN script decoding
    //
    // This should:
    // 1. Validate script format
    // 2. Extract and validate VTRI tag
    // 3. Extract payload data
    // 4. Decompress and parse JSON
    // 5. Return { tag, payload }

    throw new Error("Not implemented yet");
  }

  /**
   * Create minimal push opcode for data
   *
   * @param {Buffer} data - Data to push
   * @returns {Buffer} Complete push operation
   */
  createPushData(data) {
    // TODO: Implement minimal push opcodes
    //
    // Rules:
    // - 1-75 bytes: Direct push (0x01-0x4b)
    // - 76-255 bytes: OP_PUSHDATA1 (0x4c + 1 byte length)
    // - 256-65535 bytes: OP_PUSHDATA2 (0x4d + 2 byte length LE)
    // - 65536+ bytes: OP_PUSHDATA4 (0x4e + 4 byte length LE)

    const length = data.length;

    if (length <= 75) {
      // Direct push
      return Buffer.concat([Buffer.from([length]), data]);
    } else if (length <= 255) {
      // OP_PUSHDATA1
      return Buffer.concat([Buffer.from([0x4c, length]), data]);
    } else if (length <= 65535) {
      // OP_PUSHDATA2 (little-endian)
      const lengthBuffer = Buffer.allocUnsafe(2);
      lengthBuffer.writeUInt16LE(length, 0);
      return Buffer.concat([Buffer.from([0x4d]), lengthBuffer, data]);
    } else {
      // OP_PUSHDATA4 (little-endian)
      const lengthBuffer = Buffer.allocUnsafe(4);
      lengthBuffer.writeUInt32LE(length, 0);
      return Buffer.concat([Buffer.from([0x4e]), lengthBuffer, data]);
    }
  }

  /**
   * Parse push opcode and extract data
   *
   * @param {Buffer} script - Script buffer
   * @param {number} offset - Current offset in script
   * @returns {Object} Extracted data and new offset
   */
  parsePushData(script, offset) {
    if (offset >= script.length) {
      throw new Error("Script offset out of bounds");
    }

    const opcode = script[offset];
    let dataLength;
    let dataOffset;

    if (opcode >= 1 && opcode <= 75) {
      // Direct push (1-75 bytes)
      dataLength = opcode;
      dataOffset = offset + 1;
    } else if (opcode === 0x4c) {
      // OP_PUSHDATA1 (next 1 byte is length)
      if (offset + 1 >= script.length) {
        throw new Error("Invalid PUSHDATA1: missing length byte");
      }
      dataLength = script[offset + 1];
      dataOffset = offset + 2;
    } else if (opcode === 0x4d) {
      // OP_PUSHDATA2 (next 2 bytes are length, little-endian)
      if (offset + 2 >= script.length) {
        throw new Error("Invalid PUSHDATA2: missing length bytes");
      }
      dataLength = script.readUInt16LE(offset + 1);
      dataOffset = offset + 3;
    } else if (opcode === 0x4e) {
      // OP_PUSHDATA4 (next 4 bytes are length, little-endian)
      if (offset + 4 >= script.length) {
        throw new Error("Invalid PUSHDATA4: missing length bytes");
      }
      dataLength = script.readUInt32LE(offset + 1);
      dataOffset = offset + 5;
    } else {
      throw new Error(`Invalid push opcode: 0x${opcode.toString(16)}`);
    }

    // Extract the data
    if (dataOffset + dataLength > script.length) {
      throw new Error("Invalid push data: length exceeds script bounds");
    }

    const data = script.slice(dataOffset, dataOffset + dataLength);
    const newOffset = dataOffset + dataLength;

    return {
      data,
      offset: newOffset,
    };
  }

  /**
   * Compress JSON data with gzip
   *
   * @param {any} data - Data to compress
   * @returns {Promise<Buffer>} Compressed data
   */
  async compressData(data) {
    // TODO: Implement gzip compression
    //
    // This should:
    // 1. Convert data to JSON string
    // 2. Apply gzip compression
    // 3. Return compressed buffer
    // 4. Handle compression errors

    const jsonString = JSON.stringify(data);
    const buffer = Buffer.from(jsonString, "utf8");
    return await gzip(buffer);
  }

  /**
   * Decompress gzip data to JSON
   *
   * @param {Buffer} compressedData - Compressed data buffer
   * @returns {Promise<any>} Decompressed JSON data
   */
  async decompressData(compressedData) {
    // TODO: Implement gzip decompression
    //
    // This should:
    // 1. Decompress the buffer
    // 2. Convert to string
    // 3. Parse as JSON
    // 4. Handle decompression/parsing errors

    const decompressed = await gunzip(compressedData);
    const jsonString = decompressed.toString("utf8");
    return JSON.parse(jsonString);
  }

  /**
   * Create human-readable script assembly
   *
   * @param {Buffer} scriptBuffer - Script buffer
   * @returns {string} Assembly representation
   */
  createAssembly(scriptBuffer) {
    // TODO: Implement script assembly generation
    //
    // This should create human-readable representation like:
    // "OP_FALSE OP_RETURN PUSH4(VTRI) PUSHDATA1(<base64_data>)"

    const assembly = [];
    let offset = 0;

    while (offset < scriptBuffer.length) {
      const opcode = scriptBuffer[offset];

      if (opcode === 0x00) {
        assembly.push("OP_FALSE");
        offset++;
      } else if (opcode === 0x6a) {
        assembly.push("OP_RETURN");
        offset++;
      } else if (opcode >= 1 && opcode <= 75) {
        // Direct push
        const data = scriptBuffer.slice(offset + 1, offset + 1 + opcode);
        assembly.push(`PUSH${opcode}(${data.toString("hex")})`);
        offset += 1 + opcode;
      } else if (opcode === 0x4c) {
        // OP_PUSHDATA1
        const length = scriptBuffer[offset + 1];
        const data = scriptBuffer.slice(offset + 2, offset + 2 + length);
        assembly.push(`PUSHDATA1(${data.toString("hex")})`);
        offset += 2 + length;
      } else {
        // Handle other opcodes as needed
        assembly.push(`OP_${opcode.toString(16).toUpperCase()}`);
        offset++;
      }
    }

    return assembly.join(" ");
  }

  /**
   * Validate input data size and format
   *
   * @param {any} data - Data to validate
   * @throws {Error} If validation fails
   */
  validateInput(data) {
    if (data === null || data === undefined) {
      throw new Error("Input data cannot be null or undefined");
    }

    // Check serialized size
    const jsonString = JSON.stringify(data);
    const byteLength = Buffer.byteLength(jsonString, "utf8");

    if (byteLength > this.maxPayloadSize) {
      throw new Error(
        `Payload too large: ${byteLength} bytes (max: ${this.maxPayloadSize})`
      );
    }
  }

  /**
   * Validate script format for VTRI OP_RETURN
   *
   * @param {string} scriptHex - Script hex to validate
   * @throws {Error} If validation fails
   */
  validateScript(scriptHex) {
    if (!scriptHex || typeof scriptHex !== "string") {
      throw new Error("Script hex must be a non-empty string");
    }

    if (!/^[0-9a-fA-F]+$/.test(scriptHex)) {
      throw new Error("Script hex contains invalid characters");
    }

    if (scriptHex.length % 2 !== 0) {
      throw new Error("Script hex must have even length");
    }

    const buffer = Buffer.from(scriptHex, "hex");

    // Must start with OP_FALSE OP_RETURN
    if (buffer.length < 2 || buffer[0] !== 0x00 || buffer[1] !== 0x6a) {
      throw new Error("Script must start with OP_FALSE OP_RETURN");
    }
  }
}

module.exports = {
  encodeOpReturn,
  decodeOpReturn,
  VtriOpReturnBuilder,
};
