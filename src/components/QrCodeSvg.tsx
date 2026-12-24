import React from 'react';
import QRCode from 'qrcode';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  label: string;
  className?: string;
}

/**
 * Pure synchronous ISO QR code rendered as crisp inline SVG (zero canvas overhead,
 * infinite print/retina sharpness, works reliably in both light & dark themes).
 */
export const QrCodeSvg: React.FC<QrCodeSvgProps> = ({
  value,
  size = 112,
  label,
  className = '',
}) => {
  const { moduleCount, pathData } = React.useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const parts: string[] = [];
    for (let r = 0; r < count; r += 1) {
      for (let c = 0; c < count; c += 1) {
        if (qr.modules.get(r, c)) {
          parts.push(`M${c},${r}h1v1h-1z`);
        }
      }
    }
    return { moduleCount: count, pathData: parts.join('') };
  }, [value]);

  const quiet = 2;
  const viewBoxSize = moduleCount + quiet * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`${-quiet} ${-quiet} ${viewBoxSize} ${viewBoxSize}`}
      role="img"
      aria-label={label}
      className={`rounded-lg bg-white p-1 border border-slate-200 dark:border-slate-700 shrink-0 ${className}`}
    >
      <rect x={-quiet} y={-quiet} width={viewBoxSize} height={viewBoxSize} fill="#FFFFFF" />
      <path d={pathData} fill="#0B1222" />
    </svg>
  );
};
