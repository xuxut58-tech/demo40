import { useState } from 'react';
import { Package } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function ResilientImage({ src, alt, className = '' }: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  const rawSrc = src || '';
  const isNestedWebPage =
    typeof window !== 'undefined' && /\/web(\/|$)/.test(window.location.pathname);
  const resolvedSrc = rawSrc.startsWith('/src/assets/')
    ? isNestedWebPage
      ? `..${rawSrc}`
      : `${import.meta.env.BASE_URL}${rawSrc.slice(1)}`
    : rawSrc;

  if (!resolvedSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EEF2EF] to-[#E2E7E3] text-[#56605A] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-8 h-8 mb-2 opacity-60" strokeWidth={1.5} />
        <span className="text-xs px-3 text-center line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
