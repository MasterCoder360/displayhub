export default function Logo({ tone = 'ink', subtitle = '' }) {
  const onDark = tone === 'cream';
  const frontFill = onDark ? '#f6f0e4' : '#174a3b';
  const barStroke = onDark ? '#174a3b' : '#f6f0e4';

  return (
    <div className={`brand ${onDark ? 'brand-on-dark' : ''}`}>
      <svg className="brand-mark" viewBox="0 0 44 44" aria-hidden="true" focusable="false">
        <rect x="10" y="10" width="24" height="24" rx="6" transform="rotate(45 22 22)" fill="#c9a25c" />
        <rect x="10" y="10" width="24" height="24" rx="6" fill={frontFill} />
        <g stroke={barStroke} strokeWidth="2.6" strokeLinecap="round" fill="none">
          <line x1="17" y1="20.6" x2="17" y2="23.4" />
          <line x1="22" y1="17.6" x2="22" y2="26.4" />
          <line x1="27" y1="19.4" x2="27" y2="24.6" />
        </g>
      </svg>
      <span className="brand-text">
        <span className="brand-name">DisplayHub</span>
        {subtitle ? <span className="brand-sub">{subtitle}</span> : null}
      </span>
    </div>
  );
}
