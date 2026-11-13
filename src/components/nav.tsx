"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Landmark, LayoutGrid, Receipt, UserRound, Users } from "lucide-react";
import { cn } from "./ui";

const ITEMS = [
  { href: "/", label: "Tổng quan", Icon: LayoutGrid },
  { href: "/bills", label: "Tiền nhà", Icon: House },
  { href: "/expenses", label: "Chi tiêu", Icon: Receipt },
  { href: "/banks", label: "Chuyển khoản", Icon: Landmark },
];
const ADMIN = { href: "/members", label: "Thành viên", Icon: Users };
const ME = { href: "/me", label: "Cá nhân", Icon: UserRound };

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function SideNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const items = isAdmin ? [...ITEMS, ADMIN, ME] : [...ITEMS, ME];
  return (
    <nav aria-label="Chính" className="flex flex-col gap-0.5">
      {items.map(({ href, label, Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors",
              active ? "bg-primary-soft font-medium text-primary-ink" : "text-fg-2 hover:bg-surface-2 hover:text-fg",
            )}
          >
            <Icon className="size-[18px]" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const items = [...ITEMS, ME];
  return (
    <nav
      aria-label="Chính"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {items.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href) || (href === "/me" && pathname.startsWith("/members"));
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-15 flex-col items-center justify-center gap-1 text-[11px] font-medium",
                  active ? "text-primary-ink" : "text-muted",
                )}
              >
                <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
