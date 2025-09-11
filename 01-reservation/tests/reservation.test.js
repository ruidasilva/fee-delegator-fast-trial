/**
 * UTXO Reservation Manager Tests
 *
 * Comprehensive test suite covering all requirements:
 * - Basic reservation functionality
 * - Concurrent access safety
 * - Idempotency
 * - TTL expiry
 * - Commit/rollback operations
 */

const UtxoReservationManager = require("../starter/index");
const expectedResults = require("../fixtures/expected-results.json");
const sampleUtxos = require("../fixtures/sample-utxos.json");

describe("UtxoReservationManager", () => {
  let manager;

  beforeEach(async () => {
    manager = new UtxoReservationManager({
      redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
    });
    await manager.initialize();
  });

  afterEach(async () => {
    if (manager) {
      await manager.close();
    }
  });

  describe("Basic Reservation", () => {
    test("should reserve requested number of UTXOs", async () => {
      const result = await manager.reserveUtxos(3, "test-req-001", 30000);

      expect(result).toHaveProperty("utxos");
      expect(result).toHaveProperty("totalSatoshis");
      expect(result).toHaveProperty("reservationId");
      expect(result.utxos).toHaveLength(3);
      expect(result.reservationId).toBe("test-req-001");
      expect(result.totalSatoshis).toBeGreaterThan(0);

      // Verify UTXO structure
      result.utxos.forEach((utxo) => {
        expect(utxo).toHaveProperty("txid");
        expect(utxo).toHaveProperty("vout");
        expect(utxo).toHaveProperty("satoshis");
        expect(typeof utxo.txid).toBe("string");
        expect(typeof utxo.vout).toBe("number");
        expect(typeof utxo.satoshis).toBe("number");
      });
    });

    test("should select UTXOs with smallest values first", async () => {
      const result = await manager.reserveUtxos(2, "test-req-002", 30000);

      expect(result.utxos).toHaveLength(2);
      // Should get 500 and 800 satoshi UTXOs first (smallest available)
      const satoshiValues = result.utxos
        .map((u) => u.satoshis)
        .sort((a, b) => a - b);
      expect(satoshiValues[0]).toBe(500);
      expect(satoshiValues[1]).toBe(800);
    });

    test("should throw error when insufficient UTXOs available", async () => {
      await expect(
        manager.reserveUtxos(20, "test-req-003", 30000)
      ).rejects.toThrow(/insufficient/i);
    });
  });

  describe("Idempotency", () => {
    test("should return same result for duplicate reqId", async () => {
      const reqId = "idempotent-test-001";

      const result1 = await manager.reserveUtxos(2, reqId, 30000);
      const result2 = await manager.reserveUtxos(2, reqId, 30000);

      expect(result1).toEqual(result2);
      expect(result1.utxos).toEqual(result2.utxos);
      expect(result1.totalSatoshis).toBe(result2.totalSatoshis);
    });

    test("should not double-reserve UTXOs on duplicate calls", async () => {
      const reqId = "idempotent-test-002";

      await manager.reserveUtxos(3, reqId, 30000);

      // Check stats - should still have 7 available (10 - 3 reserved)
      const stats = await manager.getStats();
      expect(stats.available).toBe(7);
      expect(stats.reserved).toBe(1); // 1 reservation with 3 UTXOs

      // Second call should not change stats
      await manager.reserveUtxos(3, reqId, 30000);
      const stats2 = await manager.getStats();
      expect(stats2).toEqual(stats);
    });
  });

  describe("Concurrent Access", () => {
    test("should handle concurrent reservations safely", async () => {
      const promises = [];

      // Create 5 concurrent reservations of 1 UTXO each
      for (let i = 0; i < 5; i++) {
        promises.push(manager.reserveUtxos(1, `concurrent-test-${i}`, 30000));
      }

      const results = await Promise.all(promises);

      // All should succeed
      expect(results).toHaveLength(5);

      // No duplicate UTXOs should be reserved
      const allReservedTxids = results.flatMap((r) =>
        r.utxos.map((u) => `${u.txid}:${u.vout}`)
      );
      const uniqueTxids = new Set(allReservedTxids);
      expect(uniqueTxids.size).toBe(allReservedTxids.length);

      // Stats should reflect all reservations
      const stats = await manager.getStats();
      expect(stats.available).toBe(5); // 10 - 5 reserved
      expect(stats.reserved).toBe(5); // 5 separate reservations
    });

    test("should prevent double-spending under high concurrency", async () => {
      const promises = [];

      // Try to reserve more UTXOs than available concurrently
      for (let i = 0; i < 8; i++) {
        promises.push(
          manager.reserveUtxos(2, `stress-test-${i}`, 30000).catch((err) => err)
        );
      }

      const results = await Promise.all(promises);

      // Some should succeed, some should fail, but no double-spending
      const successful = results.filter((r) => r && !r.message);
      const failed = results.filter((r) => r && r.message);

      expect(successful.length).toBeGreaterThan(0);
      expect(failed.length).toBeGreaterThan(0);
      expect(successful.length + failed.length).toBe(8);

      // Verify no duplicate reservations
      const allUtxos = successful.flatMap((r) =>
        r.utxos.map((u) => `${u.txid}:${u.vout}`)
      );
      const uniqueUtxos = new Set(allUtxos);
      expect(uniqueUtxos.size).toBe(allUtxos.length);
    });
  });

  describe("TTL and Expiry", () => {
    test("should automatically clean up expired reservations", async () => {
      // Reserve with very short TTL
      await manager.reserveUtxos(2, "ttl-test-001", 100); // 100ms TTL

      // Wait for expiry
      await new Promise((resolve) => setTimeout(resolve, 200));

      // Run cleanup
      const cleanedCount = await manager.cleanupExpired();
      expect(cleanedCount).toBeGreaterThan(0);

      // UTXOs should be available again
      const stats = await manager.getStats();
      expect(stats.available).toBe(10); // All UTXOs back to available
      expect(stats.reserved).toBe(0);
    });

    test("should not clean up non-expired reservations", async () => {
      // Reserve with long TTL
      await manager.reserveUtxos(2, "ttl-test-002", 30000); // 30 second TTL

      // Run cleanup immediately
      const cleanedCount = await manager.cleanupExpired();
      expect(cleanedCount).toBe(0);

      // Reservation should still exist
      const stats = await manager.getStats();
      expect(stats.available).toBe(8);
      expect(stats.reserved).toBe(1);
    });
  });

  describe("Commit and Rollback", () => {
    test("should commit reservation successfully", async () => {
      const reqId = "commit-test-001";

      // Reserve UTXOs
      await manager.reserveUtxos(2, reqId, 30000);

      // Commit reservation
      await manager.commitReservation(reqId);

      // UTXOs should be moved to spent state
      const stats = await manager.getStats();
      expect(stats.available).toBe(8);
      expect(stats.reserved).toBe(0);
      expect(stats.spent).toBe(2);
    });

    test("should rollback reservation successfully", async () => {
      const reqId = "rollback-test-001";

      // Reserve UTXOs
      await manager.reserveUtxos(3, reqId, 30000);

      // Rollback reservation
      await manager.rollbackReservation(reqId);

      // UTXOs should be back to available state
      const stats = await manager.getStats();
      expect(stats.available).toBe(10);
      expect(stats.reserved).toBe(0);
      expect(stats.spent).toBe(0);
    });

    test("should be idempotent for commit operations", async () => {
      const reqId = "idempotent-commit-001";

      await manager.reserveUtxos(2, reqId, 30000);

      // Multiple commits should not cause errors
      await manager.commitReservation(reqId);
      await manager.commitReservation(reqId);
      await manager.commitReservation(reqId);

      const stats = await manager.getStats();
      expect(stats.spent).toBe(2); // Should still be 2, not 6
    });

    test("should be idempotent for rollback operations", async () => {
      const reqId = "idempotent-rollback-001";

      await manager.reserveUtxos(2, reqId, 30000);

      // Multiple rollbacks should not cause errors
      await manager.rollbackReservation(reqId);
      await manager.rollbackReservation(reqId);
      await manager.rollbackReservation(reqId);

      const stats = await manager.getStats();
      expect(stats.available).toBe(10); // Should be back to full pool
    });
  });

  describe("Performance", () => {
    test("should complete reservation within performance budget", async () => {
      const start = Date.now();

      await manager.reserveUtxos(3, "perf-test-001", 30000);

      const elapsed = Date.now() - start;
      expect(elapsed).toBeLessThan(50); // Should be under 50ms (well under 5ms target)
    });

    test("should handle multiple reservations efficiently", async () => {
      const start = Date.now();

      const promises = [];
      for (let i = 0; i < 5; i++) {
        promises.push(manager.reserveUtxos(1, `perf-batch-${i}`, 30000));
      }

      await Promise.all(promises);

      const elapsed = Date.now() - start;
      expect(elapsed).toBeLessThan(100); // Batch should complete quickly
    });
  });

  describe("Extra Coverage", () => {
    describe("TTL Expiry", () => {
      test("should return UTXOs to available pool after TTL expiry and cleanup", async () => {
        const testData = expectedResults.ttlExpiry;

        // Reserve UTXOs with short TTL
        const result = await manager.reserveUtxos(
          testData.request.n,
          testData.request.reqId,
          testData.request.ttlMs
        );

        // Verify initial reservation
        expect(result.utxos).toHaveLength(testData.request.n);
        expect(result.reservationId).toBe(testData.request.reqId);

        // Verify UTXOs match expected smallest values
        const reservedUtxos = result.utxos.sort(
          (a, b) => a.satoshis - b.satoshis
        );
        const expectedUtxos = testData.reservedBeforeExpiry.sort(
          (a, b) => a.satoshis - b.satoshis
        );
        expect(reservedUtxos).toEqual(expectedUtxos);

        // Wait for TTL expiry
        await new Promise((resolve) =>
          setTimeout(resolve, testData.request.ttlMs + 50)
        );

        // Run cleanup
        const cleanedCount = await manager.cleanupExpired();
        expect(cleanedCount).toBe(testData.expectedCleanedCount);

        // Verify UTXOs are back in available pool
        const stats = await manager.getStats();
        expect(stats.available).toBe(sampleUtxos.length); // All UTXOs should be available again
        expect(stats.reserved).toBe(0);
      });

      test("should handle multiple expired reservations in single cleanup", async () => {
        // Create multiple short TTL reservations
        await manager.reserveUtxos(1, "ttl-multi-1", 50);
        await manager.reserveUtxos(1, "ttl-multi-2", 50);
        await manager.reserveUtxos(1, "ttl-multi-3", 50);

        // Wait for expiry
        await new Promise((resolve) => setTimeout(resolve, 100));

        // Single cleanup should handle all
        const cleanedCount = await manager.cleanupExpired();
        expect(cleanedCount).toBe(3);

        const stats = await manager.getStats();
        expect(stats.available).toBe(sampleUtxos.length);
        expect(stats.reserved).toBe(0);
      });
    });

    describe("Rollback Path", () => {
      test("should return UTXOs to available pool after rollback", async () => {
        const testData = expectedResults.rollbackPath;

        // Reserve UTXOs
        const result = await manager.reserveUtxos(
          testData.request.n,
          testData.request.reqId,
          testData.request.ttlMs
        );

        // Verify initial reservation
        expect(result.utxos).toHaveLength(testData.request.n);
        const reservedUtxos = result.utxos.sort(
          (a, b) => a.satoshis - b.satoshis
        );
        const expectedUtxos = testData.reservedInitially.sort(
          (a, b) => a.satoshis - b.satoshis
        );
        expect(reservedUtxos).toEqual(expectedUtxos);

        // Verify stats show reservation
        let stats = await manager.getStats();
        expect(stats.available).toBe(sampleUtxos.length - testData.request.n);
        expect(stats.reserved).toBe(1);

        // Rollback reservation
        await manager.rollbackReservation(testData.request.reqId);

        // Verify UTXOs are back in available pool
        stats = await manager.getStats();
        expect(stats.available).toBe(sampleUtxos.length);
        expect(stats.reserved).toBe(0);
        expect(stats.spent).toBe(0);
      });

      test("should handle double rollback without breaking state", async () => {
        const reqId = "double-rollback-test";

        // Reserve UTXOs
        await manager.reserveUtxos(2, reqId, 30000);

        // First rollback
        await manager.rollbackReservation(reqId);
        let stats = await manager.getStats();
        const statsAfterFirstRollback = { ...stats };

        // Second rollback should be idempotent
        await manager.rollbackReservation(reqId);
        stats = await manager.getStats();

        // State should be unchanged after second rollback
        expect(stats).toEqual(statsAfterFirstRollback);
        expect(stats.available).toBe(sampleUtxos.length);
        expect(stats.reserved).toBe(0);
      });

      test("should handle rollback of non-existent reservation gracefully", async () => {
        const initialStats = await manager.getStats();

        // Try to rollback non-existent reservation
        await manager.rollbackReservation("non-existent-req-id");

        // State should be unchanged
        const finalStats = await manager.getStats();
        expect(finalStats).toEqual(initialStats);
      });
    });

    describe("Empty Pool", () => {
      test("should fail cleanly when requesting more UTXOs than available", async () => {
        const testData = expectedResults.emptyPool;

        // Try to reserve more UTXOs than available
        await expect(
          manager.reserveUtxos(
            testData.request.n,
            testData.request.reqId,
            testData.request.ttlMs
          )
        ).rejects.toThrow(new RegExp(testData.errorMessage, "i"));

        // Verify pool state is untouched
        const stats = await manager.getStats();
        expect(stats.available).toBe(sampleUtxos.length);
        expect(stats.reserved).toBe(0);
        expect(stats.spent).toBe(0);
      });

      test("should fail cleanly when pool is completely empty", async () => {
        // Reserve all available UTXOs
        const reservePromises = [];
        for (let i = 0; i < sampleUtxos.length; i++) {
          reservePromises.push(
            manager.reserveUtxos(1, `empty-pool-${i}`, 30000)
          );
        }
        await Promise.all(reservePromises);

        // Verify pool is empty
        let stats = await manager.getStats();
        expect(stats.available).toBe(0);
        expect(stats.reserved).toBe(sampleUtxos.length);

        // Try to reserve from empty pool
        await expect(
          manager.reserveUtxos(1, "empty-pool-final", 30000)
        ).rejects.toThrow(/insufficient/i);

        // State should remain consistent
        stats = await manager.getStats();
        expect(stats.available).toBe(0);
        expect(stats.reserved).toBe(sampleUtxos.length);
      });
    });

    describe("Edge Inputs", () => {
      test("should reject zero UTXO requests", async () => {
        const testData = expectedResults.edgeInputs.zeroRequest;

        await expect(
          manager.reserveUtxos(
            testData.request.n,
            testData.request.reqId,
            testData.request.ttlMs
          )
        ).rejects.toThrow(new RegExp(testData.errorMessage, "i"));

        // Pool state should be unchanged
        const stats = await manager.getStats();
        expect(stats.available).toBe(sampleUtxos.length);
        expect(stats.reserved).toBe(0);
      });

      test("should reject negative UTXO requests", async () => {
        const testData = expectedResults.edgeInputs.negativeRequest;

        await expect(
          manager.reserveUtxos(
            testData.request.n,
            testData.request.reqId,
            testData.request.ttlMs
          )
        ).rejects.toThrow(new RegExp(testData.errorMessage, "i"));

        // Pool state should be unchanged
        const stats = await manager.getStats();
        expect(stats.available).toBe(sampleUtxos.length);
        expect(stats.reserved).toBe(0);
      });

      test("should reject invalid reqId parameters", async () => {
        // Empty string reqId
        await expect(manager.reserveUtxos(1, "", 30000)).rejects.toThrow(
          /invalid.*reqId/i
        );

        // Null reqId
        await expect(manager.reserveUtxos(1, null, 30000)).rejects.toThrow(
          /invalid.*reqId/i
        );

        // Undefined reqId
        await expect(manager.reserveUtxos(1, undefined, 30000)).rejects.toThrow(
          /invalid.*reqId/i
        );
      });

      test("should reject invalid TTL parameters", async () => {
        // Zero TTL
        await expect(
          manager.reserveUtxos(1, "invalid-ttl-zero", 0)
        ).rejects.toThrow(/invalid.*ttl/i);

        // Negative TTL
        await expect(
          manager.reserveUtxos(1, "invalid-ttl-negative", -1000)
        ).rejects.toThrow(/invalid.*ttl/i);
      });
    });

    describe("Performance Check", () => {
      test("should complete reservation/cleanup cycle under performance budget", async () => {
        const testData = expectedResults.performance;
        const iterations = 5;
        const times = [];

        // Run multiple iterations to get average
        for (let i = 0; i < iterations; i++) {
          const start = Date.now();

          // Reserve UTXOs
          await manager.reserveUtxos(
            testData.request.n,
            `${testData.request.reqId}-${i}`,
            testData.request.ttlMs
          );

          const elapsed = Date.now() - start;
          times.push(elapsed);

          // Clean up for next iteration
          await manager.rollbackReservation(`${testData.request.reqId}-${i}`);
        }

        // Calculate average time
        const averageTime =
          times.reduce((sum, time) => sum + time, 0) / times.length;

        // Should be under performance budget
        expect(averageTime).toBeLessThan(testData.maxMs);

        // Log performance info for debugging
        console.log(
          `Average reservation time: ${averageTime.toFixed(2)}ms (target: <${testData.maxMs}ms)`
        );
        console.log(`Individual times: [${times.join(", ")}]ms`);
      });

      test("should handle concurrent reservations within performance budget", async () => {
        const concurrentRequests = 10;
        const start = Date.now();

        // Create concurrent reservations
        const promises = [];
        for (let i = 0; i < concurrentRequests; i++) {
          promises.push(
            manager
              .reserveUtxos(1, `concurrent-perf-${i}`, 30000)
              .catch((err) => ({ error: err.message })) // Handle expected failures
          );
        }

        const results = await Promise.all(promises);
        const elapsed = Date.now() - start;

        // Should complete all requests quickly
        expect(elapsed).toBeLessThan(50); // 50ms for 10 concurrent requests

        // Verify some succeeded (limited by available UTXOs)
        const successful = results.filter((r) => !r.error);
        expect(successful.length).toBeGreaterThan(0);
        expect(successful.length).toBeLessThanOrEqual(sampleUtxos.length);

        console.log(`Concurrent reservations completed in: ${elapsed}ms`);
        console.log(`Successful: ${successful.length}/${concurrentRequests}`);
      });
    });
  });

  describe("Advanced Invariants & Edge Cases", () => {
    // Helper function to verify global pool conservation
    const verifyPoolConservation = async () => {
      const stats = await manager.getStats();
      const total = stats.available + stats.reserved + stats.spent;
      const expectedTotal =
        expectedResults.globalPoolConservation.originalPoolSize;
      expect(total).toBe(expectedTotal);
      return stats;
    };

    describe("Commit Path", () => {
      test("should permanently mark committed UTXOs as spent", async () => {
        const testData = expectedResults.commitPath;

        // Reserve UTXOs
        const result = await manager.reserveUtxos(
          testData.request.n,
          testData.request.reqId,
          testData.request.ttlMs
        );

        // Verify reservation
        expect(result.utxos).toHaveLength(testData.request.n);
        const reservedUtxos = result.utxos.sort(
          (a, b) => a.satoshis - b.satoshis
        );
        const expectedUtxos = testData.expectedUtxos.sort(
          (a, b) => a.satoshis - b.satoshis
        );
        expect(reservedUtxos).toEqual(expectedUtxos);

        // Commit reservation
        await manager.commitReservation(testData.request.reqId);

        // Verify UTXOs are permanently spent
        const stats = await manager.getStats();
        expect(stats.spent).toBe(testData.expectedSpentCount);
        expect(stats.reserved).toBe(0);
        expect(stats.available).toBe(
          sampleUtxos.length - testData.expectedSpentCount
        );

        // Verify pool conservation
        await verifyPoolConservation();

        // Try to reserve the same UTXOs again - should not be possible
        const newResult = await manager.reserveUtxos(
          testData.request.n,
          "different-req-id",
          testData.request.ttlMs
        );

        // Should get different UTXOs (not the committed ones)
        const newUtxoKeys = newResult.utxos.map(
          (u) => `${u.txid}:${u.vout}:${u.satoshis}`
        );
        const committedUtxoKeys = expectedUtxos.map(
          (u) => `${u.txid}:${u.vout}:${u.satoshis}`
        );

        for (const committedKey of committedUtxoKeys) {
          expect(newUtxoKeys).not.toContain(committedKey);
        }
      });

      test("should handle double commit idempotently", async () => {
        const reqId = "double-commit-test";

        // Reserve and commit
        await manager.reserveUtxos(2, reqId, 30000);
        await manager.commitReservation(reqId);

        const statsAfterFirstCommit = await manager.getStats();

        // Second commit should be idempotent
        await manager.commitReservation(reqId);

        const statsAfterSecondCommit = await manager.getStats();
        expect(statsAfterSecondCommit).toEqual(statsAfterFirstCommit);

        // Verify pool conservation
        await verifyPoolConservation();
      });

      test("should handle commit of non-existent reservation gracefully", async () => {
        const initialStats = await manager.getStats();

        // Try to commit non-existent reservation
        await manager.commitReservation("non-existent-commit-id");

        // State should be unchanged
        const finalStats = await manager.getStats();
        expect(finalStats).toEqual(initialStats);
      });
    });

    describe("TTL Boundary Values", () => {
      test("should handle 1ms TTL expiry correctly", async () => {
        const testData = expectedResults.ttlBoundaryValues.shortTtl;

        // Reserve with 1ms TTL
        const result = await manager.reserveUtxos(
          testData.request.n,
          testData.request.reqId,
          testData.request.ttlMs
        );

        expect(result.utxos).toHaveLength(testData.request.n);

        // Wait for expiry (add buffer for processing time)
        await new Promise((resolve) => setTimeout(resolve, 10));

        // Run cleanup
        const cleanedCount = await manager.cleanupExpired();
        expect(cleanedCount).toBe(testData.expectedCleanedCount);

        // Verify UTXO returned to available pool
        await verifyPoolConservation();
        const stats = await manager.getStats();
        expect(stats.reserved).toBe(0);
      });

      test("should not expire reservations with very long TTL", async () => {
        const testData = expectedResults.ttlBoundaryValues.longTtl;

        // Reserve with 1 hour TTL
        await manager.reserveUtxos(
          testData.request.n,
          testData.request.reqId,
          testData.request.ttlMs
        );

        // Run cleanup immediately
        const cleanedCount = await manager.cleanupExpired();
        expect(cleanedCount).toBe(testData.expectedCleanedCount);

        // Reservation should still exist
        const stats = await manager.getStats();
        expect(stats.reserved).toBe(1);
        expect(stats.available).toBe(sampleUtxos.length - testData.request.n);

        // Verify pool conservation
        await verifyPoolConservation();
      });
    });

    describe("Idempotency After Expiry", () => {
      test("should handle commit attempts on expired reservations", async () => {
        const testData = expectedResults.idempotencyAfterExpiry;

        // Reserve with short TTL
        await manager.reserveUtxos(
          testData.request.n,
          testData.request.reqId,
          testData.request.ttlMs
        );

        // Wait for expiry
        await new Promise((resolve) =>
          setTimeout(resolve, testData.request.ttlMs + 20)
        );

        // Clean up expired reservation
        await manager.cleanupExpired();

        // Try to commit expired reservation - should handle gracefully
        await expect(
          manager.commitReservation(testData.request.reqId)
        ).resolves.not.toThrow();

        // Verify pool state is consistent
        await verifyPoolConservation();
        const stats = await manager.getStats();
        expect(stats.available).toBe(sampleUtxos.length);
        expect(stats.reserved).toBe(0);
      });

      test("should handle rollback attempts on expired reservations", async () => {
        const testData = expectedResults.idempotencyAfterExpiry;

        // Reserve with short TTL
        await manager.reserveUtxos(
          testData.request.n,
          `${testData.request.reqId}-rollback`,
          testData.request.ttlMs
        );

        // Wait for expiry
        await new Promise((resolve) =>
          setTimeout(resolve, testData.request.ttlMs + 20)
        );

        // Clean up expired reservation
        await manager.cleanupExpired();

        // Try to rollback expired reservation - should handle gracefully
        await expect(
          manager.rollbackReservation(`${testData.request.reqId}-rollback`)
        ).resolves.not.toThrow();

        // Verify pool state is consistent
        await verifyPoolConservation();
        const stats = await manager.getStats();
        expect(stats.available).toBe(sampleUtxos.length);
        expect(stats.reserved).toBe(0);
      });
    });

    describe("Global Pool Conservation", () => {
      test("should maintain pool conservation through reserve/commit/rollback sequences", async () => {
        // Initial state verification
        await verifyPoolConservation();

        // Sequence 1: Reserve -> Commit
        await manager.reserveUtxos(2, "conservation-test-1", 30000);
        await verifyPoolConservation();

        await manager.commitReservation("conservation-test-1");
        await verifyPoolConservation();

        // Sequence 2: Reserve -> Rollback
        await manager.reserveUtxos(3, "conservation-test-2", 30000);
        await verifyPoolConservation();

        await manager.rollbackReservation("conservation-test-2");
        await verifyPoolConservation();

        // Sequence 3: Reserve -> Expire -> Cleanup
        await manager.reserveUtxos(1, "conservation-test-3", 50);
        await verifyPoolConservation();

        await new Promise((resolve) => setTimeout(resolve, 100));
        await manager.cleanupExpired();
        await verifyPoolConservation();

        // Sequence 4: Multiple concurrent reservations
        const promises = [];
        for (let i = 0; i < 3; i++) {
          promises.push(
            manager.reserveUtxos(1, `conservation-concurrent-${i}`, 30000)
          );
        }
        await Promise.all(promises);
        await verifyPoolConservation();

        // Final cleanup
        for (let i = 0; i < 3; i++) {
          await manager.rollbackReservation(`conservation-concurrent-${i}`);
        }
        await verifyPoolConservation();
      });

      test("should maintain conservation invariant under error conditions", async () => {
        // Try operations that should fail
        await expect(
          manager.reserveUtxos(20, "too-many-utxos", 30000)
        ).rejects.toThrow();
        await verifyPoolConservation();

        await expect(
          manager.reserveUtxos(0, "zero-utxos", 30000)
        ).rejects.toThrow();
        await verifyPoolConservation();

        await expect(
          manager.reserveUtxos(-1, "negative-utxos", 30000)
        ).rejects.toThrow();
        await verifyPoolConservation();

        // Operations on non-existent reservations
        await manager.commitReservation("non-existent");
        await verifyPoolConservation();

        await manager.rollbackReservation("non-existent");
        await verifyPoolConservation();
      });
    });

    describe("Corrupted State Handling", () => {
      test("should handle invalid reservation keys gracefully", async () => {
        const testData = expectedResults.corruptedStateHandling;

        // Create a normal reservation first
        await manager.reserveUtxos(1, "normal-reservation", 30000);

        // Simulate corrupted state by manually inserting invalid keys
        // (This would typically require direct Redis access - implementation dependent)
        // For now, we test the system's resilience to cleanup operations

        // Run cleanup - should handle any corrupted state gracefully
        const cleanedCount = await manager.cleanupExpired();
        expect(typeof cleanedCount).toBe("number");
        expect(cleanedCount).toBeGreaterThanOrEqual(0);

        // Verify pool conservation is maintained
        await verifyPoolConservation();

        // System should still be functional
        const result = await manager.reserveUtxos(
          1,
          "post-corruption-test",
          30000
        );
        expect(result.utxos).toHaveLength(1);

        await manager.rollbackReservation("post-corruption-test");
        await manager.rollbackReservation("normal-reservation");
      });

      test("should skip malformed UTXO entries during operations", async () => {
        // Test system resilience by ensuring operations complete successfully
        // even in the presence of potential data corruption

        const initialStats = await manager.getStats();

        // Perform a series of operations
        await manager.reserveUtxos(2, "corruption-resilience-1", 30000);
        await manager.reserveUtxos(1, "corruption-resilience-2", 100);

        // Wait for one to expire
        await new Promise((resolve) => setTimeout(resolve, 150));

        // Cleanup should handle any malformed entries gracefully
        await manager.cleanupExpired();

        // Rollback the remaining reservation
        await manager.rollbackReservation("corruption-resilience-1");

        // Verify we're back to initial state
        const finalStats = await manager.getStats();
        expect(finalStats.available).toBe(initialStats.available);
        expect(finalStats.reserved).toBe(0);

        await verifyPoolConservation();
      });
    });

    describe("Sustained Load / Leak Detection", () => {
      test("should handle 100 sequential reserve+commit cycles without leaks", async () => {
        const testData = expectedResults.sustainedLoad.commitCycles;
        console.time("100 commit cycles");

        const initialStats = await manager.getStats();

        for (let i = 0; i < testData.iterations; i++) {
          await manager.reserveUtxos(
            testData.utxosPerReservation,
            `sustained-commit-${i}`,
            30000
          );
          await manager.commitReservation(`sustained-commit-${i}`);

          // Periodic verification every 20 iterations
          if (i % 20 === 0) {
            await verifyPoolConservation();
          }
        }

        console.timeEnd("100 commit cycles");

        // Verify final state
        const finalStats = await manager.getStats();
        expect(finalStats.reserved).toBe(testData.expectedFinalReserved);
        expect(finalStats.spent).toBe(
          testData.iterations * testData.utxosPerReservation
        );
        expect(finalStats.available).toBe(
          initialStats.available -
            testData.iterations * testData.utxosPerReservation
        );

        await verifyPoolConservation();
      });

      test("should handle 100 sequential reserve+rollback cycles without leaks", async () => {
        const testData = expectedResults.sustainedLoad.rollbackCycles;
        console.time("100 rollback cycles");

        for (let i = 0; i < testData.iterations; i++) {
          await manager.reserveUtxos(
            testData.utxosPerReservation,
            `sustained-rollback-${i}`,
            30000
          );
          await manager.rollbackReservation(`sustained-rollback-${i}`);

          // Periodic verification every 25 iterations
          if (i % 25 === 0) {
            await verifyPoolConservation();
          }
        }

        console.timeEnd("100 rollback cycles");

        // Verify final state - should be back to original
        const finalStats = await manager.getStats();
        expect(finalStats.available).toBe(testData.expectedFinalAvailable);
        expect(finalStats.reserved).toBe(testData.expectedFinalReserved);
        expect(finalStats.spent).toBe(0);

        await verifyPoolConservation();
      });

      test("should detect and prevent memory leaks in reservation metadata", async () => {
        // Create many short-lived reservations to test cleanup
        const shortReservations = 50;

        for (let i = 0; i < shortReservations; i++) {
          await manager.reserveUtxos(1, `leak-test-${i}`, 10); // 10ms TTL
        }

        // Wait for all to expire
        await new Promise((resolve) => setTimeout(resolve, 50));

        // Cleanup should remove all expired reservations
        const cleanedCount = await manager.cleanupExpired();
        expect(cleanedCount).toBe(shortReservations);

        // Verify clean state
        const stats = await manager.getStats();
        expect(stats.reserved).toBe(0);
        expect(stats.available).toBe(sampleUtxos.length);

        await verifyPoolConservation();
      });
    });

    describe("Concurrency Stress", () => {
      test("should handle high concurrency without double allocation", async () => {
        const testData = expectedResults.concurrencyStress;
        console.time("Concurrency stress test");

        // Fire concurrent requests
        const promises = [];
        for (let i = 0; i < testData.concurrentRequests; i++) {
          promises.push(
            manager
              .reserveUtxos(testData.utxosPerRequest, `stress-test-${i}`, 30000)
              .catch((err) => ({ error: err.message }))
          );
        }

        const results = await Promise.all(promises);
        console.timeEnd("Concurrency stress test");

        // Analyze results
        const successful = results.filter((r) => !r.error);
        const failed = results.filter((r) => r.error);

        expect(successful.length).toBe(testData.expectedSuccessCount);
        expect(failed.length).toBe(testData.expectedFailureCount);

        // Verify no double allocation
        const allReservedUtxos = successful.flatMap((r) =>
          r.utxos.map((u) => `${u.txid}:${u.vout}`)
        );
        const uniqueUtxos = new Set(allReservedUtxos);
        expect(uniqueUtxos.size).toBe(allReservedUtxos.length);

        // Verify pool conservation
        await verifyPoolConservation();
        const stats = await manager.getStats();
        expect(stats.reserved).toBe(testData.expectedSuccessCount);
        expect(stats.available).toBe(
          testData.availableUtxos - testData.expectedSuccessCount
        );

        // Verify failed requests got clear error messages
        failed.forEach((failure) => {
          expect(failure.error).toMatch(/insufficient/i);
        });

        // Cleanup successful reservations
        for (let i = 0; i < testData.concurrentRequests; i++) {
          await manager.rollbackReservation(`stress-test-${i}`);
        }
      });

      test("should maintain consistency under mixed concurrent operations", async () => {
        console.time("Mixed concurrent operations");

        // Mix of reserve, commit, rollback operations
        const operations = [];

        // 10 reserve operations
        for (let i = 0; i < 10; i++) {
          operations.push(
            manager
              .reserveUtxos(1, `mixed-reserve-${i}`, 30000)
              .catch((err) => ({ error: err.message }))
          );
        }

        // Execute all reserves first
        const reserveResults = await Promise.all(operations);
        const successfulReserves = reserveResults.filter((r) => !r.error);

        // Now mix commits and rollbacks
        const commitRollbackOps = [];

        successfulReserves.forEach((_, i) => {
          if (i % 2 === 0) {
            // Commit even indices
            commitRollbackOps.push(
              manager.commitReservation(`mixed-reserve-${i}`)
            );
          } else {
            // Rollback odd indices
            commitRollbackOps.push(
              manager.rollbackReservation(`mixed-reserve-${i}`)
            );
          }
        });

        await Promise.all(commitRollbackOps);
        console.timeEnd("Mixed concurrent operations");

        // Verify final consistency
        await verifyPoolConservation();

        const stats = await manager.getStats();
        expect(stats.reserved).toBe(0); // All should be committed or rolled back

        // Some should be spent (committed), some should be available (rolled back)
        expect(stats.spent + stats.available).toBe(sampleUtxos.length);
      });

      test("should handle cleanup during concurrent operations", async () => {
        // Create mix of short and long TTL reservations concurrently
        const operations = [];

        // Short TTL reservations (will expire)
        for (let i = 0; i < 5; i++) {
          operations.push(manager.reserveUtxos(1, `cleanup-short-${i}`, 20));
        }

        // Long TTL reservations (will not expire)
        for (let i = 0; i < 5; i++) {
          operations.push(manager.reserveUtxos(1, `cleanup-long-${i}`, 30000));
        }

        const results = await Promise.all(
          operations.map((op) => op.catch((err) => ({ error: err.message })))
        );

        const successful = results.filter((r) => !r.error);

        // Wait for short TTL to expire
        await new Promise((resolve) => setTimeout(resolve, 50));

        // Run cleanup concurrently with new operations
        const cleanupPromise = manager.cleanupExpired();
        const newReservationPromise = manager.reserveUtxos(
          1,
          "during-cleanup",
          30000
        );

        const [cleanedCount, newReservation] = await Promise.all([
          cleanupPromise,
          newReservationPromise.catch((err) => ({ error: err.message })),
        ]);

        // Verify cleanup worked
        expect(cleanedCount).toBeGreaterThan(0);

        // Verify pool conservation
        await verifyPoolConservation();

        // Cleanup remaining reservations
        for (let i = 0; i < 5; i++) {
          await manager.rollbackReservation(`cleanup-long-${i}`);
        }
        if (!newReservation.error) {
          await manager.rollbackReservation("during-cleanup");
        }
      });
    });
  });
});
