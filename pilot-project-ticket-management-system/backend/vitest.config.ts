import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/__tests__/**/*.test.ts"],
    clearMocks: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/**/*.ts"],
      exclude: [
        "src/generated/**",
        "src/server.ts",
        "src/__tests__/**",
        "src/config/prisma.ts",
        "src/config/redis.ts",
        "src/config/logger.ts",
        "src/queues/bull-board.ts",
      ],
    },
  },
});
