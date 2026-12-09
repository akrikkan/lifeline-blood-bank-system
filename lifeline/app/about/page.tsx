"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { Heart, Shield, Users, Zap, Globe, Award, Droplets } from "lucide-react";
import PageWrapper from "@/components/PageWrapper";
import { useAuth } from "@/components/AuthContext";
import { useDB } from "@/components/useDB";

const stagger = { animate: { transition: { staggerChildren: 0.09 } } };
const fadeUp = { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const } } };

const values = [
  { icon: Heart, title: "Life First", desc: "Every decision is guided by the singular goal of saving human lives through accessible blood donation.", cls: "text-crimson-500 bg-crimson-100 dark:bg-crimson-950/60" },
  { icon: Shield, title: "Trust & Safety", desc: "Rigorous verification of all partner hospitals and blood banks to ensure quality and transparency.", cls: "text-blue-500 bg-blue-100 dark:bg-blue-950/60" },
  { icon: Zap, title: "Speed", desc: "Real-time inventory tracking so critical cases are matched to available units in minutes, not hours.", cls: "text-amber-500 bg-amber-100 dark:bg-amber-950/60" },
  { icon: Globe, title: "Nationwide Reach", desc: "Coverage across all 9 provinces and 25 districts of Sri Lanka — no patient left without support.", cls: "text-emerald-500 bg-emerald-100 dark:bg-emerald-950/60" },
  { icon: Users, title: "Community", desc: "Building a culture of giving through education, events, and recognition of donor heroes.", cls: "text-purple-500 bg-purple-100 dark:bg-purple-950/60" },
  { icon: Award, title: "Excellence", desc: "Continuously improving our platform based on feedback from donors, hospitals, and patients.", cls: "text-orange-500 bg-orange-100 dark:bg-orange-950/60" },
];

const team = [
  { name: "Dr. Amali Perera", role: "Chief Medical Officer", initials: "AP", color: "from-crimson-500 to-crimson-700" },
  { name: "Kasun Jayawardena", role: "Platform Lead", initials: "KJ", color: "from-blue-500 to-blue-700" },
  { name: "Nishani Fernando", role: "Operations Director", initials: "NF", color: "from-emerald-500 to-emerald-700" },
  { name: "Rajan Krishnan", role: "Hospital Relations", initials: "RK", color: "from-amber-500 to-amber-700" },
  { name: "Sashini Mendis", role: "Community Manager", initials: "SM", color: "from-purple-500 to-purple-700" },
  { name: "Dilshan Pelis", role: "Tech Lead", initials: "DP", color: "from-obsidian-500 to-obsidian-700" },
];

