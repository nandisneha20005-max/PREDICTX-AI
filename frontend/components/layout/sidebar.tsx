"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, ShieldCheck, X } from "lucide-react";
import { NAV_GROUPS, NAV_ITEMS } from "@/lib/navigation";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();

  const navContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand header */}
        <div className="flex h-16 items-center justify-between border-b border-slate-400/10 px-4">
          <Link
            href="/"
            onClick={isMobile ? onCloseMobile : undefined}
            className="flex items-center gap-3 overflow-hidden"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-400/30 bg-gradient-to-br from-blue-600/30 to-cyan-500/20 text-cyan-300 shadow-[0_0_16px_rgba(6,182,212,0.18)]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            {(!collapsed || isMobile) && (
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold tracking-wide text-slate-50">
                  PREDICTX AI
                </div>
                <div className="truncate text-[11px] text-cyan-300/80">
                  Predict Before It Fails.
                </div>
              </div>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800/70 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-slate-100 lg:inline-flex"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation groups */}
        <nav aria-label="Main Navigation" className="space-y-5 px-3 py-4">
          {NAV_GROUPS.map((group) => {
            const items = NAV_ITEMS.filter((item) => item.group === group);
            return (
              <div key={group}>
                {(!collapsed || isMobile) && (
                  <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {group}
                  </p>
                )}
                <ul className="space-y-1">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active =
                      item.href === "/"
                        ? pathname === "/"
                        : pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          onClick={isMobile ? onCloseMobile : undefined}
                          title={collapsed && !isMobile ? item.label : undefined}
                          className={`group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                            active
                              ? "border border-cyan-400/25 bg-gradient-to-r from-blue-600/20 to-cyan-500/10 text-cyan-200"
                              : "border border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-100"
                          } ${collapsed && !isMobile ? "justify-center px-2" : ""}`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              active
                                ? "text-cyan-300"
                                : "text-slate-400 group-hover:text-slate-200"
                            }`}
                            aria-hidden="true"
                          />
                          {(!collapsed || isMobile) && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>
      </div>

      {/* Footer note */}
      {(!collapsed || isMobile) && (
        <div className="border-t border-slate-400/10 p-4">
          <div className="rounded-lg border border-slate-400/10 bg-[#080f1d]/80 px-3 py-2.5">
            <p className="text-[11px] font-medium text-slate-300">AI4I 2020 Benchmark</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
              Estimates only. Human engineering review required.
            </p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-slate-400/10 bg-[#080f1d]/95 transition-all duration-200 lg:block ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        {navContent(false)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-slate-400/15 bg-[#080f1d]">
            {navContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
