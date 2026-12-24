import { createApp } from "./app";
import { pickSource } from "./sources";

let source;
try {
  source = pickSource(process.env);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Unsupported DATA_SOURCE.");
  process.exit(1);
}

const port = Number(process.env.PORT ?? 3000);
createApp(source).listen(port, () => console.log(`Server listening on ${port}`));
