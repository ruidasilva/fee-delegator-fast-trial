#!/usr/bin/env node

/**
 * BSV Transaction Debugger CLI
 * 
 * Diagnoses and fixes script validation failures in BSV transactions.
 * Uses ONLY @bsv/sdk - NO bitcoinjs-lib or other BTC libraries allowed.
 * Based on production Fee-Delegator debugging tools.
 * 
 * ⚠️ IMPORTANT: This tool enforces Bitcoin SV rules only.
 * BTC libraries like bitcoinjs-lib are forbidden and will cause failures.
 * 
 * Usage:
 *   node cli.js diagnose --tx failing_tx.hex --prevouts prevouts.json
 *   node cli.js fix --tx failing_tx.hex --prevouts prevouts.json --out fixed.hex
 *   node cli.js validate-bsv  # Check for forbidden BTC libraries
 * 
 * @author BSV Developer
 */

const { Command } = require('commander');
const fs = require('fs');
const path = require('path');

const TransactionDebugger = require('./transaction-debugger');

// BSV-only validation
function validateBSVOnly() {
  console.log('🔍 Validating BSV-only compliance...');
  
  const forbiddenModules = ['bitcoinjs-lib', 'bcoin', 'bitcore-lib'];
  const violations = [];
  
  forbiddenModules.forEach(module => {
    try {
      require.resolve(module);
      violations.push(module);
    } catch (e) {
      // Module not found is good
    }
  });
  
  if (violations.length > 0) {
    console.error('❌ BSV-only validation FAILED!');
    console.error('   Forbidden BTC libraries detected:');
    violations.forEach(lib => console.error(`   - ${lib}`));
    console.error('\n🚨 This task requires Bitcoin SV rules only.');
    console.error('   Remove BTC libraries and use @bsv/sdk exclusively.');
    process.exit(1);
  }
  
  console.log('✅ BSV-only validation passed!');
  console.log('   Using @bsv/sdk for Bitcoin SV compliance.\n');
}

const program = new Command();

program
  .name('tx-debug')
  .description('BSV transaction script validation debugger (BSV ONLY)')
  .version('1.0.0');

// BSV validation command
program
  .command('validate-bsv')
  .description('Validate BSV-only compliance (no BTC libraries)')
  .action(() => {
    validateBSVOnly();
  });

// Diagnose command
program
  .command('diagnose')
  .description('Diagnose BSV script validation failure')
  .requiredOption('--tx <file>', 'Transaction hex file')
  .requiredOption('--prevouts <file>', 'Prevouts JSON file')
  .option('--skip-validation', 'Skip BSV-only validation check')
  .action(async (options) => {
    try {
      // Validate BSV-only compliance first
      if (!options.skipValidation) {
        validateBSVOnly();
      }
      
      const txHex = fs.readFileSync(options.tx, 'utf8').trim();
      const prevouts = JSON.parse(fs.readFileSync(options.prevouts, 'utf8'));
      
      console.log('🔍 Diagnosing BSV transaction...');
      const debugger = new TransactionDebugger();
      const diagnosis = await debugger.diagnose(txHex, prevouts);
      
      if (diagnosis.valid) {
        console.log('✅ Transaction is valid - no BSV rule violations found');
        return;
      }
      
      console.log('\n❌ BSV Script Validation Failure:');
      console.log(`   Failing Input Index: ${diagnosis.failingInputIndex}`);
      console.log(`   Rule: ${diagnosis.rule}`);
      console.log(`   Explanation: ${diagnosis.explanation}`);
      
    } catch (error) {
      console.error('❌ Diagnosis Error:', error.message);
      process.exit(1);
    }
  });

// Fix command
program
  .command('fix')
  .description('Fix BSV script validation failure')
  .requiredOption('--tx <file>', 'Transaction hex file')
  .requiredOption('--prevouts <file>', 'Prevouts JSON file')
  .requiredOption('--out <file>', 'Output file for fixed transaction')
  .option('--skip-validation', 'Skip BSV-only validation check')
  .action(async (options) => {
    try {
      // Validate BSV-only compliance first
      if (!options.skipValidation) {
        validateBSVOnly();
      }
      
      const txHex = fs.readFileSync(options.tx, 'utf8').trim();
      const prevouts = JSON.parse(fs.readFileSync(options.prevouts, 'utf8'));
      
      console.log('🔧 Fixing BSV transaction...');
      const debugger = new TransactionDebugger();
      const fixedTx = await debugger.fix(txHex, prevouts);
      
      fs.writeFileSync(options.out, fixedTx);
      console.log(`✅ Fixed BSV transaction written to ${options.out}`);
      
      // Verify the fix worked
      console.log('\n🔍 Verifying fix...');
      const verification = await debugger.diagnose(fixedTx, prevouts);
      if (verification.valid) {
        console.log('✅ Fix verified - transaction now passes BSV validation');
      } else {
        console.log('⚠️  Fix verification failed - manual review needed');
        console.log(`   Remaining issue: ${verification.rule} - ${verification.explanation}`);
      }
      
    } catch (error) {
      console.error('❌ Fix Error:', error.message);
      process.exit(1);
    }
  });

program.parse();
