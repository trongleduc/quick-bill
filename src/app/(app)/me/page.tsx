import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, LogOut, Users } from "lucide-react";
import { logout } from "@/app/actions";
import { PageSkeleton } from "@/components/skeleton";
import { ThemeToggle } from "@/components/theme";
import { Avatar, Card, CardHeader, PageHeader, buttonClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Cá nhân" };

export default function MePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Me />
    </Suspense>
  );
}

async function Me() {
  const user = await requireUser();
  return (
    <div className="max-w-xl">
      <PageHeader title="Cá nhân" />

      <Card className="flex items-center gap-3 p-4 sm:p-5">
        <Avatar name={user.name} size={44} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{user.name}</p>
          <p className="text-[13px] text-muted">{user.isAdmin ? "Quản trị viên" : "Thành viên"}</p>
        </div>
        <form action={logout}>
          <button type="submit" className={buttonClass("secondary", "sm")}>
            <LogOut className="size-3.5" aria-hidden />
            Đăng xuất
          </button>
        </form>
      </Card>

      {user.isAdmin && (
        <Link
          href="/members"
          className="mt-3 flex items-center gap-3 rounded-xl border border-line bg-surface p-4 shadow-card transition-colors hover:bg-surface-2 sm:px-5 lg:hidden"
        >
          <Users className="size-5 text-primary-ink" aria-hidden />
          <span className="flex-1">
            <span className="block text-sm font-medium">Thành viên và cài đặt</span>
            <span className="block text-[13px] text-muted">Thêm người, cấp mật khẩu, cách tính các khoản</span>
          </span>
          <ChevronRight className="size-4 text-muted" aria-hidden />
        </Link>
      )}

      <Card className="mt-5">
        <CardHeader title="Giao diện" />
        <div className="flex items-center justify-between gap-3 p-4 sm:p-5">
          <span className="text-sm text-fg-2">Sáng, tối hoặc theo cài đặt của máy</span>
          <ThemeToggle />
        </div>
      </Card>

      <Card className="mt-5">
        <CardHeader title="Đổi mật khẩu" hint="Các thiết bị khác đang đăng nhập sẽ bị đăng xuất." />
        <PasswordForm />
      </Card>
    </div>
  );
}
