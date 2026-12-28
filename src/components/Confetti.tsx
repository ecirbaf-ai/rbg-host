import { useEffect, useState } from 'react';

interface Piece {
  left: number;
  delay: number;
  duration: number;
  color: string;
  size: number;
}

const COLORS = ['#D6B15D', '#087A57', '#F0DFA8', '#FFFFFF', '#B99745', '#0FA36F'];

export default function Confetti({ run }: { run: boolean }) {
  const [pieces, setPieces] = useState<Piece[]>([]);

  useEffect(() => {
    if (!run) {
      setPieces([]);
      return;
    }
    const generated: Piece[] = Array.from({ length: 80 }, () => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.8,
      duration: 2.2 + Math.random() * 2,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      size: 6 + Math.random() * 8,
    }));
    setPieces(generated);
    const timer = setTimeout(() => setPieces([]), 5500);
    return () => clearTimeout(timer);
  }, [run]);

  if (!pieces.length) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[95] overflow-hidden" aria-hidden>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute top-0 block rounded-[2px]"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 0.6,
            backgroundColor: p.color,
            animation: `confetti-fall ${p.duration}s linear ${p.delay}s forwards`,
            opacity: 0,
          }}
        />
      ))}
    </div>
  );
}
