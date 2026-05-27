"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Droplets, Mail, Lock, Eye, EyeOff, ArrowRight, Heart, User, Calendar, MapPin, AlertCircle, CheckCircle } from "lucide-react";
import PageWrapper from "@/components/PageWrapper";
import { useAuth } from "@/components/AuthContext";

const districts = ["Colombo","Gampaha","Kalutara","Kandy","Matale","NuwaraEliya","Galle","Hambantota","Matara","Jaffna","Mannar","Ampara","Batticaloa","Trincomalee","Badulla","Monaragala","Kurunegala","Anuradhapura","Polonnaruwa","Puttalam","Mullaitivu","Vavuniya","Ratnapura","Kegalle"];
const bloodTypes = ["A+","A-","B+","B-","O+","O-","AB+","AB-"];

function validateEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
function validatePassword(pwd: string) {
  return pwd.length >= 8 && /[A-Z]/.test(pwd) && /[0-9]/.test(pwd);
}

export default function LoginPage() {
  const { login, signup } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/hospital-panel";

  const [tab, setTab] = useState<"login" | "signup">("login");
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPwd, setLoginPwd] = useState("");

  // Signup state
  const [form, setForm] = useState({ fullName: "", email: "", dob: "", address: "", district: "", bloodType: "", password: "", confirm: "" });

  const fieldErr: Record<string, string> = {};
  if (tab === "signup") {
    if (form.email && !validateEmail(form.email)) fieldErr.email = "Enter a valid email address";
    if (form.password && !validatePassword(form.password)) fieldErr.password = "Min 8 chars, 1 uppercase, 1 number";
    if (form.confirm && form.confirm !== form.password) fieldErr.confirm = "Passwords do not match";
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setLoading(true);
    if (!validateEmail(loginEmail)) { setError("Enter a valid email address"); setLoading(false); return; }
    const res = await login(loginEmail, loginPwd);
    setLoading(false);
    if (res.ok) { router.push(redirect); }
    else { setError(res.error || "Login failed"); }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setLoading(true);
    if (!form.fullName || !form.email || !form.dob || !form.address || !form.district || !form.bloodType || !form.password) {
      setError("Please fill in all fields"); setLoading(false); return;
    }
    if (!validateEmail(form.email)) { setError("Enter a valid email address"); setLoading(false); return; }
    if (!validatePassword(form.password)) { setError("Password must be at least 8 characters with one uppercase letter and one number"); setLoading(false); return; }
    if (form.password !== form.confirm) { setError("Passwords do not match"); setLoading(false); return; }
    const res = await signup({ fullName: form.fullName, email: form.email, dob: form.dob, address: form.address, district: form.district, bloodType: form.bloodType, password: form.password });
    setLoading(false);
    if (res.ok) {
      setSuccess("Account created! A confirmation has been sent to " + form.email + ". Redirecting...");
      setTimeout(() => router.push("/hospital-panel"), 2000);
    } else { setError(res.error || "Signup failed"); }
  }

  function F(key: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm(f => ({ ...f, [key]: e.target.value }));
  }

  const inputCls = (err?: string) => `w-full px-4 py-3 rounded-xl border ${err ? "border-red-400 dark:border-red-600" : "border-obsidian-200 dark:border-obsidian-700"} bg-white dark:bg-obsidian-900 text-obsidian-900 dark:text-obsidian-100 placeholder-obsidian-400 dark:placeholder-obsidian-500 focus:outline-none focus:ring-2 focus:ring-crimson-500 focus:border-transparent transition-all duration-200 text-sm`;

  return (
    <PageWrapper>
      <div className="min-h-screen bg-obsidian-50 dark:bg-obsidian-950 flex">
        {/* Left panel */}
        <div className="hidden lg:flex lg:w-2/5 bg-gradient-to-br from-obsidian-950 via-crimson-950 to-obsidian-950 relative overflow-hidden items-center justify-center p-12">
          <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-crimson-600/15 rounded-full blur-[100px]" />
          <div className="relative text-center max-w-sm">
            <motion.div animate={{ y: [0, -12, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }} className="w-20 h-20 rounded-3xl bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center mx-auto mb-8 shadow-glow-red-lg">
              <Droplets className="w-10 h-10 text-white" />
            </motion.div>
            <h2 className="text-4xl font-bold text-white mb-4" style={{ fontFamily: "Syne,sans-serif" }}>
              Welcome to <span className="gradient-text">LifeLine</span>
            </h2>
            <p className="text-obsidian-300 leading-relaxed mb-8">Sri Lanka's premier blood bank management platform. Connecting donors with lives in need.</p>
            <div className="grid grid-cols-2 gap-3 text-left">
              {[["12,400+", "Active Donors"], ["84,000+", "Units Donated"], ["340+", "Hospitals"], ["60K+", "Lives Saved"]].map(([v, l]) => (
                <div key={l} className="bg-white/5 border border-white/10 rounded-xl p-4">
                  <p className="text-xl font-bold text-crimson-400" style={{ fontFamily: "Syne,sans-serif" }}>{v}</p>
                  <p className="text-xs text-obsidian-400 mt-0.5">{l}</p>
                </div>
              ))}
            </div>
            <div className="mt-8 p-4 bg-amber-900/30 border border-amber-700/40 rounded-xl text-left">
              <p className="text-xs text-amber-300 font-semibold mb-1">Admin Login</p>
              <p className="text-xs text-amber-400/80">Email: admin@lifeline.lk</p>
              <p className="text-xs text-amber-400/80">Password: Admin@2025</p>
            </div>
          </div>
        </div>

        {/* Right form */}
        <div className="w-full lg:w-3/5 flex items-start justify-center p-6 overflow-y-auto">
          <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="w-full max-w-lg py-8">
            <div className="lg:hidden flex items-center gap-2.5 mb-6">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center"><Droplets className="w-5 h-5 text-white" /></div>
              <span className="text-xl font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>Life<span className="text-crimson-600">Line</span></span>
            </div>

            {/* Tabs */}
            <div className="flex rounded-xl bg-obsidian-100 dark:bg-obsidian-800 p-1 mb-6">
              {(["login", "signup"] as const).map(t => (
                <button key={t} onClick={() => { setTab(t); setError(""); setSuccess(""); }}
                  className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all duration-200 ${tab === t ? "bg-white dark:bg-obsidian-700 text-obsidian-900 dark:text-white shadow-sm" : "text-obsidian-500 dark:text-obsidian-400"}`}>
                  {t === "login" ? "Sign In" : "Sign Up"}
                </button>
              ))}
            </div>

            <h1 className="text-2xl font-bold text-obsidian-900 dark:text-white mb-1" style={{ fontFamily: "Syne,sans-serif" }}>
              {tab === "login" ? "Welcome back 👋" : "Create your account"}
            </h1>
            <p className="text-sm text-obsidian-500 dark:text-obsidian-400 mb-5">
              {tab === "login" ? "Sign in with your email and password" : "Fill in all details to register"}
            </p>

            {error && (
              <div className="flex items-start gap-2.5 mb-4 p-3.5 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl">
                <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
              </div>
            )}
            {success && (
              <div className="flex items-start gap-2.5 mb-4 p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl">
                <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-emerald-700 dark:text-emerald-400">{success}</p>
              </div>
            )}

            {tab === "login" ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-obsidian-400" />
                    <input type="email" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} placeholder="you@example.com" className={inputCls() + " pl-10"} required />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-obsidian-400" />
                    <input type={showPwd ? "text" : "password"} value={loginPwd} onChange={e => setLoginPwd(e.target.value)} placeholder="••••••••" className={inputCls() + " pl-10 pr-10"} required />
                    <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-obsidian-400 hover:text-obsidian-600">
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <motion.button type="submit" disabled={loading} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                  className="w-full flex items-center justify-center gap-2.5 py-3.5 bg-crimson-600 hover:bg-crimson-700 disabled:opacity-60 text-white font-semibold rounded-xl transition-colors shadow-glow-red">
                  {loading ? "Signing in..." : "Sign In"} {!loading && <ArrowRight className="w-4 h-4" />}
                </motion.button>
              </form>
            ) : (
              <form onSubmit={handleSignup} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">Full Name *</label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-obsidian-400" />
                      <input type="text" value={form.fullName} onChange={F("fullName")} placeholder="Your full name" className={inputCls() + " pl-10"} required />
                    </div>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">Email Address *</label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-obsidian-400" />
                      <input type="email" value={form.email} onChange={F("email")} placeholder="you@example.com" className={inputCls(fieldErr.email) + " pl-10"} required />
                    </div>
                    {fieldErr.email && <p className="text-xs text-red-500 mt-1">{fieldErr.email}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">Date of Birth *</label>
                    <div className="relative">
                      <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-obsidian-400" />
                      <input type="date" value={form.dob} onChange={F("dob")} className={inputCls() + " pl-10"} required />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">Blood Type *</label>
                    <select value={form.bloodType} onChange={F("bloodType")} className={inputCls()} required>
                      <option value="">Select type</option>
                      {bloodTypes.map(t => <option key={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">Address *</label>
                    <div className="relative">
                      <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-obsidian-400" />
                      <input type="text" value={form.address} onChange={F("address")} placeholder="Street address" className={inputCls() + " pl-10"} required />
                    </div>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">District *</label>
                    <select value={form.district} onChange={F("district")} className={inputCls()} required>
                      <option value="">Select district</option>
                      {districts.map(d => <option key={d}>{d}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">Password *</label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-obsidian-400" />
                      <input type={showPwd ? "text" : "password"} value={form.password} onChange={F("password")} placeholder="••••••••" className={inputCls(fieldErr.password) + " pl-10 pr-10"} required />
                      <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-obsidian-400">
                        {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErr.password && <p className="text-xs text-red-500 mt-1">{fieldErr.password}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">Confirm Password *</label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-obsidian-400" />
                      <input type={showConfirm ? "text" : "password"} value={form.confirm} onChange={F("confirm")} placeholder="••••••••" className={inputCls(fieldErr.confirm) + " pl-10 pr-10"} required />
                      <button type="button" onClick={() => setShowConfirm(!showConfirm)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-obsidian-400">
                        {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErr.confirm && <p className="text-xs text-red-500 mt-1">{fieldErr.confirm}</p>}
                  </div>
                </div>
                <motion.button type="submit" disabled={loading} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                  className="w-full flex items-center justify-center gap-2.5 py-3.5 bg-crimson-600 hover:bg-crimson-700 disabled:opacity-60 text-white font-semibold rounded-xl transition-colors shadow-glow-red mt-2">
                  {loading ? "Creating account..." : "Create Account"} {!loading && <ArrowRight className="w-4 h-4" />}
                </motion.button>
                <p className="text-xs text-obsidian-400 text-center">A confirmation email will be sent upon registration.</p>
              </form>
            )}
          </motion.div>
        </div>
      </div>
    </PageWrapper>
  );
}
