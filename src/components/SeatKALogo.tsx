interface SeatKAMarkProps {
  className?: string;
  tone?: 'dark' | 'light';
}

export function SeatKAMark({ className = 'h-5 w-auto', tone = 'dark' }: SeatKAMarkProps) {
  const bottomLeftFill = tone === 'dark' ? '#FFFFFF' : '#0F172A';

  return (
    <svg
      viewBox="0 0 300 194"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <polygon points="0,0 98,0 0,97" fill="#006CFC" />
      <polygon points="0,97 99,194 0,194" fill={bottomLeftFill} />
      <polygon points="199,0 300,194 99,194" fill="#FF914D" />
    </svg>
  );
}

interface SeatKALogoProps {
  variant?: 'badge' | 'wordmark';
  tone?: 'dark' | 'light';
  className?: string;
}

export function SeatKALogo({
  variant = 'wordmark',
  tone = 'dark',
  className = '',
}: SeatKALogoProps) {
  if (variant === 'badge') {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-lg bg-[#091428] p-1.5 shadow-sm ring-1 ring-slate-900/10 ${className}`}
      >
        <SeatKAMark className="h-4 w-auto" tone="dark" />
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1 select-none ${className}`}>
      <span
        className={`text-2xl font-extrabold tracking-tight leading-none ${
          tone === 'dark' ? 'text-white' : 'text-slate-900'
        }`}
      >
        Seat
      </span>
      <SeatKAMark className="h-4.5 w-auto translate-y-[0.5px]" tone={tone} />
    </span>
  );
}
