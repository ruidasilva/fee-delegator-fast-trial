# Fee-Delegator Fast Trial - Instructions

## Overview

This is a 3-part technical trial designed to evaluate your ability to work with Bitcoin SV transactions, Redis/Lua scripting, and low-level protocol debugging. The trial is based on our production Fee-Delegator codebase patterns.

## Time Limit

**48 hours from assignment**

Please note your start time and ensure all deliverables are committed within 48 hours.

## Prerequisites

### Required Software

- Node.js LTS (18.x or 20.x)
- Redis 7.x
- Docker and Docker Compose
- Git

### Setup

1. **Start Redis locally:**

```bash
cd trials/fee-delegator-fast-trial
docker compose up -d redis
```

2. **Install dependencies for each task:**

```bash
cd 01-reservation && npm install
cd ../02-tx-debug && npm install
cd ../03-opreturn && npm install
```

3. **Run tests for each task:**

```bash
# Task 1: Redis/Lua UTXO Reservation
cd 01-reservation && npm test

# Task 2: Transaction Debugging
cd 02-tx-debug && npm test

# Task 3: OP_RETURN Builder
cd 03-opreturn && npm test
```

## Tasks Overview

### Task 1: Redis/Lua Atomic UTXO Reservation

- **Folder:** `01-reservation/`
- **Goal:** Implement atomic UTXO selection & reservation with Lua scripts
- **Key Challenge:** Single Redis round-trip, concurrent safety, TTL management

### Task 2: Transaction Debug & Fix

- **Folder:** `02-tx-debug/`
- **Goal:** Diagnose and fix Bitcoin script validation failures
- **Key Challenge:** Identify specific failing rule and produce corrected transaction

### Task 3: BSV OP_RETURN Builder

- **Folder:** `03-opreturn/`
- **Goal:** Build VTRI payload encoder with proper PUSHDATA opcodes
- **Key Challenge:** Exact script byte encoding, gzip compression, round-trip fidelity

## Deliverables

For each task, submit:

1. **Working code** in the `starter/` directory
2. **All tests passing** (`npm test` must succeed)
3. **NOTES.md** file with:
   - Your approach and key decisions
   - Trade-offs considered
   - Known limitations or edge cases
   - Time spent (rough estimate)

## Evaluation Criteria

**Correctness (70%):** All tests pass, edge cases handled, deterministic behavior
**Clarity (20%):** Clean code, good structure, helpful comments, clear NOTES.md
**Speed (10%):** Completion within 48-hour deadline

## Scoring Priority

**Correctness > Clarity > Speed**

It's better to submit 2 perfectly working tasks than 3 partially working ones.

## Docker Compose

A minimal Redis setup is provided:

```yaml
version: "3.8"
services:
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    command: redis-server --appendonly yes
```

## Support

This is a self-contained trial. All necessary patterns and examples are included in the starter code and fixtures. No external documentation should be needed.

## Submission

1. Ensure all tests pass: `npm test` in each task directory
2. Commit your changes with clear commit messages
3. Include timing information in your NOTES.md files
4. Notify when complete with commit hash and total time spent

Good luck! 🚀
