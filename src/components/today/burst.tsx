import { motion, useReducedMotion } from 'framer-motion';
import { EASE_DIRI } from '@/lib/motion/springs';
import type { PromiseColor } from '@/lib/promise-look';

const START = 22;

/** Squares, like the ones on the cards, that fly out once from the middle of whatever holds them. */
export function Burst({ colors, pieces, reach }: { colors: PromiseColor[]; pieces: number; reach: number }) {
  if (useReducedMotion()) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 z-10">
      {Array.from({ length: pieces }, (_, i) => {
        const angle = ((i + 0.5) / pieces) * 2 * Math.PI;
        const distance = START + reach * (0.6 + ((i * 37) % 40) / 100);
        const at = (r: number) => ({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
        return (
          <motion.span
            key={i}
            data-hue={colors[i % colors.length]}
            className="absolute top-1/2 left-1/2 -mt-1 -ml-1 size-2 rounded-[2px] bg-hue-tint"
            initial={{ ...at(START), scale: 0.5, opacity: 1, rotate: 0 }}
            animate={{ ...at(distance), scale: 1, opacity: 0, rotate: 90 + ((i * 53) % 180) }}
            transition={{ duration: 0.9, ease: EASE_DIRI, opacity: { duration: 0.45, delay: 0.45 } }}
          />
        );
      })}
    </span>
  );
}
