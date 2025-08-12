/**
 * Minimal auth stub for MVP. Replace with Lucia when needed.
 */
export type Session = { userId: string } | null;

export async function getSession(): Promise<Session> {
  return null; // unauthenticated by default
}
