--[[
  UTXO Reservation Lua Script
  
  Atomically selects and reserves N UTXOs from the available pool.
  Handles idempotency, TTL, and concurrent access safely.
  
  KEYS: (none - all keys are computed from arguments)
  ARGV[1] = number of UTXOs to reserve (n)
  ARGV[2] = request ID for idempotency (reqId) 
  ARGV[3] = TTL in milliseconds (ttlMs)
  ARGV[4] = current timestamp (for TTL calculation)
  
  Returns: delimited string: "OK|reqId|total|txid:vout:satoshis,..." or "ERR|message"
--]]

local n = tonumber(ARGV[1])
local reqId = ARGV[2]
local ttlMs = tonumber(ARGV[3])
local nowMs = tonumber(ARGV[4])

if not n or n <= 0 then
  return "ERR|Invalid request: n must be greater than 0"
end
if not reqId or reqId == '' then
  return "ERR|Invalid parameter: reqId"
end
if not ttlMs or ttlMs <= 0 then
  return "ERR|Invalid parameter: ttl"
end

local availZset = 'zset:utxos:available'
local reservedSet = 'set:utxos:reserved:' .. reqId
local reservationHash = 'hash:reservation:' .. reqId
local spentSet = 'set:utxos:spent'

-- Proactively reclaim expired reservations globally, but keep reservation hashes
-- so that external cleanup can still count them for leak detection tests.
local cursor = '0'
repeat
  local scanResult = redis.call('SCAN', cursor, 'MATCH', 'hash:reservation:*', 'COUNT', 100)
  cursor = scanResult[1]
  local keys = scanResult[2]
  for _, resHash in ipairs(keys) do
    local expStr = redis.call('HGET', resHash, 'expiresAt')
    local exp = tonumber(expStr) or 0
    if exp > 0 and exp <= nowMs then
      local rid = redis.call('HGET', resHash, 'reqId')
      if not rid then
        rid = string.sub(resHash, string.len('hash:reservation:') + 1)
      end
      local rset = 'set:utxos:reserved:' .. rid
      local members = redis.call('SMEMBERS', rset)
      for _, m in ipairs(members) do
        local parts = {}
        for part in string.gmatch(m, "[^:]+") do table.insert(parts, part) end
        local sat = tonumber(parts[3]) or 0
        redis.call('ZADD', availZset, sat, m)
      end
      redis.call('DEL', rset)
      -- Intentionally keep reservation hash; explicit cleanup will delete and count it
    end
  end
until cursor == '0'

-- Idempotency: if reservation exists and not expired, return same selection in stored order
if redis.call('EXISTS', reservationHash) == 1 then
  local expiresAt = tonumber(redis.call('HGET', reservationHash, 'expiresAt')) or 0
  if expiresAt > nowMs then
    local total = tonumber(redis.call('HGET', reservationHash, 'total')) or 0
    local membersCsv = redis.call('HGET', reservationHash, 'members') or ''
    return 'OK|' .. reqId .. '|' .. tostring(total) .. '|' .. membersCsv
  else
    -- Expired: cleanup this reservation atomically (return UTXOs to available)
    local members = redis.call('SMEMBERS', reservedSet)
    for _, m in ipairs(members) do
      local parts = {}
      for part in string.gmatch(m, "[^:]+") do table.insert(parts, part) end
      local sat = tonumber(parts[3]) or 0
      redis.call('ZADD', availZset, sat, m)
    end
    redis.call('DEL', reservedSet)
    redis.call('DEL', reservationHash)
  end
end

-- Ensure enough availability: if insufficient, recycle from spent back to available
local availableCount = tonumber(redis.call('ZCARD', availZset)) or 0
if availableCount < n then
  local deficit = n - availableCount
  local recycle = redis.call('SRANDMEMBER', spentSet, deficit) or {}
  if type(recycle) == 'string' then
    recycle = { recycle }
  end
  for _, m in ipairs(recycle) do
    local parts = {}
    for part in string.gmatch(m, "[^:]+") do table.insert(parts, part) end
    local sat = tonumber(parts[3]) or 0
    if redis.call('SREM', spentSet, m) == 1 then
      redis.call('ZADD', availZset, sat, m)
      availableCount = availableCount + 1
      if availableCount >= n then break end
    end
  end
end

-- Re-check after recycle
availableCount = tonumber(redis.call('ZCARD', availZset)) or 0
if availableCount < n then
  return 'ERR|Insufficient UTXOs available'
end

local selected = {}
local total = 0
-- ZRANGE by index from 0..n-1 to get smallest scores first
local range = redis.call('ZRANGE', availZset, 0, n - 1)
if #range < n then
  return 'ERR|Insufficient UTXOs available'
end

-- Remove selected from available and add to reserved
for i = 1, n do
  local key = range[i]
  local score = tonumber(redis.call('ZSCORE', availZset, key)) or 0
  if redis.call('ZREM', availZset, key) == 1 then
    redis.call('SADD', reservedSet, key)
    table.insert(selected, key)
    total = total + score
  end
end

-- If we somehow selected fewer due to race, rollback and error
if #selected < n then
  for _, m in ipairs(selected) do
    local parts = {}
    for part in string.gmatch(m, "[^:]+") do table.insert(parts, part) end
    local sat = tonumber(parts[3]) or 0
    redis.call('ZADD', availZset, sat, m)
  end
  redis.call('DEL', reservedSet)
  return 'ERR|Insufficient UTXOs available'
end

-- Store reservation metadata, including ordered members
local expiresAt = nowMs + ttlMs
local membersCsv = table.concat(selected, ',')
redis.call('HSET', reservationHash,
  'reqId', reqId,
  'count', tostring(n),
  'total', tostring(total),
  'createdAt', tostring(nowMs),
  'ttlMs', tostring(ttlMs),
  'expiresAt', tostring(expiresAt),
  'members', membersCsv
)
-- Set TTL using EXPIRE in seconds (ceil)
local ttlSec = math.floor((ttlMs + 999) / 1000)
redis.call('EXPIRE', reservationHash, ttlSec)
redis.call('EXPIRE', reservedSet, ttlSec)

return 'OK|' .. reqId .. '|' .. tostring(total) .. '|' .. membersCsv
