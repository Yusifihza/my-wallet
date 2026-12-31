'use client';

interface WalletLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  wordmarkClassName?: string;
  className?: string;
}

export function WalletLogo({
  size = 'md',
  showWordmark = true,
  wordmarkClassName = '',
  className = '',
}: WalletLogoProps) {
  const boxSizes = {
    sm: 'w-8 h-8 rounded-lg',
    md: 'w-9 h-9 rounded-xl',
    lg: 'w-12 h-12 rounded-2xl',
  };
  const svgSizes = {
    sm: 18,
    md: 20,
    lg: 28,
  };
  const textSizes = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-xl',
  };

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`${boxSizes[size]} flex items-center justify-center shrink-0 border-[1.5px] border-[#0b413e]`}
        style={{
          background: 'linear-gradient(140deg, #1b8c86 0%, #106460 100%)',
          boxShadow: '0 2px 0 #0b413e',
        }}
        aria-hidden="true"
      >
        <svg
          width={svgSizes[size]}
          height={svgSizes[size]}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M4.5 7.5C4.5 6.12 5.62 5 7 5H16.5C17.6 5 18.5 5.9 18.5 7V8.5H4.5V7.5Z"
            fill="#FFD23F"
          />
          <rect x="3" y="8" width="18" height="11.5" rx="3" fill="#FFF8E7" />
          <path
            d="M15.5 12H21V15.5H15.5C14.53 15.5 13.75 14.72 13.75 13.75C13.75 12.78 14.53 12 15.5 12Z"
            fill="#0F2B2A"
            fillOpacity="0.14"
          />
          <circle cx="15.8" cy="13.75" r="1.25" fill="#147A75" />
        </svg>
      </div>
      {showWordmark && (
        <span
          className={`${textSizes[size]} font-extrabold tracking-tight text-[var(--mw-text)] whitespace-nowrap ${wordmarkClassName}`}
        >
          My Wallet
        </span>
      )}
    </div>
  );
}
