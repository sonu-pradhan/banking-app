import { defineConfig, configDefaults } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";
import dotenv from "dotenv";

dotenv.config({ path: ".env" });

export default defineConfig({

  plugins: [tsconfigPaths()],


  test: {
    environment: "node",
    setupFiles: ["./tests/react-testing-library/setup.ts"],
    exclude: [...configDefaults.exclude, "tests/e2e/**"],
  },
});