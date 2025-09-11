/**
 * Test Setup for UTXO Reservation Tests
 *
 * Handles Redis connection, test data loading, and cleanup.
 */

const redis = require("redis");
const fs = require("fs");
const path = require("path");

let testRedisClient;

// Global setup - runs once before all tests
beforeAll(async () => {
  // Connect to test Redis instance
  testRedisClient = redis.createClient({
    url: process.env.REDIS_URL || "redis://localhost:6379",
  });

  testRedisClient.on("error", (err) => {
    console.error("Test Redis Client Error", err);
  });

  try {
    await testRedisClient.connect();
    console.log("Connected to Redis for testing");
  } catch (error) {
    console.error("Failed to connect to Redis:", error);
    throw error;
  }
});

// Global cleanup - runs once after all tests
afterAll(async () => {
  if (testRedisClient) {
    await testRedisClient.quit();
  }
});

// Setup fresh data before each test
beforeEach(async () => {
  if (testRedisClient) {
    // Load setup script
    const setupScript = fs.readFileSync(
      path.join(__dirname, "..", "fixtures", "redis-setup.lua"),
      "utf8"
    );

    // Execute setup script to populate test data
    await testRedisClient.eval(setupScript, { keys: [], arguments: [] });
  }
});

// Export test client for use in tests
global.testRedisClient = testRedisClient;
