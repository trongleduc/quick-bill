import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AuthFrame } from "@/components/auth-frame";
import { countMembers } from "@/lib/data";
import { isMissingTable } from "@/lib/db";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Thiết lập" };

export default function SetupPage() {
  return (
    <AuthFrame
      title="Thiết lập lần đầu"
      description="Tạo tài khoản quản trị. Sau đó bạn sẽ thêm thành viên và cấp mật khẩu cho từng người."
    >
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-surface-2" />}>
        <SetupContent />
      </Suspense>
    </AuthFrame>
  );
}

async function SetupContent() {
  await connection(); // env + database checks must run per request, never at build time
  const missing = [
    !process.env.DATABASE_URL && "DATABASE_URL",
    (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) && "SESSION_SECRET",
  ].filter(Boolean) as string[];

  if (missing.length > 0) {
    return (
      <div className="rounded-xl border border-line bg-surface p-4 text-sm">
        <p className="font-medium">Thiếu biến môi trường: {missing.join(", ")}</p>
        <p className="mt-2 text-muted">
          Sao chép <code className="rounded bg-surface-2 px-1">.env.example</code> thành{" "}
          <code className="rounded bg-surface-2 px-1">.env.local</code>, điền chuỗi kết nối Neon và một chuỗi bí mật,
          rồi khởi động lại server.
        </p>
      </div>
    );
  }

  try {
    if ((await countMembers()) > 0) redirect("/login");
  } catch (err) {
    if (!isMissingTable(err)) throw err;
    // Tables don't exist yet: the setup action creates them.
  }

  return <SetupForm />;
}