export default function AboutPage() {
  const { isLoggedIn, users } = useAuth();
  const { banks, camps } = useDB();
  const realDonors = users.filter(u => u.role === "user").length;

  const liveStats = [
    { val: realDonors > 0 ? `${realDonors.toLocaleString()}` : "12,400+", label: "Registered Donors", color: "text-crimson-500" },
    { val: `${(banks.length * 14000).toLocaleString()}+`, label: "Units Collected", color: "text-blue-500" },
    { val: `${banks.length}+`, label: "Partner Hospitals", color: "text-emerald-500" },
    { val: "60,000+", label: "Lives Saved", color: "text-purple-500" },
  ];

  return (
    <PageWrapper>
      {/* Hero */}
      <section className="relative bg-gradient-to-br from-obsidian-950 via-obsidian-900 to-obsidian-950 py-24 overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-crimson-600/8 rounded-full blur-[120px]" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div variants={stagger} initial="initial" animate="animate">
            <motion.p variants={fadeUp} className="text-xs font-semibold text-crimson-400 uppercase tracking-widest mb-4">Our Story</motion.p>
            <motion.h1 variants={fadeUp} className="text-4xl md:text-6xl font-bold text-white mb-6" style={{ fontFamily: "Syne, sans-serif" }}>
              About <span style={{ background: "linear-gradient(135deg,#f83b47,#ff9ea4)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>LifeLine</span>
            </motion.h1>
            <motion.p variants={fadeUp} className="text-lg text-obsidian-300 max-w-2xl mx-auto leading-relaxed">
              Welcome to LifeLine — a dedicated platform committed to saving lives through blood donation. Our mission is to connect blood donors with those in urgent need, bridging the gap and ensuring timely support in critical moments.
            </motion.p>
          </motion.div>
        </div>
      </section>

      {/* Live Stats */}
      <section className="bg-white dark:bg-obsidian-950 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div initial="initial" whileInView="animate" viewport={{ once: true }} variants={stagger} className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            {liveStats.map((s) => (
              <motion.div key={s.label} variants={fadeUp} className="text-center">
                <div className={`text-3xl md:text-4xl font-bold mb-1 ${s.color}`} style={{ fontFamily: "Syne, sans-serif" }}>{s.val}</div>
                <p className="text-sm text-obsidian-500 dark:text-obsidian-400">{s.label}</p>
                {s.label === "Registered Donors" && realDonors > 0 && (
                  <p className="text-[10px] text-emerald-500 font-medium mt-0.5">● Live count</p>
                )}
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Mission */}
      <section className="bg-obsidian-50 dark:bg-obsidian-900/30 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <motion.div initial={{ opacity: 0, x: -40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }}>
              <p className="text-xs font-semibold text-crimson-600 dark:text-crimson-400 uppercase tracking-widest mb-3">Our Mission</p>
              <h2 className="text-3xl md:text-4xl font-bold text-obsidian-900 dark:text-white mb-6" style={{ fontFamily: "Syne, sans-serif" }}>
                Bridging the Gap Between Donors and Lives in Need
              </h2>
              <p className="text-obsidian-600 dark:text-obsidian-300 leading-relaxed mb-5">
                At LifeLine, we believe every drop counts. Our user-friendly platform simplifies the process of finding donors, raising awareness, and building a community of heroes.
              </p>
              <p className="text-obsidian-600 dark:text-obsidian-300 leading-relaxed mb-8">
                Founded in 2024, LifeLine has grown to serve all 9 provinces across Sri Lanka, partnering with hospitals and blood banks to ensure no patient goes without blood they urgently need.
              </p>
              <div className="flex items-center gap-2 text-crimson-600 dark:text-crimson-400 font-semibold">
                <Heart className="w-5 h-5 fill-crimson-600 dark:fill-crimson-400" />
                Join us — one donation at a time.
              </div>
              {!isLoggedIn && (
                <div className="mt-6">
                  <Link href="/login" className="inline-flex items-center gap-2 px-6 py-3 bg-crimson-600 hover:bg-crimson-700 text-white font-semibold rounded-xl transition-colors shadow-glow-red text-sm">
                    Join LifeLine Today →
                  </Link>
                </div>
              )}
            </motion.div>
            <motion.div initial={{ opacity: 0, x: 40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="grid grid-cols-2 gap-4">
              {liveStats.map(s => (
                <div key={s.label} className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6 text-center">
                  <p className={`text-3xl font-bold mb-1 ${s.color}`} style={{ fontFamily: "Syne, sans-serif" }}>{s.val}</p>
                  <p className="text-xs text-obsidian-500 dark:text-obsidian-400">{s.label}</p>
                </div>
              ))}
            </motion.div>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="bg-white dark:bg-obsidian-950 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-14">
            <p className="text-xs font-semibold text-crimson-600 dark:text-crimson-400 uppercase tracking-widest mb-3">What We Stand For</p>
            <h2 className="text-3xl md:text-4xl font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne, sans-serif" }}>Our Core Values</h2>
          </motion.div>
          <motion.div initial="initial" whileInView="animate" viewport={{ once: true }} variants={stagger} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {values.map((v) => (
              <motion.div key={v.title} variants={fadeUp} whileHover={{ y: -6, scale: 1.02 }} transition={{ duration: 0.25 }}
                className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6 hover:shadow-[0_0_0_1px_rgba(229,29,42,0.2),0_12px_40px_rgba(0,0,0,0.1)] dark:hover:shadow-[0_0_0_1px_rgba(229,29,42,0.25),0_12px_40px_rgba(0,0,0,0.3)] transition-all duration-300">
                <div className={`w-11 h-11 rounded-xl ${v.cls} flex items-center justify-center mb-4`}><v.icon className="w-5 h-5" /></div>
                <h3 className="font-bold text-obsidian-900 dark:text-white mb-2" style={{ fontFamily: "Syne, sans-serif" }}>{v.title}</h3>
                <p className="text-sm text-obsidian-600 dark:text-obsidian-300 leading-relaxed">{v.desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Team */}
      <section className="bg-obsidian-50 dark:bg-obsidian-900/30 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-14">
            <p className="text-xs font-semibold text-crimson-600 dark:text-crimson-400 uppercase tracking-widest mb-3">The People</p>
            <h2 className="text-3xl md:text-4xl font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne, sans-serif" }}>Meet the Team</h2>
          </motion.div>
          <motion.div initial="initial" whileInView="animate" viewport={{ once: true }} variants={stagger} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
            {team.map((member) => (
              <motion.div key={member.name} variants={fadeUp} whileHover={{ y: -6, scale: 1.05 }} transition={{ duration: 0.25 }} className="text-center">
                <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${member.color} flex items-center justify-center mx-auto mb-3 shadow-glow-red`}>
                  <span className="text-white text-lg font-bold" style={{ fontFamily: "Syne, sans-serif" }}>{member.initials}</span>
                </div>
                <h3 className="font-bold text-obsidian-900 dark:text-white text-xs leading-tight mb-0.5" style={{ fontFamily: "Syne, sans-serif" }}>{member.name}</h3>
                <p className="text-[11px] text-obsidian-500 dark:text-obsidian-400">{member.role}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* CTA */}
      {!isLoggedIn && (
        <section className="bg-gradient-to-br from-crimson-600 via-crimson-700 to-crimson-800 py-16 relative overflow-hidden">
          <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(circle at 2px 2px, white 1px, transparent 0)", backgroundSize: "32px 32px" }} />
          <div className="relative max-w-7xl mx-auto px-4 text-center">
            <Heart className="w-10 h-10 text-crimson-200 mx-auto mb-4 fill-crimson-300" />
            <h2 className="text-3xl font-bold text-white mb-3" style={{ fontFamily: "Syne, sans-serif" }}>Ready to Save a Life?</h2>
            <p className="text-crimson-100 mb-6">Join LifeLine and become part of something greater.</p>
            <Link href="/login" className="inline-flex items-center gap-2 px-7 py-3.5 bg-white text-crimson-700 font-bold rounded-xl hover:bg-crimson-50 transition-colors">
              <Droplets className="w-4 h-4 fill-crimson-600 text-crimson-600" /> Get Started Free
            </Link>
          </div>
        </section>
      )}
    </PageWrapper>
  );
}
