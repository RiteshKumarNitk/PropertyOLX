"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Compass, Heart, House, Plus, UserRound } from "lucide-react";

function useActive() {
  const path = usePathname();
  const params = useSearchParams();
  return (href: string) => {
    const [base, query] = href.split("?");
    if (base === "/") return path === "/";
    if (!path.startsWith(base)) return false;
    if (!query) return base !== "/explore" || !params.get("purpose");
    return new URLSearchParams(query).get("purpose") === params.get("purpose");
  };
}

export function PrimaryNav() {
  const active = useActive();
  const links = [["/explore?purpose=BUY", "Buy"], ["/explore?purpose=RENT", "Rent"], ["/post", "Sell"], ["/explore?segment=COMMERCIAL", "Commercial"]];
  return <nav aria-label="Primary" className="primary-nav">{links.map(([href, label]) =>
    <Link key={href} href={href} aria-current={active(href) && (href !== "/explore?segment=COMMERCIAL") ? "page" : undefined}>{label}</Link>)}</nav>;
}

export function BottomNav() {
  const path = usePathname();
  const items: [string, string, typeof House][] = [["/", "Home", House], ["/explore", "Search", Compass], ["/post", "Post", Plus], ["/saved", "Saved", Heart], ["/dashboard", "Account", UserRound]];
  return <nav className="bottom-nav" aria-label="Mobile navigation">{items.map(([href, label, Icon]) => {
    const current = href === "/" ? path === "/" : path.startsWith(href) || (href === "/dashboard" && path.startsWith("/admin"));
    return <Link key={href} href={href} className={href === "/post" ? "nav-post" : undefined} aria-current={current ? "page" : undefined}><Icon aria-hidden/>{label}</Link>;
  })}</nav>;
}

export function AdminTabs({ tabs }: { tabs: [string, string][] }) {
  const path = usePathname();
  return <nav className="tabs" aria-label="Administration">{tabs.map(([href, label]) =>
    <Link key={href} href={href} aria-current={(href === "/admin" ? path === "/admin" : path.startsWith(href)) ? "page" : undefined}>{label}</Link>)}</nav>;
}
