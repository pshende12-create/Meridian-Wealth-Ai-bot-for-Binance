import React from 'react';
import { TrendingUp } from 'lucide-react';
import { BRAND_VISUAL_ASSETS } from '../utils/brandAssets';

interface Props {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<Props['size']>, string> = {
  sm: 'w-7 h-7 rounded-lg',
  md: 'w-9 h-9 rounded-xl',
  lg: 'w-11 h-11 rounded-xl',
};

export const BrandLogoMark: React.FC<Props> = ({ size = 'md', className = '' }) => {
  const [failed, setFailed] = React.useState(false);

  if (failed) {
    return (
      <div
        aria-hidden="true"
        className={`${SIZE_CLASSES[size]} bg-gradient-to-br from-[#F5D06F] via-[#D4AF37] to-[#9A6E1B] text-slate-950 flex items-center justify-center shrink-0 shadow-sm ${className}`}
      >
        <TrendingUp className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
      </div>
    );
  }

  return (
    <img
      src={BRAND_VISUAL_ASSETS.logoEmblem}
      alt="Smart Investment- AI Research Logo"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${SIZE_CLASSES[size]} object-cover border border-amber-400/50 shadow-sm shrink-0 bg-[#070B16] ${className}`}
    />
  );
};
