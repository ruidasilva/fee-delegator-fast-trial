# Fee-Delegator Fast Trial

A comprehensive 3-part technical trial for evaluating Bitcoin SV development skills, based on production Fee-Delegator service patterns.

## Overview

This trial evaluates candidates across three critical areas of Bitcoin application development:

1. **Redis/Lua Performance** - High-concurrency UTXO management
2. **Bitcoin Protocol** - Transaction debugging and script validation
3. **Data Encoding** - On-chain payload storage with OP_RETURN

## Quick Start

```bash
# Start Redis for Task 1
docker compose up -d redis

# Run all tests
cd 01-reservation && npm test
cd ../02-tx-debug && npm test
cd ../03-opreturn && npm test
```

## Structure

```
fee-delegator-fast-trial/
├── README.md                    # This file
├── INSTRUCTIONS.md              # Complete trial instructions
├── SCORING.md                   # Detailed scoring rubric
├── docker-compose.yml           # Redis setup
│
├── 01-reservation/              # Task 1: Redis/Lua UTXO Reservation
│   ├── README.md               # Task-specific instructions
│   ├── SOLUTION_GUIDE.md       # Implementation guidance
│   ├── package.json            # Dependencies and scripts
│   ├── starter/                # Implementation stubs
│   │   ├── index.js           # Main UtxoReservationManager class
│   │   └── lua/               # Lua scripts for Redis
│   ├── tests/                  # Comprehensive test suite
│   ├── fixtures/               # Test data and expected results
│   └── ...
│
├── 02-tx-debug/                # Task 2: Transaction Debugging
│   ├── README.md               # Task-specific instructions
│   ├── SOLUTION_GUIDE.md       # Implementation guidance
│   ├── package.json            # Dependencies and scripts
│   ├── starter/                # Implementation stubs
│   │   ├── cli.js             # Command-line interface
│   │   └── transaction-debugger.js # Core debugging logic
│   ├── tests/                  # Comprehensive test suite
│   ├── fixtures/               # Failing transaction and expected fixes
│   └── ...
│
└── 03-opreturn/                # Task 3: OP_RETURN Builder
    ├── README.md               # Task-specific instructions
    ├── SOLUTION_GUIDE.md       # Implementation guidance
    ├── package.json            # Dependencies and scripts
    ├── starter/                # Implementation stubs
    │   ├── index.js           # VtriOpReturnBuilder class
    │   └── cli.js             # Command-line interface
    ├── tests/                  # Comprehensive test suite
    ├── fixtures/               # Sample data and expected outputs
    └── ...
```

## Tasks Summary

### Task 1: Redis/Lua Atomic UTXO Reservation

**Goal:** Implement atomic UTXO selection & reservation using Redis + Lua scripts  
**Key Challenge:** Single round-trip, concurrent safety, TTL management  
**Technologies:** Node.js, Redis, Lua  
**Time Estimate:** 12-16 hours

### Task 2: Transaction Debugging & Fixing

**Goal:** Diagnose script validation failures and produce corrected transactions  
**Key Challenge:** Identify specific failing rule and apply appropriate fix  
**Technologies:** Node.js, BSV libraries (@bsv/sdk ONLY)  
**Time Estimate:** 8-12 hours

### Task 3: BSV OP_RETURN Builder

**Goal:** Build VTRI payload encoder with gzip compression and proper push opcodes  
**Key Challenge:** Exact script byte encoding, round-trip fidelity  
**Technologies:** Node.js, gzip, base64, Bitcoin script construction  
**Time Estimate:** 6-10 hours

## Evaluation Criteria

**Correctness (70%):** All tests pass, edge cases handled, deterministic behavior  
**Clarity (20%):** Clean code, good structure, clear documentation  
**Speed (10%):** Completion within 48-hour deadline

## Success Indicators

- ✅ All tests pass without modification
- ✅ CLI tools work as specified
- ✅ Performance requirements met
- ✅ Edge cases handled gracefully
- ✅ Clear NOTES.md for each task

## Technologies Used

- **Node.js LTS** (18.x or 20.x)
- **Redis 7.x** with Lua scripting
- **BSV Libraries** (@bsv/sdk for Task 2)
- **Jest** for testing
- **Commander.js** for CLI tools
- **Docker** for Redis setup

## Getting Help

This is a self-contained trial. All necessary patterns, examples, and guidance are included in:

- Task-specific README.md files
- SOLUTION_GUIDE.md files with implementation hints
- Comprehensive test suites showing expected behavior
- Fixture files with sample inputs and outputs

## Submission

1. Complete implementation for each task
2. Ensure all tests pass: `npm test` in each directory
3. Create NOTES.md file for each task with your approach
4. Commit all changes with clear commit messages
5. Report total time spent

## Questions?

Review the SOLUTION_GUIDE.md files for implementation guidance. The trial is designed to be completed independently with the provided materials.

Good luck! 🚀
