--[[
  Redis Setup Script for UTXO Reservation Tests
  
  Populates Redis with test UTXO data for consistent testing.
  Run this before each test suite to ensure clean state.
--]]

-- Clear existing data
redis.call('FLUSHDB')

-- Sample UTXOs to load (matches sample-utxos.json)
local utxos = {
  {txid = "a1b2c3d4e5f6789012345678901234567890123456789012345678901234567890", vout = 0, satoshis = 1000},
  {txid = "b2c3d4e5f6789012345678901234567890123456789012345678901234567890a1", vout = 1, satoshis = 2000},
  {txid = "c3d4e5f6789012345678901234567890123456789012345678901234567890a1b2", vout = 0, satoshis = 1500},
  {txid = "d4e5f6789012345678901234567890123456789012345678901234567890a1b2c3", vout = 2, satoshis = 3000},
  {txid = "e5f6789012345678901234567890123456789012345678901234567890a1b2c3d4", vout = 1, satoshis = 500},
  {txid = "f6789012345678901234567890123456789012345678901234567890a1b2c3d4e5", vout = 0, satoshis = 4000},
  {txid = "789012345678901234567890123456789012345678901234567890a1b2c3d4e5f6", vout = 3, satoshis = 1200},
  {txid = "89012345678901234567890123456789012345678901234567890a1b2c3d4e5f67", vout = 1, satoshis = 800},
  {txid = "9012345678901234567890123456789012345678901234567890a1b2c3d4e5f678", vout = 0, satoshis = 2500},
  {txid = "012345678901234567890123456789012345678901234567890a1b2c3d4e5f6789", vout = 2, satoshis = 1800}
}

-- Add UTXOs to available sorted set (sorted by satoshi value for optimal selection)
for _, utxo in ipairs(utxos) do
  local utxoKey = utxo.txid .. ":" .. utxo.vout .. ":" .. utxo.satoshis
  redis.call('ZADD', 'zset:utxos:available', utxo.satoshis, utxoKey)
end

-- Initialize stats
redis.call('HSET', 'hash:utxo:stats', 
  'available', #utxos,
  'reserved', 0,
  'spent', 0,
  'total', #utxos
)

return "Setup complete: " .. #utxos .. " UTXOs loaded"
