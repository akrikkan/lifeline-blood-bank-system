"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { Droplets, Heart, MapPin, Calendar, Search, ArrowRight, Shield, Users, ChevronRight, Lock } from "lucide-react";
import PageWrapper from "@/components/PageWrapper";
import PremiumCard from "@/components/PremiumCard";
import { useAuth } from "@/components/AuthContext";
import { useDB } from "@/components/useDB";

const stagger = { animate: { transition: { staggerChildren: 0.09 } } };
const fadeUp = { initial: { opacity: 0, y: 28 }, animate: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const } } };
const bloodTypes = ["A+", "A−", "B+", "B−", "O+", "O−", "AB+", "AB−"];

const features = [
  { href: "/hospital-panel", icon: Shield, title: "Hospital Panel", desc: "Manage blood inventory, request units, and track real-time availability across all partner hospitals.", tag: "Dashboard", iconBg: "bg-crimson-100 dark:bg-crimson-950/60 text-crimson-600 dark:text-crimson-400", from: "from-crimson-500/8", modal: "Full hospital management suite with donor tracking, inventory alerts, and real-time analytics.", locked: true },
  { href: "/blood-stock", icon: Droplets, title: "Blood Stock Search", desc: "Instantly find available blood units by type, province, district, and component — updated in real time.", tag: "Search", iconBg: "bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400", from: "from-blue-500/8", modal: "Advanced search across 8 blood types, 4 components, and all 9 Sri Lankan provinces.", locked: true },
  { href: "/blood-banks", icon: MapPin, title: "Blood Bank Directory", desc: "Locate the nearest blood bank with contact details, distance, and live capacity status.", tag: "Directory", iconBg: "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400", from: "from-emerald-500/8", modal: "Find blood banks across all 25 districts of Sri Lanka with phone, email, and directions.", locked: true },
  { href: "/camp-schedule", icon: Calendar, title: "Camp Schedule", desc: "Browse upcoming donation camps by province and district. Register as a volunteer or donor.", tag: "Events", iconBg: "bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400", from: "from-amber-500/8", modal: "View all upcoming camps, filter by location and date, and register in one click.", locked: true },
];

const steps = [
  { step: "01", title: "Register", desc: "Create your donor profile with your blood type, address, and contact info." },
  { step: "02", title: "Get Matched", desc: "Our system matches you to urgent blood requests near your location." },
  { step: "03", title: "Donate", desc: "Visit the nearest camp or blood bank and complete your donation." },
  { step: "04", title: "Save a Life", desc: "Your donation reaches the patient within hours — a true act of heroism." },
];

