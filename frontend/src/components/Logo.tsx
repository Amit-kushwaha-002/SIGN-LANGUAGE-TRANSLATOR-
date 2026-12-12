import { Link } from 'react-router-dom';

interface LogoProps {
  to?: string;
  compact?: boolean;
}

export function Logo({ to = '/', compact = false }: LogoProps) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2.5 text-text-primary hover:opacity-90 transition-opacity"
      aria-label="SignBridge AI Home"
    >
      <svg
        width="30"
        height="30"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="8" className="fill-accent" />
        <path
          d="M11 23.5V14.5C11 13.6716 11.6716 13 12.5 13C13.3284 13 14 13.6716 14 14.5V19"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M14 18V11.5C14 10.6716 14.6716 10 15.5 10C16.3284 10 17 10.6716 17 11.5V18"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M17 18V12.5C17 11.6716 17.6716 11 18.5 11C19.3284 11 20 11.6716 20 12.5V19"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M20 19V15.5C20 14.6716 20.6716 14 21.5 14C22.3284 14 23 14.6716 23 15.5V22.5C23 25.5376 20.5376 28 17.5 28H15.5C12.7386 28 11 26.2614 11 23.5Z"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M25.5 11.5C27 13 27.5 15 27.5 17"
          stroke="#DBEAFE"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      {!compact && (
        <span className="font-semibold tracking-tight text-base text-text-primary">
          SignBridge <span className="text-accent">AI</span>
        </span>
      )}
    </Link>
  );
}
