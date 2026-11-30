"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";

const siteName = process.env.NEXT_PUBLIC_SITE_NAME ?? "FXXK IT";

export function ThemeScript() {
  // No-flash theme detection — runs before React hydrates
  const code = `
    (function() {
      try {
        var t = localStorage.getItem('theme');
        if (t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
          document.documentElement.classList.add('dark');
        }
      } catch (e) {}
      // Migrate storage written under the retired name (base64-packed so the
      // old prefix never appears in shipped HTML). Runs pre-hydration.
      try {
        var old = atob('bHVub3ZlbF8=');
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k && k.indexOf(old) === 0) {
            localStorage.setItem('fxxk-it_' + k.slice(old.length), localStorage.getItem(k));
            localStorage.removeItem(k);
          }
        }
      } catch (e) {}
    })();
  `;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}

// Mobile nav items — icons + href, rendered identically inside the
// desktop <nav> and the mobile drawer so behaviour stays in sync.
type NavItem = { href: string; label: string; icon: React.ReactNode; match: (p: string) => boolean };
const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Beranda", icon: (
    <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
  ), match: (p) => p === "/" },
  { href: "/search?type=translated", label: "Terjemahan", icon: (
    <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="m5 8 6 6"></path><path d="m4 14 6-6 2-3"></path><path d="M2 5h12"></path><path d="M7 2h1"></path><path d="m22 22-5-10-5 10"></path><path d="M14 18h6"></path></svg>
  ), match: () => false },
  { href: "/search?type=original", label: "Original", icon: (
    <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>
  ), match: () => false },
  { href: "/search?status=ongoing", label: "Ongoing", icon: (
    <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path></svg>
  ), match: () => false },
  { href: "/search?status=completed", label: "Completed", icon: (
    <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"></path></svg>
  ), match: () => false },
  { href: "/profile", label: "Profil", icon: (
    <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
  ), match: (p) => p.startsWith("/profile") },
];

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [q, setQ] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [genres, setGenres] = useState<string[]>([]);

  useEffect(() => {
    const isDark = document.documentElement.classList.contains("dark");
    setTheme(isDark ? "dark" : "light");
  }, []);

  // Close drawer on route change so the user lands on the new page cleanly
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Body scroll lock + ESC-to-close while the drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMobileOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  // Lazy-load genres from the public search endpoint once the drawer mounts.
  // We only render genres inside the mobile drawer, so we only fetch on demand.
  useEffect(() => {
    if (!mobileOpen || genres.length > 0) return;
    let cancelled = false;
    fetch("/api/genres")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: string[]) => {
        if (!cancelled) setGenres(Array.isArray(data) ? data : []);
      })
      .catch(() => {/* swallow — drawer still works without genres */});
    return () => {
      cancelled = true;
    };
  }, [mobileOpen, genres.length]);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem("theme", next);
  }

  function onSearch(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    if (term) {
      setMobileOpen(false);
      router.push(`/search?q=${encodeURIComponent(term)}`);
    }
  }

  return (
    <header className="sticky top-0 z-40 glass border-b border-black/5 dark:border-white/5 shadow-glass transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 h-12 md:h-16 flex items-center gap-2 sm:gap-4">
        {/* Logo */}
        <Link
          href="/"
          className="text-base sm:text-xl font-bold text-accent shrink-0 flex items-center gap-1.5 sm:gap-2"
        >
          <span className="text-xl sm:text-2xl">🌙</span>
          <span className="font-serif tracking-tight">{siteName}</span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-4 text-sm">
          {NAV_ITEMS.map((item) => {
            const active = item.match ? item.match(pathname) : false;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 ${
                  active ? "font-semibold text-accent" : "opacity-70 hover:opacity-100"
                }`}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Desktop search (inline) */}
        <form onSubmit={onSearch} className="hidden md:flex flex-1 max-w-md ml-auto">
          <input
            type="search"
            placeholder="Cari novel, penulis, genre..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full px-3 py-1.5 rounded-lg bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </form>

        {/* Mobile right cluster: search + theme + hamburger.
            Header is 48px tall, so icons only — search input lives in the drawer. */}
        <div className="ml-auto flex items-center gap-0.5 md:gap-2 md:ml-0">
          {/* Search — routes to /search page on mobile (no overlay) */}
          <button
            onClick={() => router.push("/search")}
            aria-label="Buka pencarian"
            className="md:hidden p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0 text-lg leading-none"
          >
            🔍
          </button>

          {/* Theme */}
          <button
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Mode terang" : "Mode gelap"}
            className="md:hidden p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0 text-lg leading-none"
          >
            {theme === "dark" ? "☀️" : "🌙"}
          </button>

          {/* Hamburger */}
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Buka menu"
            aria-expanded={mobileOpen}
            className="md:hidden p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0 text-xl leading-none"
          >
            ☰
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      <div
        className={`md:hidden fixed inset-0 z-50 overflow-hidden ${mobileOpen ? "pointer-events-auto" : "pointer-events-none"}`}
        aria-hidden={!mobileOpen}
      >
        {/* Backdrop */}
        <button
          aria-label="Tutup menu"
          tabIndex={mobileOpen ? 0 : -1}
          onClick={() => setMobileOpen(false)}
          className={`absolute inset-0 bg-black/60 transition-opacity duration-300 ${
            mobileOpen ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Panel */}
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi"
          className={`absolute right-0 top-0 bottom-0 w-72 max-w-[85vw] bg-bg-light dark:bg-bg-dark border-l border-black/10 dark:border-white/10 shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
            mobileOpen ? "translate-x-0" : "translate-x-full"
          }`}
        >
          {/* Drawer header */}
          <div className="flex items-center justify-between px-4 h-12 md:h-16 border-b border-black/10 dark:border-white/10 shrink-0">
            <span className="font-bold text-accent flex items-center gap-2">
              <span>🌙</span>
              <span className="font-serif">{siteName}</span>
            </span>
            <button
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup menu"
              className="p-2 -mr-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-xl leading-none"
            >
              ✕
            </button>
          </div>

          {/* Drawer nav — tap targets ≥44px per Apple HIG */}
          <nav className="flex-1 overflow-y-auto py-2">
            {/* Search input (mobile only — desktop has inline search in header) */}
            <form onSubmit={onSearch} className="md:hidden px-3 pb-3">
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sm opacity-50">🔍</span>
                <input
                  type="search"
                  placeholder="Cari novel, penulis..."
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
            </form>

            {NAV_ITEMS.map((item) => {
              const active = item.match ? item.match(pathname) : false;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-4 min-h-[48px] text-base transition-colors ${
                    active
                      ? "bg-accent/10 text-accent font-semibold border-l-4 border-accent"
                      : "hover:bg-black/5 dark:hover:bg-white/5 border-l-4 border-transparent active:bg-black/10 dark:active:bg-white/10"
                  }`}
                >
                  <span className="text-2xl w-8 text-center">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {/* Genres — only inside drawer on mobile (per spec). Desktop renders them inline on home. */}
            {genres.length > 0 && (
              <div className="md:hidden mt-4 px-4 pb-2 border-t border-black/5 dark:border-white/5 pt-3">
                <h3 className="text-[11px] uppercase tracking-wider opacity-50 font-bold mb-2">
                  Genre
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {genres.map((g) => (
                    <Link
                      key={g}
                      href={`/search?genre=${encodeURIComponent(g)}`}
                      onClick={() => setMobileOpen(false)}
                      className="px-2.5 py-1 text-xs rounded-full bg-black/5 dark:bg-white/10 hover:bg-accent hover:text-white transition"
                    >
                      {g}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </nav>

          {/* Drawer footer: theme toggle */}
          <div className="border-t border-black/10 dark:border-white/10 px-4 py-3 shrink-0">
            <button
              onClick={toggleTheme}
              className="w-full flex items-center gap-3 min-h-[48px] px-2 -mx-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <span className="text-2xl w-8 text-center">{theme === "dark" ? "☀️" : "🌙"}</span>
              <span className="text-base">{theme === "dark" ? "Mode Terang" : "Mode Gelap"}</span>
            </button>
            <p className="mt-2 text-xs opacity-50">Tekan ESC atau tap di luar untuk tutup</p>
          </div>
        </aside>
      </div>
    </header>
  );
}
