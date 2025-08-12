import { Hono } from "hono";
import { getDb } from "../lib/db";

const r = new Hono<{ Bindings: Env }>();

r.get("/", (c) => c.json({ ok: true, app: c.env.APP_NAME, now: Date.now() }));

r.get("/db", async (c) => {
  try {
    const db = getDb(c.env);
    // simple ping: count users
    // @ts-ignore
    const res = await db.select().from(db._.schema.users).all();
    return c.json({ ok: true, users: res.length });
  } catch (e: any) {
    return c.json({ ok: false, error: e.message }, 500);
  }
});

export default r;
