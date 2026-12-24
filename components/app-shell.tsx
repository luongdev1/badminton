"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Activity, CalendarDays, CircleHelp, LayoutDashboard, Menu, Settings2, UsersRound, X } from "lucide-react";
import { signOutAdmin } from "@/app/login/actions";
import { getCurrentTeamName } from "@/app/settings/actions";

const navItems = [
  { label: "Tổng quan", href: "/", icon: LayoutDashboard },
  { label: "Buổi đánh", href: "/sessions", icon: CalendarDays },
  { label: "Thành viên", href: "/members", icon: UsersRound },
  { label: "Lịch sử & báo cáo", href: "/reports", icon: Activity },
  { label: "Cài đặt", href: "/settings", icon: Settings2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [teamName, setTeamName] = useState<string | null>(null);
  const activeItem = navItems.find((item) => item.href === pathname || (item.href !== "/" && pathname.startsWith(item.href)));

  useEffect(() => {
    if (pathname === "/choose-team") {
      setTeamName(null);
      return;
    }
    if (!isTeamRoute(pathname) || teamName) return;
    let cancelled = false;
    void getCurrentTeamName()
      .then((name) => {
        if (!cancelled) setTeamName(name);
      })
      .catch((cause: unknown) => {
        if (!cancelled) console.error("Could not load the current team name for the page title.", cause);
      });
    return () => {
      cancelled = true;
    };
  }, [pathname, teamName]);

  useEffect(() => {
    function onTeamNameUpdated(event: Event) {
      const nextTeamName = (event as CustomEvent<unknown>).detail;
      if (typeof nextTeamName === "string" && nextTeamName.trim()) {
        setTeamName(nextTeamName);
      }
    }
    window.addEventListener("rallymate:team-name-updated", onTeamNameUpdated);
    return () => window.removeEventListener("rallymate:team-name-updated", onTeamNameUpdated);
  }, []);

  useEffect(() => {
    if (pathname === "/share" || pathname.startsWith("/share/")) return;
    document.title = isTeamRoute(pathname) && teamName ? `${teamName} | RallyMate` : "RallyMate";
  }, [pathname, teamName]);

  if (pathname === "/login") {
    return <main className="min-h-screen bg-[#f7f9f7] px-4 py-8">{children}</main>;
  }
  if (pathname === "/share" || pathname.startsWith("/share/")) {
    return <main className="min-h-screen bg-[#f7f9f7] px-4 py-6 sm:px-7 sm:py-10">{children}</main>;
  }

  return (
    <div className="min-h-screen bg-[#f7f9f7]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-white px-5 py-6 lg:flex">
        <Brand />
        <p className="mb-3 mt-10 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Không gian đội</p>
        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const Icon = item.icon;
            return <Link key={item.href} href={item.href} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${active ? "bg-mint text-brand" : "text-slate-600 hover:bg-slate-50 hover:text-ink"}`}><Icon size={19} strokeWidth={1.8} />{item.label}</Link>;
          })}
        </nav>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-4 sm:px-7 lg:px-10">
            <div className="flex items-center gap-3">
              <button aria-label={menuOpen ? "Đóng menu" : "Mở menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)} className="flex h-10 w-10 items-center justify-center rounded-xl text-ink hover:bg-slate-100 lg:hidden">{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
              <div className="lg:hidden"><Brand compact /></div>
              <span className="hidden text-sm text-muted sm:block">{activeItem?.label ?? "Quản lý đội cầu lông"}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-right sm:block"><span className="block text-sm font-semibold text-ink">Quản trị viên</span><span className="block text-xs text-muted">Đội hiện tại</span></span>
              <form action={signOutAdmin}><button className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-xs font-bold text-white hover:bg-brand-dark" aria-label="Đăng xuất quản trị viên">QT</button></form>
            </div>
          </div>
          {menuOpen && <nav className="border-t border-line bg-white px-4 py-3 lg:hidden">{navItems.map((item) => { const Icon = item.icon; const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href); return <Link onClick={() => setMenuOpen(false)} key={item.href} href={item.href} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold ${active ? "bg-mint text-brand" : "text-slate-600"}`}><Icon size={18} />{item.label}</Link>; })}</nav>}
        </header>
        <main className="mx-auto min-h-[calc(100vh-68px)] max-w-[1440px] px-4 py-6 pb-24 sm:px-7 sm:py-8 lg:px-10 lg:pb-10">{children}</main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-white px-1 pb-[max(env(safe-area-inset-bottom),6px)] pt-2 lg:hidden">
        {navItems.map((item) => { const Icon = item.icon; const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href); const label = item.href === "/" ? "Tổng quan" : item.href === "/sessions" ? "Buổi đánh" : item.href === "/members" ? "Đội" : item.href === "/reports" ? "Báo cáo" : "Cài đặt"; return <Link key={item.href} href={item.href} className={`flex flex-col items-center gap-1 py-1.5 text-[10px] font-semibold ${active ? "text-brand" : "text-slate-500"}`}><Icon size={19} strokeWidth={active ? 2.4 : 1.8} />{label}</Link>; })}
      </nav>
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return <Link href="/" aria-label={compact ? "RallyMate - Trang chủ" : undefined} className="flex items-center gap-3">
    <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-brand text-white"><ShuttlecockIcon /></span>
    {!compact && <span><span className="block text-[15px] font-extrabold tracking-tight text-ink">RALLY<span className="text-brand">MATE</span></span><span className="mt-0.5 block text-[10px] font-medium text-muted">BADMINTON MANAGER</span></span>}
  </Link>;
}

function ShuttlecockIcon() {
  return <svg
    aria-hidden="true"
    width="23"
    height="23"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.35"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M5 4.5C7.3 2.9 9.7 2.2 12 2.2s4.7.7 7 2.3l-2.7 8.1H7.7L5 4.5Z" />
    <path d="M7.7 12.6h8.6l-1.1 5.2L12 21l-3.2-3.2-1.1-5.2Z" />
    <path d="m5.5 4.4 4 8.2M9 3.2l1.7 9.4M12 2.6v10M15 3.2l-1.7 9.4M18.5 4.4l-4 8.2" />
  </svg>;
}

function isTeamRoute(pathname: string) {
  return pathname === "/" || ["/sessions", "/members", "/reports", "/settings"].some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}
