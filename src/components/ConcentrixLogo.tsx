interface ConcentrixLogoProps {
  variant?: 'dark' | 'light';
  showWordmark?: boolean;
  className?: string;
  wordmarkClassName?: string;
}

export function ConcentrixLogo({
  variant = 'dark',
  showWordmark = true,
  className = '',
  wordmarkClassName = '',
}: ConcentrixLogoProps) {
  const textColor = variant === 'light' ? 'text-white' : 'text-slate-900';
  const ringClass = variant === 'light' ? 'ring-1 ring-white/20' : 'ring-1 ring-slate-900/10';
  const resolvedWordmarkColor = wordmarkClassName ? '' : textColor;

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <span
        className={`inline-flex w-10 h-10 rounded-full overflow-hidden shrink-0 ${ringClass}`}
      >
        <img
          src="/assets/aistudio/image_66361281.png"
          alt={showWordmark ? '' : 'Concentrix'}
          aria-hidden={showWordmark ? true : undefined}
          className="w-full h-full object-cover object-center scale-[1.06]"
        />
      </span>
      {showWordmark && (
        <span
          className={`text-[18px] font-semibold tracking-tight ${resolvedWordmarkColor} ${wordmarkClassName}`}
        >
          Concentrix
        </span>
      )}
    </span>
  );
}
