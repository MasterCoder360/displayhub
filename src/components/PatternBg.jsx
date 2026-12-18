export default function PatternBg({ variant = 'light' }) {
  const dark = variant === 'dark';
  const id = dark ? 'dh-star-pattern-dark' : 'dh-star-pattern-light';
  const stroke = dark ? '#d8b472' : '#18493a';

  return (
    <svg className={`pattern-bg pattern-${variant}`} aria-hidden="true" focusable="false">
      <defs>
        <pattern id={id} width="96" height="96" patternUnits="userSpaceOnUse">
          <g fill="none" stroke={stroke} strokeWidth="1">
            <path d="M48 8 L58 32 L82 24 L68 48 L92 58 L68 68 L76 92 L52 78 L42 92 L32 68 L8 76 L22 52 L8 42 L32 32 L24 8 L42 22 Z" />
            <circle cx="48" cy="48" r="7" />
            <path d="M0 0 L24 8 M96 0 L76 8 M0 96 L24 88 M96 96 L76 88" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
