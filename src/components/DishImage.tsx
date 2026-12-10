import { useState } from 'react';
import { Utensils } from 'lucide-react';

interface DishImageProps {
  src?: string;
  alt: string;
  className?: string;
  aspectClass?: string;
  floating?: boolean;
  floatingDelay?: string;
}

export function DishImage({
  src,
  alt,
  className = '',
  aspectClass = 'aspect-[4/3]',
  floating = false,
  floatingDelay,
}: DishImageProps) {
  const [hasError, setHasError] = useState(false);

  const floatingClasses = floating
    ? 'animate-dish-float rounded-xl ring-1 ring-blue-200/90 shadow-[0_18px_32px_-8px_rgba(3,10,28,0.45),0_6px_14px_-6px_rgba(37,99,235,0.28)]'
    : '';
  const floatingStyle = floating && floatingDelay ? { animationDelay: floatingDelay } : undefined;

  if (!src || hasError) {
    return (
      <div
        style={floatingStyle}
        className={`${aspectClass} ${floatingClasses} ${className} flex flex-col items-center justify-center bg-slate-100 text-slate-400 border border-slate-200/80`}
        role="img"
        aria-label={alt}
      >
        <Utensils className="w-6 h-6 mb-2 text-[#1d4ed8]/50" strokeWidth={1.5} />
        <span className="text-xs text-slate-500 px-4 text-center line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <div
      style={floatingStyle}
      className={`${aspectClass} overflow-hidden bg-slate-100 ${floatingClasses} ${className}`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}
