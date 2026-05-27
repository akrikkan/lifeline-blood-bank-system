"use client";
import { useState, ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";

interface PremiumCardProps {
  children: ReactNode;
  modalContent?: ReactNode;
  className?: string;
  glowColor?: string;
  onClick?: () => void;
  disableModal?: boolean;
}

export default function PremiumCard({
  children,
  modalContent,
  className = "",
  onClick,
  disableModal = false,
}: PremiumCardProps) {
  const [modalOpen, setModalOpen] = useState(false);

  const handleClick = () => {
    if (onClick) onClick();
    if (modalContent && !disableModal) setModalOpen(true);
  };

  return (
    <>
      <motion.div
        whileHover={{ scale: 1.03, y: -6 }}
        whileTap={{ scale: 0.98 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        onClick={handleClick}
        className={`
          relative bg-white dark:bg-obsidian-900 
          border border-obsidian-100 dark:border-obsidian-800
          rounded-2xl cursor-pointer group
          transition-shadow duration-300
          hover:shadow-[0_0_0_1px_rgba(229,29,42,0.25),0_12px_48px_rgba(0,0,0,0.12)]
          dark:hover:shadow-[0_0_0_1px_rgba(229,29,42,0.3),0_12px_48px_rgba(0,0,0,0.4),0_0_30px_rgba(229,29,42,0.08)]
          ${className}
        `}
      >
        {/* Shimmer on hover */}
        <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none">
          <div className="absolute inset-0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 bg-gradient-to-r from-transparent via-white/5 to-transparent" />
        </div>

        {/* Red top line on hover */}
        <div className="absolute inset-x-0 top-0 h-px rounded-t-2xl overflow-hidden">
          <div className="h-full bg-gradient-to-r from-transparent via-crimson-500 to-transparent translate-x-[-100%] group-hover:translate-x-0 transition-transform duration-500" />
        </div>

        {children}
      </motion.div>

      {/* Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setModalOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="relative bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-700 rounded-2xl shadow-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto z-10"
            >
              <button
                onClick={() => setModalOpen(false)}
                className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-obsidian-100 dark:bg-obsidian-800 flex items-center justify-center text-obsidian-500 hover:text-obsidian-900 dark:hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
              {modalContent}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}