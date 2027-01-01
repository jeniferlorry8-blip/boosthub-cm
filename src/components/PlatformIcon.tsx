import type { CSSProperties } from 'react';

type PlatformIconProps = {
  platform?: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
};

/**
 * Small, self-contained SVG icons keep the storefront fast and avoid relying on
 * third-party logo images. The adjacent service name remains the accessible label.
 */
export default function PlatformIcon({ platform = 'Other', size = 40, className, style }: PlatformIconProps) {
  const value = platform.trim();
  const key = value.toLowerCase();
  let label = value || 'Other';
  let background = '#6D5CFF';
  let icon: React.ReactNode;

  if (key.includes('facebook')) {
    label = 'Facebook';
    background = '#1877F2';
    icon = (
      <path
        d="M28 12h-4.2c-4 0-6.1 2.4-6.1 6.4V22h-4v5h4v10h5V27h4.4l.7-5h-5.1v-2.5c0-1.5.7-2.5 2.5-2.5H29v-5Z"
        fill="#fff"
      />
    );
  } else if (key.includes('instagram')) {
    label = 'Instagram';
    background = '#E1306C';
    icon = (
      <>
        <rect x="12" y="12" width="24" height="24" rx="7" fill="none" stroke="#fff" strokeWidth="3" />
        <circle cx="24" cy="24" r="6" fill="none" stroke="#fff" strokeWidth="3" />
        <circle cx="32" cy="16" r="2" fill="#fff" />
      </>
    );
  } else if (key.includes('tiktok')) {
    label = 'TikTok';
    background = '#111827';
    icon = (
      <>
        <path d="M28 10v21a6 6 0 1 1-5-5.9V16c2.8 1.4 4.5 3.5 5 6V10h-5Z" fill="#25F4EE" />
        <path d="M31 13v18a6 6 0 0 1-5 5.9V17c2.8 1.4 4.5 3.5 5 6V13h-5Z" fill="#FE2C55" opacity=".8" />
      </>
    );
  } else if (key.includes('youtube') || key.includes('you tube')) {
    label = 'YouTube';
    background = '#FF0000';
    icon = <path d="M20 14 35 24 20 34Z" fill="#fff" />;
  } else if (key.includes('telegram')) {
    label = 'Telegram';
    background = '#2AABEE';
    icon = (
      <>
        <path d="m9 24 30-13-8 29-8-11-14-5Z" fill="#fff" />
        <path d="m23 29 16-18-21 15" fill="#D7F2FF" />
      </>
    );
  } else if (key === 'x' || key.includes('twitter')) {
    label = value === 'X' ? 'X' : 'X / Twitter';
    background = '#111827';
    icon = <path d="M13 12h7l7 9 8-9h4L28 24l13 12h-7l-8-9-8 9h-4l12-12L13 12Z" fill="#fff" />;
  } else if (key.includes('google') || key.includes('review')) {
    label = 'Google Reviews';
    background = '#FFFFFF';
    icon = (
      <>
        <circle cx="24" cy="24" r="15" fill="#F1F5FF" />
        <path d="m24 11 3.8 7.7 8.5 1.2-6.2 6 1.5 8.5-7.6-4-7.6 4 1.5-8.5-6.2-6 8.5-1.2L24 11Z" fill="#FBBC05" />
      </>
    );
  } else {
    icon = <path d="M27 8 14 27h9l-2 13 13-20h-9l2-12Z" fill="#fff" />;
  }

  return (
    <svg
      className={className}
      style={style}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label={`${label} icon`}
      focusable="false"
    >
      <rect x="1" y="1" width="46" height="46" rx="13" fill={background} />
      <rect x="1.5" y="1.5" width="45" height="45" rx="12.5" fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="1" />
      {icon}
    </svg>
  );
}
