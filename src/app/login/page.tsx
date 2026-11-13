import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AuthFrame } from "@/components/auth-frame";
import { getCurrentUser } from "@/lib/auth";
import { isMissingTable } from "@/lib/db";
import { listActiveMembers } from "@/lib/data";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập" };

export default function LoginPage() {
  return (
    <AuthFrame title="Đăng nhập" description="Chọn tên của bạn và nhập mật khẩu được cấp.">
      <Suspense fallback={<LoginSkeleton />}>
        <LoginContent />
      </Suspense>
    </AuthFrame>
  );
}

async function LoginContent() {
  await connection(); // env + database checks must run per request, never at build time
  if (!process.env.DATABASE_URL) redirect("/setup");

  let members;
  try {
    members = await listActiveMembers();
  } catch (err) {
    if (isMissingTable(err)) redirect("/setup");
    throw err;
  }
  if (members.length === 0) redirect("/setup");
  if (await getCurrentUser()) redirect("/");

  return <LoginForm members={members.map((m) => ({ id: m.id, name: m.name }))} />;
}

function LoginSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-2" aria-hidden>
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-lg bg-surface-2" />
      ))}
    </div>
  );
}
