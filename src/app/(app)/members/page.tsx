import type { Metadata } from "next";
import { Suspense } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { moveMember } from "@/app/actions";
import { PageSkeleton } from "@/components/skeleton";
import { Avatar, Card, CardHeader, PageHeader, Tag } from "@/components/ui";
import { requireAdminPage } from "@/lib/auth";
import { colorMap } from "@/lib/colors";
import { getCategorySettings, listAllMembers } from "@/lib/data";
import { AddMemberButton, CategorySettingsForm, MemberActions } from "./member-dialogs";

export const metadata: Metadata = { title: "Thành viên" };

export default function MembersPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Members />
    </Suspense>
  );
}

async function Members() {
  const admin = await requireAdminPage();
  const [members, settings] = await Promise.all([listAllMembers(), getCategorySettings()]);
  const colors = colorMap(members.filter((m) => !m.archived).map((m) => m.id));
  const inHouse = members.filter((m) => m.inHouse && !m.archived).length;

  return (
    <>
      <PageHeader
        title="Thành viên"
        description={`${inHouse} người đang ở trong nhà · ${members.filter((m) => !m.archived).length} tài khoản đăng nhập được`}
      >
        <AddMemberButton />
      </PageHeader>

      <Card>
        <CardHeader title="Tài khoản" hint="Mỗi người đăng nhập bằng cách chọn tên và nhập mật khẩu bạn cấp." />
        <ul className="divide-y divide-line">
          {members.map((m, i) => (
            <li key={m.id} className={`flex items-center gap-3 px-4 py-3 sm:px-5 ${m.archived ? "opacity-60" : ""}`}>
              <div className="flex flex-col">
                <form action={moveMember}>
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="dir" value="up" />
                  <button type="submit" disabled={i === 0} title="Lên" className="grid h-5 w-6 place-items-center rounded text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30">
                    <ChevronUp className="size-3.5" aria-hidden />
                    <span className="sr-only">Chuyển lên</span>
                  </button>
                </form>
                <form action={moveMember}>
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="dir" value="down" />
                  <button type="submit" disabled={i === members.length - 1} title="Xuống" className="grid h-5 w-6 place-items-center rounded text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30">
                    <ChevronDown className="size-3.5" aria-hidden />
                    <span className="sr-only">Chuyển xuống</span>
                  </button>
                </form>
              </div>
              <Avatar name={m.name} color={colors.get(m.id) ?? "var(--s-other)"} size={34} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {m.name}
                  {m.id === admin.id && <span className="font-normal text-muted"> (bạn)</span>}
                </p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {m.isAdmin && <Tag tone="primary">Quản trị</Tag>}
                  {m.inHouse ? <Tag>Ở trong nhà</Tag> : <Tag>Không chia tiền nhà</Tag>}
                  {m.archived && <Tag>Đã ẩn</Tag>}
                </div>
              </div>
              <MemberActions member={m} isSelf={m.id === admin.id} />
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mt-5">
        <CardHeader
          title="Các khoản tiền nhà"
          hint="Cách tính mặc định khi nhập tháng mới. Mỗi tháng vẫn có thể đổi riêng."
        />
        <CategorySettingsForm settings={settings} />
      </Card>
    </>
  );
}
