--[[
  Cleanup Expired Reservations Lua Script
  
  Finds and cleans up expired UTXO reservations, returning UTXOs to available pool.
  
  KEYS: (none - scans for reservation keys)
  ARGV[1] = current timestamp (for expiry checking)
  
  Returns: number of cleaned up reservations
--]]

local nowMs = tonumber(ARGV[1])
if not nowMs then
  return 0
end

local cleanedCount = 0
local availZset = 'zset:utxos:available'

-- Use SCAN to iterate reservation hashes
local cursor = '0'
repeat
  local scanResult = redis.call('SCAN', cursor, 'MATCH', 'hash:reservation:*', 'COUNT', 100)
  cursor = scanResult[1]
  local keys = scanResult[2]

  for _, reservationHash in ipairs(keys) do
    local expiresAtStr = redis.call('HGET', reservationHash, 'expiresAt')
    local expiresAt = tonumber(expiresAtStr) or 0

    if expiresAt > 0 and expiresAt <= nowMs then
      -- Derive reqId
      local reqId = redis.call('HGET', reservationHash, 'reqId')
      if not reqId then
        -- Fallback: parse from key name
        reqId = string.sub(reservationHash, string.len('hash:reservation:') + 1)
      end
      local reservedSet = 'set:utxos:reserved:' .. reqId

      -- Move members back to available
      local members = redis.call('SMEMBERS', reservedSet)
      for _, m in ipairs(members) do
        local parts = {}
        for part in string.gmatch(m, "[^:]+") do table.insert(parts, part) end
        local sat = tonumber(parts[3]) or 0
        redis.call('ZADD', availZset, sat, m)
      end

      -- Delete reservation data
      redis.call('DEL', reservedSet)
      redis.call('DEL', reservationHash)

      cleanedCount = cleanedCount + 1
    end
  end
until cursor == '0'

return cleanedCount
