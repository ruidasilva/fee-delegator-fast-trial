# Task 2: BSV Transaction Debugging Instructions

## Overview

This task tests your ability to diagnose and fix Bitcoin SV (BSV) script validation failures. You must implement a transaction debugger that identifies specific rule violations and produces corrected transactions.

⚠️ **CRITICAL: This task enforces Bitcoin SV rules only. Using BTC libraries will result in automatic failure.**

## BSV-Only Requirements

### Forbidden Libraries

- `bitcoinjs-lib` ❌
- `bcoin` ❌
- `bitcore-lib` ❌
- Any BTC-specific libraries ❌

### Required Libraries

- `@bsv/sdk` ✅ (ONLY this library is allowed)

### Forbidden Patterns

- BIP143/SegWit serialization ❌
- BIP341/Taproot features ❌
- Any BTC-specific sighash methods ❌
- Witness data or SegWit transaction formats ❌

🚫 **FIXTURE FORMAT:** All test fixtures use legacy BSV transaction format only. No witness data, no SegWit serialization, no BIP141 features.

## Implementation Steps

### 1. Environment Setup

```bash
cd trials/fee-delegator-fast-trial/02-tx-debug
npm install
npm run validate-bsv  # Must pass before starting
```

### 2. Core Implementation

Implement the following files using **ONLY** `@bsv/sdk`:

#### `starter/transaction-debugger.js`

```javascript
const { Transaction, Script, Hash, Signature } = require("@bsv/sdk");

class TransactionDebugger {
  async diagnose(txHex, prevouts) {
    // Use Transaction.fromHex(txHex) - BSV SDK only
    // Return: { valid, failingInputIndex, rule, explanation }
  }

  async fix(txHex, prevouts) {
    // Use BSV SDK to fix the transaction
    // Return: corrected transaction hex using tx.toHex()
  }
}
```

#### `starter/cli.js`

```javascript
// Implement CLI commands:
// - node cli.js diagnose --tx file.hex --prevouts file.json
// - node cli.js fix --tx file.hex --prevouts file.json --out fixed.hex
// - node cli.js validate-bsv  # BSV compliance check
```

### 3. BSV-Specific Rules to Implement

#### NULLDUMMY

- **Issue:** OP_CHECKMULTISIG missing null dummy (OP_0)
- **Fix:** Add OP_0 as first element in scriptSig
- **BSV SDK:** Use Script.fromASM() with 'OP_0'

#### NONLOW_S

- **Issue:** Signature S value is not canonical (low)
- **Fix:** Convert to low S using BSV SDK
- **BSV SDK:** Use signature.isLowS() and signature.toLowS()

#### WRONG_SIGHASH

- **Issue:** Sighash type mismatch
- **Fix:** Correct the sighash byte in signature
- **BSV SDK:** Use tx.sighash() with proper BSV sighash

#### INVALID_DER

- **Issue:** Signature not properly DER encoded
- **Fix:** Re-encode signature using BSV SDK
- **BSV SDK:** Use Signature.fromDER() and signature.toDER()

### 4. Testing

```bash
# Run all tests
npm test

# Test specific components
npm test -- --testNamePattern="BSV"
npm test -- --testNamePattern="Advanced Coverage"

# Validate BSV compliance
npm run validate-bsv
```

### 5. Verification

Your implementation must pass:

1. **BSV Compliance Check**

   ```bash
   npm run validate-bsv
   # Must output: "✅ All files pass BSV-only validation!"
   ```

2. **Basic Functionality**

   ```bash
   node starter/cli.js diagnose --tx fixtures/failing_tx.hex --prevouts fixtures/prevouts.json
   # Should output: "Rule: NULLDUMMY"

   node starter/cli.js fix --tx fixtures/failing_tx.hex --prevouts fixtures/prevouts.json --out fixed.hex
   # Should create valid fixed transaction
   ```

3. **All Tests Pass**
   ```bash
   npm test
   # All test suites must pass
   ```

## Common Pitfalls

### ❌ Using BTC Libraries

```javascript
// WRONG - Will cause automatic failure
const bitcoin = require("bitcoinjs-lib");
const tx = bitcoin.Transaction.fromHex(txHex);
```

### ✅ Using BSV SDK

```javascript
// CORRECT - BSV SDK only
const { Transaction } = require("@bsv/sdk");
const tx = Transaction.fromHex(txHex);
```

### ❌ BTC Sighash Serialization

```javascript
// WRONG - BIP143/SegWit serialization
const sighash = tx.hashForSignature(index, script, value, hashType);
```

### ✅ BSV Sighash Serialization

```javascript
// CORRECT - BSV sighash method
const sighash = tx.sighash(index, script, value, hashType);
```

## Debugging Tips

### 1. BSV Compliance Issues

```bash
npm run validate-bsv
# Check output for forbidden imports or patterns
```

### 2. Transaction Parsing Issues

```javascript
// Debug transaction structure
const tx = Transaction.fromHex(txHex);
console.log("Inputs:", tx.inputs.length);
console.log("Outputs:", tx.outputs.length);
console.log("Version:", tx.version);
```

### 3. Script Validation Issues

```javascript
// Debug script elements
const scriptSig = tx.inputs[0].unlockingScript;
console.log("Script chunks:", scriptSig.chunks);
console.log("Script ASM:", scriptSig.toASM());
```

### 4. Signature Issues

```javascript
// Debug signature validation
const signature = Signature.fromDER(derBytes);
console.log("Is low S:", signature.isLowS());
console.log("DER valid:", signature.toDER());
```

## Performance Requirements

- **Diagnosis:** < 100ms for typical transactions
- **Fixing:** < 500ms for typical transactions
- **Simple transactions:** < 50ms total cycle time
- **Memory:** Handle up to 1MB transactions

## Success Criteria

1. ✅ **BSV compliance verified** - `npm run validate-bsv` passes
2. ✅ **CLI functionality** - Both diagnose and fix commands work
3. ✅ **Correct diagnosis** - Identifies exact failing input and rule
4. ✅ **Valid fixes** - Fixed transactions pass BSV validation
5. ✅ **Deterministic output** - Same input always produces same output
6. ✅ **All tests pass** - Including Advanced Coverage suite
7. ✅ **Performance targets met** - Within specified time limits

## Getting Help

If you encounter issues:

1. **Check BSV compliance first:**

   ```bash
   npm run validate-bsv
   ```

2. **Review BSV SDK documentation:**
   - Focus on Transaction, Script, Hash, Signature classes
   - Understand BSV-specific sighash serialization

3. **Run specific tests:**

   ```bash
   npm test -- --testNamePattern="NULLDUMMY"
   npm test -- --testNamePattern="BSV-Only"
   ```

4. **Debug with fixtures:**
   ```bash
   node starter/cli.js diagnose --tx fixtures/failing_tx.hex --prevouts fixtures/prevouts.json --skip-validation
   ```

Remember: **Correctness > Clarity > Speed**. Focus on getting the BSV validation rules right before optimizing for performance.
