"use client";
import Link from "next/link";
import { FaLinkedin, FaGithub, FaTwitter, FaHeart, FaInstagram, FaFacebook } from "react-icons/fa";
import { MdEmail, MdPhone } from "react-icons/md";
import { IoLocationSharp, IoWater } from "react-icons/io5";
import { motion } from "framer-motion";

const footerLinks = {
  Platform: [
    { label: "Hospital Panel", href: "/hospital-panel" },
    { label: "Blood Stock", href: "/blood-stock" },
    { label: "Blood Banks", href: "/blood-banks" },
    { label: "Camp Schedule", href: "/camp-schedule" },
  ],
  Company: [
    { label: "About Us", href: "/about" },
    { label: "Contact Us", href: "/contact" },
    { label: "Feedback", href: "/feedback" },
    { label: "Sign In", href: "/login" },
  ],
  Legal: [
    { label: "Privacy Policy", href: "#privacy" },
    { label: "Terms of Service", href: "#terms" },
    { label: "Cookie Policy", href: "#cookies" },
  ],
};

export default function Footer() {
  return (
    <footer className="bg-obsidian-950 text-obsidian-300 relative overflow-hidden">
      
      {/* Top gradient */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-crimson-600 to-transparent" />

      {/* Background glow */}
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-crimson-950/20 rounded-full blur-3xl -translate-x-1/2 translate-y-1/2 pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-12">
          
          {/* Brand Section */}
          <div className="lg:col-span-2 space-y-5">
            <Link href="/" className="flex items-center gap-2.5 group w-fit">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center">
                <IoWater className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-white" style={{ fontFamily: "Syne, sans-serif" }}>
                Life<span className="text-crimson-500">Line</span>
              </span>
            </Link>

            <p className="text-sm text-obsidian-400 leading-relaxed max-w-sm">
              A premium blood bank platform connecting donors and saving lives across Sri Lanka.
            </p>

            {/* Contact Info */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <MdEmail className="w-4 h-4 text-crimson-500" />
                <span>support@lifeline.lk</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <MdPhone className="w-4 h-4 text-crimson-500" />
                <span>+94 11 234 5678</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <IoLocationSharp className="w-4 h-4 text-crimson-500" />
                <span>Colombo, Sri Lanka</span>
              </div>
            </div>

            {/* Social Icons */}
            <div className="flex items-center gap-3 pt-2">
              {[
                { Icon: FaGithub, link: "https://github.com/akrikkan" },
                { Icon: FaLinkedin, link: "https://www.linkedin.com/in/rikkan-ak" },
                { Icon: FaInstagram, link: "https://instagram.com/rifkan_ak" },
                { Icon: FaFacebook, link: "https://facebook.com/RifkanAK" },
              ].map(({ Icon, link }, i) => (
                <motion.a
                  key={i}
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ y: -3, scale: 1.1 }}
                  className="w-8 h-8 rounded-lg bg-obsidian-800 flex items-center justify-center text-obsidian-400 hover:text-crimson-400 hover:bg-obsidian-700 transition"
                >
                  <Icon className="w-4 h-4" />
                </motion.a>
              ))}
            </div>
          </div>

          {/* Links Sections */}
          {Object.entries(footerLinks).map(([category, links]) => (
            <div key={category} className="space-y-4">
              <h4 className="text-sm font-semibold text-white uppercase tracking-wider">
                {category}
              </h4>
              <ul className="space-y-2.5">
                {links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-obsidian-400 hover:text-crimson-400 transition"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

        </div>

        {/* Bottom */}
        <div className="mt-12 pt-6 border-t border-obsidian-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-obsidian-500">
            © 2025 LifeLine. All rights reserved.
          </p>
          <p className="text-xs flex items-center gap-1">
            Made with <FaHeart className="w-3 h-3 text-crimson-500" /> by Rifkan AK
          </p>
        </div>
      </div>
    </footer>
  );
}