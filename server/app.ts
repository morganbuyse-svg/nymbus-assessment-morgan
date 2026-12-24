import express, { type Express } from "express";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { maskPurchase, type Purchase } from "./mask";
import type { DataSource } from "./sources/sample";

const defaultDistDir = fileURLToPath(new URL("../dist", import.meta.url));

type Counts = { purchases: number; dropped: number };

/**
 * Builds the app. Logs one line per request: method, path, status and, for purchases,
 * the kept and dropped counts. Never store names, amounts or query strings.
 */
export function createApp(
  source: DataSource,
  log: (line: string) => void = console.log,
  distDir: string = defaultDistDir,
): Express {
  const app = express();

  app.use((req, res, next) => {
    res.on("finish", () => {
      const counts = res.locals.counts as Counts | undefined;
      const extra = counts ? ` purchases=${counts.purchases} dropped=${counts.dropped}` : "";
      const path = req.originalUrl.split("?")[0];
      log(`${req.method} ${path} ${res.statusCode}${extra}`);
    });
    next();
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/purchases", async (_req, res) => {
    try {
      const raw = await source.list();
      const purchases: Purchase[] = [];
      for (const row of raw) {
        const masked = maskPurchase(row);
        if (masked) purchases.push(masked);
      }
      res.locals.counts = { purchases: purchases.length, dropped: raw.length - purchases.length };
      res.json({ purchases });
    } catch {
      res.status(500).json({ error: "We couldn't load your purchases." });
    }
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found." });
  });

  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    const index = `${distDir}/index.html`;
    if (!existsSync(index)) return next();
    res.sendFile(index);
  });

  return app;
}
