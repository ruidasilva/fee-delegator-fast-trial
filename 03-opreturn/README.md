# Task 3: BSV OP_RETURN Builder (VTRI payload)

## Goal

Implement an OP_FALSE OP_RETURN output builder for VTRI payloads with proper gzip compression, base64 encoding, and minimal push opcodes.

This simulates the payload encoding system used in production BSV applications for data storage on-chain.

## Encoding Specification

### Output Script Format

```
OP_FALSE OP_RETURN PUSHDATA("VTRI") PUSHDATA(<payload>)
```

Where:

- **OP_FALSE** (0x00) - Standard prefix for data outputs
- **OP_RETURN** (0x6a) - Marks output as unspendable data
- **PUSHDATA("VTRI")** - 4-byte tag identifying the payload type
- **PUSHDATA(<payload>)** - Compressed and encoded JSON data

### Payload Processing

```
Input JSON → JSON.stringify() → gzip() → base64() → PUSHDATA
```

1. **Stringify**: Convert input object to JSON string
2. **Compress**: Apply gzip compression (standard deflate)
3. **Encode**: Convert to base64 using standard alphabet
4. **Push**: Use minimal push opcodes for the data

## Required Interface

Implement the following functions:

```javascript
// Build OP_RETURN output script
function buildOpReturnOutput(data) {
  return {
    scriptHex: string, // Complete script in hex format
    asm: string, // Human-readable assembly
  };
}

// Decode OP_RETURN output script
function decodeOpReturnOutput(scriptHex) {
  return {
    tag: "VTRI",
    payload: any, // Round-tripped JSON object
  };
}
```

## CLI Interface

Implement a command-line tool:

### Encode Mode

```bash
node cli.js encode --in fixtures/sample.json --out out/script.hex
```

### Decode Mode

```bash
node cli.js decode --in out/script.hex --out out/decoded.json
```

## Push Opcode Rules

Use minimal push opcodes based on data size:

- **1-75 bytes**: Direct push (0x01-0x4b)
- **76-255 bytes**: OP_PUSHDATA1 (0x4c + 1 byte length)
- **256-65535 bytes**: OP_PUSHDATA2 (0x4d + 2 byte length LE)
- **65536+ bytes**: OP_PUSHDATA4 (0x4e + 4 byte length LE)

### Example Script Assembly

```
OP_FALSE OP_RETURN
PUSH4("VTRI")
PUSHDATA1(base64_compressed_payload)
```

### Example Script Hex

```
006a0456545249 4c82 <base64_data_hex>
```

Where:

- `00` = OP_FALSE
- `6a` = OP_RETURN
- `04` = PUSH4 (4 bytes)
- `56545249` = "VTRI" in hex
- `4c` = OP_PUSHDATA1
- `82` = 130 bytes length
- `<data>` = base64 payload in hex

## Size Limits

- **Maximum payload**: 100 KB before compression
- **Recommended**: Keep final script under 10 KB for efficiency
- **Tag validation**: Must be exactly "VTRI"

## Test Coverage

Your tests must verify:

1. **Exact Script Bytes**
   - Scripts match expected hex in fixtures
   - Proper push opcode selection
   - Correct data length encoding

2. **Round-Trip Fidelity**
   - encode(decode(data)) === data
   - Handles various JSON structures
   - Preserves data types and precision

3. **Edge Cases**
   - Empty objects and arrays
   - Unicode characters
   - Large payloads
   - Invalid inputs

4. **Tag Validation**
   - Rejects non-VTRI tags
   - Proper error handling
   - Case sensitivity

## Fixtures

The `fixtures/` directory contains:

- **`sample.json`** - Test JSON data for encoding
- **`expected-scripts.json`** - Expected script hex outputs
- **`unicode-test.json`** - Unicode character test cases
- **`large-payload.json`** - Size limit test data

## Performance Requirements

- **Encoding**: Complete within 50ms for typical payloads
- **Decoding**: Complete within 30ms for typical scripts
- **Memory**: Handle payloads up to 100 KB efficiently

## Acceptance Criteria

✅ Scripts match expected hex exactly  
✅ Round-trip encode/decode is lossless  
✅ Proper push opcodes for all sizes  
✅ CLI interface works as specified  
✅ All tests pass (`npm test`)  
✅ Handles Unicode and edge cases  
✅ Rejects invalid tags gracefully

## Implementation Notes

### Gzip Compression

- Use Node.js built-in `zlib.gzip()` and `zlib.gunzip()`
- Standard compression level (default)
- Proper error handling for malformed data

### Base64 Encoding

- Use standard alphabet (A-Z, a-z, 0-9, +, /)
- Include padding (=) as needed
- Handle both encode and decode operations

### Script Construction

- Use proper Bitcoin script opcodes
- Ensure minimal push operations
- Validate script structure before returning

### Error Handling

- Clear error messages for invalid inputs
- Graceful handling of compression failures
- Proper validation of decoded data

## Getting Started

1. Review the sample JSON and expected outputs
2. Implement the core encoding/decoding functions
3. Build the CLI interface
4. Ensure all tests pass
5. Verify round-trip consistency

## Common Pitfalls

1. **Incorrect Push Opcodes**: Not using minimal encoding
2. **Endianness**: Length fields in PUSHDATA2/4 are little-endian
3. **Base64 Padding**: Ensure proper padding for all inputs
4. **Gzip Headers**: Use standard gzip format, not raw deflate
5. **Unicode Handling**: Proper UTF-8 encoding/decoding
