"use client";
import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "./AuthContext";
import { motion } from "framer-motion";
import { Droplets } from "lucide-react";

const PUBLIC_ROUTES = ["/", "/login"];

export default function RouteGuard({ children }: { children: React.ReactNode }) {
  const { isLoggedIn } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isPublic = PUBLIC_ROUTES.includes(pathname);

  useEffect(() => {
    if (!isLoggedIn && !isPublic) {
      router.push("/login?redirect=" + encodeURIComponent(pathname));
    }
  }, [isLoggedIn, pathname, isPublic, router]);

  if (!isLoggedIn && !isPublic) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-obsidian-950">
        <motion.div
          animate={{ y: [0, -12, 0] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          className="w-16 h-16 rounded-2xl bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center shadow-glow-red"
        >
          <Droplets className="w-8 h-8 text-white" />
        </motion.div>
      </div>
    );
  }

  return <>{children}</>;
}
