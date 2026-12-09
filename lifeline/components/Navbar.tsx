"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sun, Moon, Monitor, Menu, X, Droplets, ChevronDown,
  Bell, LogOut, User, Shield, CheckCheck, Trash2,
} from "lucide-react";
import { useTheme } from "./ThemeProvider";
import { useAuth } from "./AuthContext";
import { useNotifications } from "./useNotifications";

const navLinks = [
  { href: "/", label: "Home", public: true },
  { href: "/about", label: "About Us", public: true },
  { label: "Services", children: [
    { href: "/hospital-panel", label: "Hospital Panel" },
    { href: "/blood-stock",    label: "Blood Stock" },
    { href: "/blood-banks",    label: "Blood Banks" },
    { href: "/camp-schedule",  label: "Camp Schedule" },
  ]},
  { href: "/profile",  label: "Profile",  public: false },
  { href: "/contact",  label: "Contact",  public: false },
  { href: "/feedback", label: "Feedback", public: false },
];

// Type badge colours per notification type
const typeDot: Record<string, string> = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  email:   "bg-blue-500",
  message: "bg-violet-500",
  info:    "bg-crimson-500",
};

export default function Navbar() {
  const pathname = usePathname();
  const router   = useRouter();
  const { theme, setTheme } = useTheme();
  const { user, isAdmin, isLoggedIn, logout } = useAuth();

  // ── Real DB-backed notifications ──────────────────────────────────────────
  const {
    notifications,
    unreadCount,
    markRead,
    markAllRead,
    deleteNotification,
  } = useNotifications();

  const [scrolled,      setScrolled]      = useState(false);
  const [mobileOpen,    setMobileOpen]    = useState(false);
  const [servicesOpen,  setServicesOpen]  = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [notifOpen,     setNotifOpen]     = useState(false);
  const [userMenuOpen,  setUserMenuOpen]  = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const ThemeIcon = theme === "light" ? Sun : theme === "dark" ? Moon : Monitor;

  function handleLogout() {
    logout();
    router.push("/");
    setUserMenuOpen(false);
  }

  return (
    <>
      <motion.header
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className={`sticky top-0 z-50 w-full transition-all duration-300 ${
          scrolled
            ? "bg-white/90 dark:bg-obsidian-950/90 backdrop-blur-xl border-b border-obsidian-100 dark:border-obsidian-800 shadow-sm"
            : "bg-white dark:bg-obsidian-950"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 md:h-20">

            {/* Logo */}
            <Link href="/" className="flex items-center gap-2.5 group">
              <motion.div whileHover={{ rotate: [0, -10, 10, 0] }} transition={{ duration: 0.4 }}>
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center shadow-glow-red">
                  <Droplets className="w-5 h-5 text-white" />
                </div>
              </motion.div>
              <div>
                <span className="text-lg font-bold tracking-tight text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne, sans-serif" }}>
                  Life<span className="text-crimson-600">Line</span>
                </span>
                <p className="text-[10px] text-obsidian-400 dark:text-obsidian-500 leading-none -mt-0.5">Blood Bank Management</p>
              </div>
            </Link>

            {/* Desktop Nav */}
            <nav className="hidden md:flex items-center gap-1">
              {navLinks.map((link) =>
                link.children ? (
                  <div key={link.label} className="relative"
                    onMouseEnter={() => setServicesOpen(true)}
                    onMouseLeave={() => setServicesOpen(false)}>
                    <button className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                      link.children.some(c => c.href === pathname)
                        ? "text-crimson-600 dark:text-crimson-400 bg-crimson-50 dark:bg-crimson-950/40"
                        : "text-obsidian-600 dark:text-obsidian-300 hover:text-obsidian-900 dark:hover:text-white hover:bg-obsidian-100/60 dark:hover:bg-obsidian-800/60"
                    }`}>
                      {link.label}
                      <motion.span animate={{ rotate: servicesOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
                        <ChevronDown className="w-3.5 h-3.5" />
                      </motion.span>
                    </button>
                    <AnimatePresence>
                      {servicesOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 8, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 8, scale: 0.95 }}
                          transition={{ duration: 0.15 }}
                          className="absolute top-full left-0 mt-1 w-52 bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-700 rounded-xl shadow-xl overflow-hidden">
                          {link.children.map((child) => (
                            <Link key={child.href} href={child.href} onClick={() => setServicesOpen(false)}
                              className={`flex items-center gap-2 px-4 py-3 text-sm transition-colors ${
                                pathname === child.href
                                  ? "bg-crimson-50 dark:bg-crimson-950/40 text-crimson-600 dark:text-crimson-400"
                                  : "text-obsidian-700 dark:text-obsidian-300 hover:bg-obsidian-50 dark:hover:bg-obsidian-800"
                              }`}>
                              <span className="w-1.5 h-1.5 rounded-full bg-crimson-500 opacity-60" />{child.label}
                            </Link>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ) : (
                  <Link key={link.href} href={link.href!}
                    className={`px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                      pathname === link.href
                        ? "text-crimson-600 dark:text-crimson-400 bg-crimson-50 dark:bg-crimson-950/40"
                        : "text-obsidian-600 dark:text-obsidian-300 hover:text-obsidian-900 dark:hover:text-white hover:bg-obsidian-100/60 dark:hover:bg-obsidian-800/60"
                    }`}>
                    {link.label}
                  </Link>
                )
              )}
            </nav>

            {/* Right side */}
            <div className="flex items-center gap-2">

              {/* Theme switcher */}
              <div className="relative">
                <button
                  onClick={() => setThemeMenuOpen(!themeMenuOpen)}
                  onBlur={() => setTimeout(() => setThemeMenuOpen(false), 150)}
                  className="p-2 rounded-lg text-obsidian-500 dark:text-obsidian-400 hover:bg-obsidian-100 dark:hover:bg-obsidian-800 transition-colors">
                  <ThemeIcon className="w-[18px] h-[18px]" />
                </button>
                <AnimatePresence>
                  {themeMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.95 }}
                      className="absolute right-0 top-full mt-2 w-36 bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-700 rounded-xl shadow-xl overflow-hidden z-50">
                      {(["light", "dark", "system"] as const).map((t) => (
                        <button key={t} onClick={() => { setTheme(t); setThemeMenuOpen(false); }}
                          className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm capitalize transition-colors ${
                            theme === t
                              ? "text-crimson-600 dark:text-crimson-400 bg-crimson-50 dark:bg-crimson-950/40"
                              : "text-obsidian-700 dark:text-obsidian-300 hover:bg-obsidian-50 dark:hover:bg-obsidian-800"
                          }`}>
                          {t === "light" ? <Sun className="w-3.5 h-3.5" /> : t === "dark" ? <Moon className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />}
                          {t}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* ── Notifications bell ── */}
              {isLoggedIn && (
                <div className="relative">
                  <button
                    onClick={() => setNotifOpen(prev => !prev)}
                    onBlur={() => setTimeout(() => setNotifOpen(false), 200)}
                    className="relative p-2 rounded-lg text-obsidian-500 dark:text-obsidian-400 hover:bg-obsidian-100 dark:hover:bg-obsidian-800 transition-colors">
                    <Bell className="w-[18px] h-[18px]" />
                    {unreadCount > 0 && (
                      <motion.span
                        key={unreadCount}
                        initial={{ scale: 0.5 }}
                        animate={{ scale: 1 }}
                        className="absolute top-1 right-1 w-4 h-4 bg-crimson-600 rounded-full text-[10px] text-white flex items-center justify-center font-bold">
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </motion.span>
                    )}
                  </button>

                  <AnimatePresence>
                    {notifOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.95 }}
                        className="absolute right-0 top-full mt-2 w-80 bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-700 rounded-xl shadow-xl z-50 flex flex-col max-h-96">

                        {/* Header */}
                        <div className="flex items-center justify-between px-4 py-3 border-b border-obsidian-100 dark:border-obsidian-700 flex-shrink-0">
                          <p className="font-semibold text-sm text-obsidian-900 dark:text-white">
                            Notifications
                            {unreadCount > 0 && (
                              <span className="ml-2 text-[10px] bg-crimson-600 text-white px-1.5 py-0.5 rounded-full">{unreadCount}</span>
                            )}
                          </p>
                          {unreadCount > 0 && (
                            <button
                              onClick={markAllRead}
                              className="flex items-center gap-1 text-[11px] text-crimson-600 dark:text-crimson-400 hover:underline font-medium">
                              <CheckCheck className="w-3 h-3" /> Mark all read
                            </button>
                          )}
                        </div>

                        {/* List */}
                        <div className="overflow-y-auto flex-1">
                          {notifications.length === 0 ? (
                            <div className="px-4 py-8 text-center">
                              <Bell className="w-8 h-8 mx-auto mb-2 text-obsidian-300 dark:text-obsidian-600" />
                              <p className="text-sm text-obsidian-400">No notifications yet</p>
                            </div>
                          ) : (
                            notifications.map(n => (
                              <div
                                key={n.id}
                                onClick={() => {
                                  if (!isAdmin && n.type === "message" && n.relatedConversationId) {
                                    setNotifOpen(false);
                                    if (pathname === "/contact") {
                                      window.dispatchEvent(new CustomEvent("lifeline:open-conversation", { detail: n.relatedConversationId }));
                                    } else {
                                      router.push(`/contact?conversationId=${encodeURIComponent(n.relatedConversationId)}`);
                                    }
                                    return;
                                  }
                                  if (!n.read) markRead(n.id);
                                }}
                                className={`group flex items-start gap-3 px-4 py-3 border-b border-obsidian-50 dark:border-obsidian-800 cursor-pointer transition-colors hover:bg-obsidian-50 dark:hover:bg-obsidian-800/60 ${
                                  !n.read ? "bg-crimson-50/50 dark:bg-crimson-950/20" : ""
                                }`}>

                                {/* Coloured dot per type */}
                                <span className={`flex-shrink-0 w-2 h-2 rounded-full mt-1.5 ${typeDot[n.type] ?? "bg-obsidian-400"}`} />

                                <div className="flex-1 min-w-0">
                                  {/* Admin sees who triggered it */}
                                  {isAdmin && typeof n.userId === "object" && n.userId !== null && (
                                    <p className="text-[10px] text-obsidian-400 mb-0.5 font-medium">
                                      {(n.userId as { fullName: string }).fullName}
                                    </p>
                                  )}
                                  <p className={`text-sm leading-snug ${!n.read ? "font-semibold text-obsidian-900 dark:text-white" : "font-medium text-obsidian-700 dark:text-obsidian-300"}`}>
                                    {n.subject}
                                  </p>
                                  <p className="text-xs text-obsidian-500 dark:text-obsidian-400 mt-0.5 leading-relaxed line-clamp-2">
                                    {n.message}
                                  </p>
                                  <p className="text-[10px] text-obsidian-300 dark:text-obsidian-600 mt-1">
                                    {new Date(n.createdAt).toLocaleString()}
                                  </p>
                                </div>

                                {/* Delete (admin hover) */}
                                {isAdmin && (
                                  <button
                                    onClick={e => { e.stopPropagation(); deleteNotification(n.id); }}
                                    className="flex-shrink-0 opacity-0 group-hover:opacity-100 p-1 rounded-lg text-obsidian-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* User menu / Sign in */}
              {isLoggedIn ? (
                <div className="relative">
                  <button
                    onClick={() => setUserMenuOpen(!userMenuOpen)}
                    onBlur={() => setTimeout(() => setUserMenuOpen(false), 150)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-obsidian-100 dark:bg-obsidian-800 hover:bg-obsidian-200 dark:hover:bg-obsidian-700 transition-colors">
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white ${isAdmin ? "bg-amber-600" : "bg-crimson-600"}`}>
                      {user?.avatar}
                    </div>
                    <span className="text-sm font-medium text-obsidian-800 dark:text-obsidian-200 hidden md:block max-w-[100px] truncate">
                      {user?.fullName.split(" ")[0]}
                    </span>
                    {isAdmin && <Shield className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />}
                  </button>
                  <AnimatePresence>
                    {userMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.95 }}
                        className="absolute right-0 top-full mt-2 w-52 bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-700 rounded-xl shadow-xl overflow-hidden z-50">
                        <div className="px-4 py-3 border-b border-obsidian-100 dark:border-obsidian-700">
                          <p className="font-semibold text-sm text-obsidian-900 dark:text-white">{user?.fullName}</p>
                          <p className="text-xs text-obsidian-500 dark:text-obsidian-400">{user?.email}</p>
                          <span className={`inline-flex items-center gap-1 mt-1.5 text-[10px] px-2 py-0.5 rounded-full font-semibold ${isAdmin ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400" : "bg-crimson-100 text-crimson-700 dark:bg-crimson-950/60 dark:text-crimson-400"}`}>
                            {isAdmin ? <Shield className="w-2.5 h-2.5" /> : <User className="w-2.5 h-2.5" />}
                            {isAdmin ? "Admin" : "User"}
                          </span>
                        </div>
                        {isAdmin && (
                          <Link href="/admin" onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-2 px-4 py-2.5 text-sm text-obsidian-700 dark:text-obsidian-300 hover:bg-obsidian-50 dark:hover:bg-obsidian-800 transition-colors">
                            <Shield className="w-4 h-4 text-amber-500" /> Admin Dashboard
                          </Link>
                        )}
                        <Link href="/profile" onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 px-4 py-2.5 text-sm text-obsidian-700 dark:text-obsidian-300 hover:bg-obsidian-50 dark:hover:bg-obsidian-800 transition-colors">
                          <User className="w-4 h-4" /> My Profile
                        </Link>
                        <button onClick={handleLogout}
                          className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors">
                          <LogOut className="w-4 h-4" /> Sign Out
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <Link href="/login"
                  className="hidden md:inline-flex items-center gap-2 px-4 py-2 bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-semibold rounded-xl transition-all duration-200 shadow-sm hover:shadow-glow-red">
                  Sign In
                </Link>
              )}

              <button onClick={() => setMobileOpen(!mobileOpen)}
                className="md:hidden p-2 rounded-lg text-obsidian-600 dark:text-obsidian-300 hover:bg-obsidian-100 dark:hover:bg-obsidian-800 transition-colors">
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </motion.header>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, x: "100%" }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: "100%" }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-40 md:hidden">
            <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
            <div className="absolute right-0 top-0 h-full w-72 bg-white dark:bg-obsidian-950 shadow-2xl overflow-y-auto">
              <div className="p-6 pt-20 space-y-1">
                <Link href="/" onClick={() => setMobileOpen(false)} className={`block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${pathname === "/" ? "text-crimson-600 dark:text-crimson-400 bg-crimson-50 dark:bg-crimson-950/40" : "text-obsidian-700 dark:text-obsidian-300"}`}>Home</Link>
                <Link href="/about" onClick={() => setMobileOpen(false)} className={`block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${pathname === "/about" ? "text-crimson-600 dark:text-crimson-400 bg-crimson-50 dark:bg-crimson-950/40" : "text-obsidian-700 dark:text-obsidian-300"}`}>About Us</Link>
                <p className="px-3 py-2 text-[10px] font-semibold text-obsidian-400 uppercase tracking-wider">Services</p>
                {["/hospital-panel", "/blood-stock", "/blood-banks", "/camp-schedule"].map((href) => (
                  <Link key={href} href={href} onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 pl-6 pr-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${pathname === href ? "text-crimson-600 dark:text-crimson-400 bg-crimson-50 dark:bg-crimson-950/40" : "text-obsidian-700 dark:text-obsidian-300"}`}>
                    <span className="w-1 h-1 rounded-full bg-crimson-500" />
                    {href.replace("/", "").split("-").map(w => w[0].toUpperCase() + w.slice(1)).join(" ")}
                  </Link>
                ))}
                <Link href="/contact"  onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 rounded-lg text-sm font-medium text-obsidian-700 dark:text-obsidian-300">Contact</Link>
                <Link href="/feedback" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 rounded-lg text-sm font-medium text-obsidian-700 dark:text-obsidian-300">Feedback</Link>
                <div className="pt-4 border-t border-obsidian-100 dark:border-obsidian-800">
                  {isLoggedIn ? (
                    <button onClick={() => { handleLogout(); setMobileOpen(false); }}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-red-600 text-white font-semibold rounded-xl text-sm">
                      <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                  ) : (
                    <Link href="/login" onClick={() => setMobileOpen(false)}
                      className="flex justify-center items-center px-4 py-3 bg-crimson-600 text-white font-semibold rounded-xl transition-colors text-sm">
                      Sign In
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}