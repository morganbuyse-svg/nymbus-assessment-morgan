// `npm start`: install dependencies if missing, build the screens, start the server.
// Node built-ins only, so it works before anything is installed.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const shell = process.platform === "win32";

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", shell });
  if (result.status !== 0) {
    console.error(`\n"${command} ${args.join(" ")}" failed. Nothing was started.`);
    process.exit(result.status ?? 1);
  }
}

if (!existsSync(join(root, "node_modules"))) {
  console.log("Installing dependencies...");
  // Dev dependencies are needed too: the build uses Vite and the server runs through tsx.
  run(npm, ["install"]);
}

// Load .env when it exists. Variables already set in the environment win, so a host's settings are kept.
// With no .env the server runs with DATA_SOURCE unset, which offers sample data only.
const envFile = join(root, ".env");
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}
console.log("Building the screens...");
run(npm, ["run", "build"]);

console.log("Starting the server...");
const tsxCli = join(root, "node_modules", "tsx", "dist", "cli.mjs");
const server = spawn(process.execPath, [tsxCli, "server/index.ts"], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, NODE_ENV: process.env.NODE_ENV ?? "production" },
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.kill(signal));
}
server.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
