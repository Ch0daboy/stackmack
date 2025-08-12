import { drizzle } from "drizzle-orm/d1";
import * as schema from "../schema";

export function getDb(env: Env) {
  // @ts-expect-error types for D1 present via workers-types
  return drizzle(env.DB, { schema });
}
