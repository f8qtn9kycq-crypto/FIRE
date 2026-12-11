import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

// GitHub workflow 測試依賴 jq，仍由 GitHub CI 的完整 npm test 執行。
const tests = readdirSync("tests")
  .filter((name) => name.endsWith(".test.mjs") && name !== "workflow-gates.test.mjs")
  .sort()
  .map((name) => `tests/${name}`);
const result = spawnSync(process.execPath, ["--test", ...tests], { stdio: "inherit" });
process.exit(result.status ?? 1);
