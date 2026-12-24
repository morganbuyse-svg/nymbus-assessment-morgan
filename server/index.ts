import { createApp } from "./app";
import { ConfigError, readConfig } from "./config";
import { sampleSource } from "./sources/sample";
let config;
try {
  config = readConfig(process.env);
} catch (error) {
  console.error(error instanceof ConfigError ? error.message : "Unsupported configuration.");
  process.exit(1);
}
createApp(sampleSource(), console.log, undefined, { config }).listen(config.port, () =>
  console.log(`Server listening on ${config.port}`),
);
