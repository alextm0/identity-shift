'use client';

import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { SPRING_SHEET } from '@/lib/motion/springs';

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

/** Subtle spring reveal on scroll using the repo's critically damped sheet spring. */
export function Reveal({ children, className, delay = 0 }: RevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ ...SPRING_SHEET, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

