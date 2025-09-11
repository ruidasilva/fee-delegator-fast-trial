# Task 1: Redis/Lua Atomic UTXO Reservation

## Goal

Implement atomic UTXO selection & reservation with a single Lua round-trip to Redis. This simulates the high-performance UTXO management system used in our production Fee-Delegator service.

## Required Interface

Implement the following TypeScript interface (or equivalent in your preferred language):

```typescript
interface UtxoReservationManager {
  // Select N spendable UTXOs, reserve them under reqId with TTL (ms).
  // Returns {utxos, totalSatoshis, reservationId} or throws if insufficient.
  reserveUtxos(
    n: number,
    reqId: string,
    ttlMs: number
  ): Promise<{
    utxos: Array<{ txid: string; vout: number; satoshis: number }>;
    totalSatoshis: number;
    reservationId: string;
  }>;

  // Commit or rollback an existing reservation by reqId (idempotent).
  commitReservation(reqId: string): Promise<void>;
  rollbackReservation(reqId: string): Promise<void>;
}
```

## Redis Data Model

Your implementation should use this Redis key structure:

- **`zset:utxos:available`** - Sorted set of available UTXOs (score = satoshi value)
- **`set:utxos:reserved:{reqId}`** - Set of UTXOs reserved for a specific request
- **`hash:reservation:{reqId}`** - Reservation metadata (timestamp, ttl, count, etc.)
- **Per-UTXO keys** - Optional additional metadata storage

### UTXO Key Format

```
{txid}:{vout}:{satoshis}
```

## Lua Script Requirements

Create **one primary Lua script** that handles the reservation atomically:

1. **Select UTXOs** until target count is reached
2. **Verify availability** (not already reserved)
3. **Move to reserved set** under reqId
4. **Set TTL** for automatic cleanup
5. **Return selection** or error if insufficient

### Idempotency Requirement

If called again with the same `reqId` within TTL, should return the same result without double-reserving.

## Performance Budget

- **p50 latency target:** < 5ms for reservation
- **Single round-trip:** Use EVALSHA, no multiple Redis calls
- **Concurrent safety:** Handle multiple simultaneous reservations

## Test Coverage

Your tests must cover:

1. **Basic reservation** - Select N UTXOs successfully
2. **Insufficient UTXOs** - Proper error when not enough available
3. **Concurrent reservations** - No double-reserve under load
4. **Idempotent re-calls** - Same reqId returns same result
5. **TTL expiry** - Expired reservations auto-release
6. **Commit/rollback** - Proper state transitions

## Fixtures

The `fixtures/` directory contains:

- `sample-utxos.json` - Test UTXO data to load into Redis
- `redis-setup.lua` - Helper script to populate test data
- `expected-results.json` - Expected outputs for various test scenarios

## Acceptance Criteria

✅ All tests pass (`npm test`)  
✅ Single network round-trip for reservation path  
✅ Handles concurrent access correctly  
✅ Proper TTL cleanup (no memory leaks)  
✅ Idempotent behavior with same reqId  
✅ Clear error messages for edge cases

## Implementation Notes

- Use Redis 7.x Lua 5.1 dialect
- Prefer atomic operations over multiple commands
- Handle Redis connection failures gracefully
- Include timing logs for performance verification

## Getting Started

1. Review the starter code in `starter/`
2. Examine fixtures in `fixtures/`
3. Run initial tests: `npm test`
4. Implement the missing functionality
5. Ensure all tests pass