export default function HomePage() {
 // AFTER
const { isLoggedIn, users = [] } = useAuth();
  const { banks, camps, stock } = useDB();

  const realDonors = users.filter(u => u.role === "user").length;
  const stats = [
    { label: "Registered Donors", value: realDonors > 0 ? `${realDonors.toLocaleString()}+` : "12,400+", color: "text-crimson-500" },
    { label: "Blood Banks", value: `${banks.length}+`, color: "text-blue-500" },
    { label: "Upcoming Camps", value: `${camps.filter(c => c.status === "open").length}+`, color: "text-emerald-500" },
    { label: "Lives Saved", value: "60,000+", color: "text-purple-500" },
  ];

  return (
    <PageWrapper>
      {/* ── Hero ── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-obsidian-950 via-obsidian-900 to-obsidian-950 min-h-[88vh] flex items-center">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-1/3 left-1/4 w-[600px] h-[600px] bg-crimson-600/10 rounded-full blur-[120px]" />
          <div className="absolute inset-0 opacity-[0.035]" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.8) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.8) 1px,transparent 1px)", backgroundSize: "64px 64px" }} />
        </div>
        {bloodTypes.map((t, i) => (
          <motion.div key={t} initial={{ opacity: 0 }} animate={{ opacity: [0, 0.06, 0.06, 0] }} transition={{ delay: i * 0.9 + 1, duration: 4, repeat: Infinity, repeatDelay: bloodTypes.length * 0.9 }}
            style={{ position: "absolute", left: `${8 + (i % 4) * 23}%`, top: `${15 + Math.floor(i / 4) * 55}%` }} className="font-mono text-white text-5xl font-bold select-none pointer-events-none">{t}
          </motion.div>
        ))}
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
          <motion.div variants={stagger} initial="initial" animate="animate" className="max-w-3xl">
            <motion.div variants={fadeUp} className="inline-flex items-center gap-2 px-3 py-1.5 bg-crimson-950/60 border border-crimson-800/60 rounded-full text-crimson-400 text-xs font-medium mb-8">
              <span className="w-1.5 h-1.5 rounded-full bg-crimson-500 animate-pulse" /> Sri Lanka's Premier Blood Bank Platform
            </motion.div>
            <motion.h1 variants={fadeUp} className="text-5xl sm:text-6xl lg:text-7xl font-bold text-white leading-[1.05] tracking-tight mb-6" style={{ fontFamily: "Syne,sans-serif" }}>
              Every Drop<br /><span style={{ background: "linear-gradient(135deg,#f83b47,#ff9ea4,#f83b47)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>Saves a Life.</span>
            </motion.h1>
            <motion.p variants={fadeUp} className="text-lg text-obsidian-300 max-w-xl leading-relaxed mb-10">
              LifeLine connects blood donors, hospitals, and blood banks across Sri Lanka in real time — ensuring the right blood reaches the right patient at the right moment.
            </motion.p>
            <motion.div variants={fadeUp} className="flex flex-wrap items-center gap-4">
              {isLoggedIn ? (
                <Link href="/blood-stock" className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-crimson-600 hover:bg-crimson-700 text-white font-semibold rounded-xl transition-all duration-200 shadow-glow-red group">
                  <Search className="w-[18px] h-[18px]" /> Find Blood Now <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Link>
              ) : (
                <Link href="/login" className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-crimson-600 hover:bg-crimson-700 text-white font-semibold rounded-xl transition-all duration-200 shadow-glow-red group">
                  <Heart className="w-[18px] h-[18px] fill-white" /> Get Started Free <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Link>
              )}
              <Link href="/about" className="inline-flex items-center gap-2 px-6 py-3.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white font-semibold rounded-xl transition-all duration-200">Learn More</Link>
            </motion.div>
            {!isLoggedIn && (
              <motion.p variants={fadeUp} className="text-obsidian-400 text-sm mt-5 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> Sign in required to access all features
              </motion.p>
            )}
          </motion.div>
        </div>
        <div className="absolute bottom-0 left-0 right-0">
          <svg viewBox="0 0 1440 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full text-white dark:text-obsidian-950">
            <path d="M0 60L1440 60L1440 20C1200 60 720 0 0 40Z" fill="currentColor" />
          </svg>
        </div>
      </section>

      {/* ── Live Stats ── */}
      <section className="bg-white dark:bg-obsidian-950 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div initial="initial" whileInView="animate" viewport={{ once: true }} variants={stagger} className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            {stats.map((s) => (
              <motion.div key={s.label} variants={fadeUp} className="text-center">
                <div className={`text-3xl md:text-4xl font-bold mb-1 ${s.color}`} style={{ fontFamily: "Syne,sans-serif" }}>{s.value}</div>
                <p className="text-sm text-obsidian-500 dark:text-obsidian-400">{s.label}</p>
                {s.label === "Registered Donors" && realDonors > 0 && (
                  <p className="text-[10px] text-emerald-500 font-medium mt-0.5">● Live</p>
                )}
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ── Features Grid ── */}
      <section className="bg-obsidian-50 dark:bg-obsidian-900/30 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.55 }} className="text-center mb-16">
            <p className="text-xs font-semibold text-crimson-600 dark:text-crimson-400 uppercase tracking-widest mb-3">Platform Features</p>
            <h2 className="text-3xl md:text-4xl font-bold text-obsidian-900 dark:text-white mb-4" style={{ fontFamily: "Syne,sans-serif" }}>Everything You Need</h2>
            <p className="text-obsidian-500 dark:text-obsidian-400 max-w-xl mx-auto">A complete blood bank management ecosystem — from stock tracking to camp scheduling.</p>
            {!isLoggedIn && <p className="text-sm text-crimson-500 mt-2 flex items-center justify-center gap-1.5"><Lock className="w-3.5 h-3.5" /> Sign in to access all features</p>}
          </motion.div>
          <motion.div initial="initial" whileInView="animate" viewport={{ once: true }} variants={stagger} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {features.map((f) => (
              <motion.div key={f.href} variants={fadeUp}>
                <PremiumCard modalContent={
                  <div className="p-6">
                    <div className={`w-12 h-12 rounded-xl ${f.iconBg} flex items-center justify-center mb-4`}><f.icon className="w-6 h-6" /></div>
                    <h3 className="text-xl font-bold text-obsidian-900 dark:text-white mb-3" style={{ fontFamily: "Syne,sans-serif" }}>{f.title}</h3>
                    <p className="text-obsidian-600 dark:text-obsidian-300 mb-6 leading-relaxed">{f.modal}</p>
                    {isLoggedIn ? (
                      <Link href={f.href} className="inline-flex items-center gap-2 px-5 py-2.5 bg-crimson-600 hover:bg-crimson-700 text-white font-semibold rounded-xl transition-colors text-sm">Open {f.title} <ArrowRight className="w-4 h-4" /></Link>
                    ) : (
                      <Link href="/login" className="inline-flex items-center gap-2 px-5 py-2.5 bg-obsidian-800 hover:bg-obsidian-700 text-white font-semibold rounded-xl transition-colors text-sm"><Lock className="w-4 h-4" /> Sign in to access</Link>
                    )}
                  </div>
                }>
                  <div className={`p-6 bg-gradient-to-br ${f.from} to-transparent rounded-2xl h-full relative`}>
                    {f.locked && !isLoggedIn && (
                      <div className="absolute top-4 right-4">
                        <div className="w-7 h-7 rounded-lg bg-obsidian-800/60 flex items-center justify-center"><Lock className="w-3.5 h-3.5 text-obsidian-400" /></div>
                      </div>
                    )}
                    <div className="flex items-start justify-between mb-4">
                      <div className={`w-11 h-11 rounded-xl ${f.iconBg} flex items-center justify-center`}><f.icon className="w-5 h-5" /></div>
                      <span className="text-xs font-medium px-2.5 py-1 bg-white/70 dark:bg-obsidian-800/70 text-obsidian-600 dark:text-obsidian-300 rounded-full border border-obsidian-200/50 dark:border-obsidian-600/50">{f.tag}</span>
                    </div>
                    <h3 className="text-lg font-bold text-obsidian-900 dark:text-white mb-2" style={{ fontFamily: "Syne,sans-serif" }}>{f.title}</h3>
                    <p className="text-sm text-obsidian-600 dark:text-obsidian-300 leading-relaxed mb-5">{f.desc}</p>
                    {isLoggedIn ? (
                      <Link href={f.href} onClick={e => e.stopPropagation()} className="inline-flex items-center gap-1.5 text-sm font-semibold text-crimson-600 dark:text-crimson-400 group hover:gap-3 transition-all">
                        Explore <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </Link>
                    ) : (
                      <Link href="/login" onClick={e => e.stopPropagation()} className="inline-flex items-center gap-1.5 text-sm font-semibold text-obsidian-500 dark:text-obsidian-400 group">
                        <Lock className="w-3.5 h-3.5" /> Login required
                      </Link>
                    )}
                  </div>
                </PremiumCard>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ── How It Works ── */}
      <section className="bg-white dark:bg-obsidian-950 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.55 }} className="text-center mb-16">
            <p className="text-xs font-semibold text-crimson-600 dark:text-crimson-400 uppercase tracking-widest mb-3">The Process</p>
            <h2 className="text-3xl md:text-4xl font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>How LifeLine Works</h2>
          </motion.div>
          <motion.div initial="initial" whileInView="animate" viewport={{ once: true }} variants={stagger} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {steps.map((s) => (
              <motion.div key={s.step} variants={fadeUp} className="text-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center mx-auto mb-5 shadow-glow-red">
                  <span className="text-white font-bold text-lg" style={{ fontFamily: "Syne,sans-serif" }}>{s.step}</span>
                </div>
                <h3 className="font-bold text-obsidian-900 dark:text-white mb-2" style={{ fontFamily: "Syne,sans-serif" }}>{s.title}</h3>
                <p className="text-sm text-obsidian-500 dark:text-obsidian-400 leading-relaxed">{s.desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ── Blood Types ── */}
      <section className="bg-obsidian-50 dark:bg-obsidian-900/30 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-center text-xs font-semibold text-obsidian-400 uppercase tracking-widest mb-8">All Blood Types Covered</p>
          <div className="flex flex-wrap justify-center gap-4">
            {bloodTypes.map((type, i) => (
              <motion.div key={type} initial={{ opacity: 0, scale: 0.5 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.07, duration: 0.4, ease: [0.22, 1, 0.36, 1] }} whileHover={{ scale: 1.15, y: -4 }}
                className="w-16 h-16 rounded-2xl bg-white dark:bg-obsidian-800 border-2 border-crimson-100 dark:border-crimson-900 flex items-center justify-center shadow-sm hover:shadow-glow-red hover:border-crimson-400 dark:hover:border-crimson-600 transition-all duration-300 cursor-default">
                <span className="text-crimson-700 dark:text-crimson-400 font-bold text-sm font-mono">{type}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="bg-gradient-to-br from-crimson-600 via-crimson-700 to-crimson-800 py-20 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(circle at 2px 2px, white 1px, transparent 0)", backgroundSize: "32px 32px" }} />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.55 }}>
            <Heart className="w-12 h-12 text-crimson-200 mx-auto mb-6 fill-crimson-300" />
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4" style={{ fontFamily: "Syne,sans-serif" }}>Ready to Save a Life Today?</h2>
            <p className="text-crimson-100 mb-8 max-w-lg mx-auto">Join thousands of donors across Sri Lanka. Register now and be someone's hero.</p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              {isLoggedIn ? (
                <>
                  <Link href="/blood-stock" className="inline-flex items-center gap-2 px-7 py-3.5 bg-white text-crimson-700 font-bold rounded-xl hover:bg-crimson-50 transition-colors shadow-lg">
                    <Search className="w-4 h-4 text-crimson-600" /> Find Blood
                  </Link>
                  <Link href="/camp-schedule" className="inline-flex items-center gap-2 px-7 py-3.5 bg-crimson-800/60 text-white font-semibold rounded-xl border border-crimson-500/40 hover:bg-crimson-800 transition-colors">
                    <Calendar className="w-4 h-4" /> Find a Camp
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/login" className="inline-flex items-center gap-2 px-7 py-3.5 bg-white text-crimson-700 font-bold rounded-xl hover:bg-crimson-50 transition-colors shadow-lg">
                    <Heart className="w-4 h-4 fill-crimson-600 text-crimson-600" /> Become a Donor
                  </Link>
                  <Link href="/login?tab=signup" className="inline-flex items-center gap-2 px-7 py-3.5 bg-crimson-800/60 text-white font-semibold rounded-xl border border-crimson-500/40 hover:bg-crimson-800 transition-colors">
                    <Users className="w-4 h-4" /> Create Account
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        </div>
      </section>
    </PageWrapper>
  );
}
