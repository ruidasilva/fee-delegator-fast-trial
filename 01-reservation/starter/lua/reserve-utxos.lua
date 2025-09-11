--[[
  UTXO Reservation Lua Script
  
  Atomically selects and reserves N UTXOs from the available pool.
  Handles idempotency, TTL, and concurrent access safely.
  
  KEYS: (none - all keys are computed from arguments)
  ARGV[1] = number of UTXOs to reserve (n)
  ARGV[2] = request ID for idempotency (reqId) 
  ARGV[3] = TTL in milliseconds (ttlMs)
  ARGV[4] = current timestamp (for TTL calculation)
  
  Returns: JSON string with reservation details or error
--]]

-- TODO: Implement the Lua script logic
-- 
-- This script should:
-- 1. Check if reqId already has a reservation (idempotency)
-- 2. If yes, return existing reservation if still valid
-- 3. If no, select N UTXOs from zset:utxos:available
-- 4. Move selected UTXOs to set:utxos:reserved:{reqId}
-- 5. Store reservation metadata in hash:reservation:{reqId}
-- 6. Set TTL on reservation keys
-- 7. Return reservation details as JSON
--
-- Key Redis operations to use:
-- - ZRANGE to select UTXOs by score
-- - ZREM to remove from available set
-- - SADD to add to reserved set
-- - HSET to store metadata
-- - EXPIRE to set TTL
-- - EXISTS to check for existing reservations

-- Placeholder implementation
local n = tonumber(ARGV[1])
local reqId = ARGV[2]
local ttlMs = tonumber(ARGV[3])
local timestamp = tonumber(ARGV[4])

-- Return error for now - implement the actual logic
return redis.call('JSON.SET', 'error', '$', '{"error": "Not implemented yet"}')
