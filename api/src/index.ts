import { Hono } from "hono";
import health from "./routes/health";

const app = new Hono<{ Bindings: Env }>();

app.route("/health", health);

app.get("/", (c) => c.json({ hello: c.env.APP_NAME }));

export default {
  fetch: app.fetch,
  // queue handler is automatically attached by CF if present via consumers; we export a stub for TS hinting
};
