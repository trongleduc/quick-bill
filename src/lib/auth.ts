import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db, ensureSchemaOnce } from "./db";
import { readSession } from "./session";

export type CurrentUser = {
  id: number;
  name: string;
  isAdmin: boolean;
};

/** Reads the session cookie and verifies it against the database. Deduped per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await readSession();
  if (!session) return null;
  await ensureSchemaOnce();
  const rows = await db()`
    SELECT id, name, is_admin, session_version
    FROM members
    WHERE id = ${session.memberId} AND archived = FALSE
  `;
  const row = rows[0];
  if (!row || row.session_version !== session.version) return null;
  return { id: row.id, name: row.name, isAdmin: row.is_admin };
});

/** For pages: redirects to /login when signed out. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** For admin pages: redirects non-admins home. */
export async function requireAdminPage() {
  const user = await requireUser();
  if (!user.isAdmin) redirect("/");
  return user;
}

export class AuthError extends Error {}

/** For server actions: throws instead of redirecting. */
export async function actionUser() {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.");
  return user;
}

export async function actionAdmin() {
  const user = await actionUser();
  if (!user.isAdmin) throw new AuthError("Chỉ quản trị viên mới làm được việc này.");
  return user;
}
