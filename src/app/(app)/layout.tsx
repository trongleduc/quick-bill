import { Suspense } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { logout } from "@/app/actions";
import { Logo } from "@/components/logo";
import { BottomNav, SideNav } from "@/components/nav";
import { ThemeToggle } from "@/components/theme";
import { Avatar } from "@/components/ui";
import { requireUser } from "@/lib/auth";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[232px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface px-3 py-4 lg:flex">
        <Link href="/" className="mb-6 flex items-center gap-2.5 px-2">
          <Logo />
          <span className="text-[15px] font-semibold tracking-tight">Sổ Nhà</span>
        </Link>
        <Suspense fallback={<SideNav isAdmin={false} />}>
          <UserSideNav />
        </Suspense>
        <div className="mt-auto flex flex-col gap-3 border-t border-line px-1 pt-4">
          <Suspense fallback={<div className="h-9" />}>
            <UserChip />
          </Suspense>
          <ThemeToggle className="self-start" />
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-bg/90 px-4 backdrop-blur lg:hidden">
          <Link href="/" className="flex items-center gap-2">
            <Logo size={26} />
            <span className="text-[15px] font-semibold tracking-tight">Sổ Nhà</span>
          </Link>
          <ThemeToggle />
        </header>
        <main className="mx-auto w-full max-w-5xl px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pt-8 lg:pb-12">{children}</main>
      </div>

      <BottomNav />
    </div>
  );
}

async function UserSideNav() {
  const user = await requireUser();
  return <SideNav isAdmin={user.isAdmin} />;
}

async function UserChip() {
  const user = await requireUser();
  return (
    <div className="flex items-center gap-2.5">
      <Avatar name={user.name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{user.name}</p>
        <p className="text-xs text-muted">{user.isAdmin ? "Quản trị" : "Thành viên"}</p>
      </div>
      <form action={logout}>
        <button
          type="submit"
          title="Đăng xuất"
          className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"
        >
          <LogOut className="size-4" aria-hidden />
          <span className="sr-only">Đăng xuất</span>
        </button>
      </form>
    </div>
  );
}
