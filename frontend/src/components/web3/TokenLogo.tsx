import { useState } from 'react';
import { useTokenLogo } from '../../lib/solana/tokenLogos';
import { cn } from '../ui/cn';

// Deterministic hue per symbol so the fallback avatar for a token is stable across renders/pages.
function hueFor(symbol: string): number {
  let h = 0;
  for (let i = 0; i < symbol.length; i++) h = (h * 31 + symbol.charCodeAt(i)) % 360;
  return h;
}

function LetterAvatar({ symbol, size }: { symbol: string; size: number }) {
  const hue = hueFor(symbol || '?');
  return (
    <span
      aria-hidden="true"
      className="flex flex-shrink-0 items-center justify-center rounded-full font-mono font-bold"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(9, Math.round(size * 0.4)),
        background: `hsl(${hue} 45% 22%)`,
        color: `hsl(${hue} 70% 78%)`,
      }}
    >
      {(symbol || '?').replace(/^\$/, '').slice(0, 1).toUpperCase()}
    </span>
  );
}

export function TokenLogo({ mint, symbol, logoUri, size = 24, className }: { mint?: string; symbol: string; logoUri?: string; size?: number; className?: string }) {
  const url = useTokenLogo(mint, logoUri);
  const [failed, setFailed] = useState(false);

  if (url === undefined) {
    return <span aria-hidden="true" className={cn('skeleton flex-shrink-0 rounded-full', className)} style={{ width: size, height: size }} />;
  }
  if (!url || failed) {
    return (
      <span className={cn('inline-flex rounded-full', className)}>
        <LetterAvatar symbol={symbol} size={size} />
      </span>
    );
  }
  return (
    <img
      src={url}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn('flex-shrink-0 rounded-full bg-card2 object-cover', className)}
      style={{ width: size, height: size }}
    />
  );
}

interface TokenRef {
  mintAddress?: string;
  symbol: string;
  logoUri?: string;
}

/** Two overlapping token logos for a pair (X in front, Y behind). */
export function PairLogo({ tokenX, tokenY, size = 28, className }: { tokenX: TokenRef; tokenY: TokenRef; size?: number; className?: string }) {
  return (
    <span className={cn('relative inline-flex flex-shrink-0 items-center', className)} style={{ width: size * 1.6, height: size }}>
      <span className="absolute top-0" style={{ left: size * 0.6 }}>
        <TokenLogo mint={tokenY.mintAddress} symbol={tokenY.symbol} logoUri={tokenY.logoUri} size={size} className="rounded-full ring-2 ring-card" />
      </span>
      <span className="relative">
        <TokenLogo mint={tokenX.mintAddress} symbol={tokenX.symbol} logoUri={tokenX.logoUri} size={size} className="rounded-full ring-2 ring-card" />
      </span>
    </span>
  );
}
