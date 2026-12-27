import { createApp } from "./app";
import { ConfigError, readConfig } from "./config";
import { realPlaidApi } from "./plaid/api";
import { createSessionStore, startSweeper } from "./session";
import { sampleSource } from "./sources/sample";
let config;
try {
  config = readConfig(process.env);
} catch (error) {
  console.error(error instanceof ConfigError ? error.message : "Unsupported configuration.");
  process.exit(1);
}
const plaid = config.plaid ? realPlaidApi(config.plaid.clientId, config.plaid.secret) : null;
const store = createSessionStore(plaid);
const server = createApp(sampleSource(), console.log, undefined, { config, plaid, store }).listen(config.port, () =>
  console.log(`Server listening on ${config.port}`),
);
const sweeper = startSweeper(store);
const shutdown = () => {
  sweeper.stop();
  server.close();
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
