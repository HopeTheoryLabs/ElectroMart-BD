import React from 'react';
import { SPRITE_SHEET_IMAGE, type ProductItem } from '../data/catalog';
import { ResilientImage } from './BrandMark';

interface ProductVisualProps {
  product: ProductItem;
  driveImageUrl?: string;
  className?: string;
  compact?: boolean;
}

/**
 * Optical specimen plate renderer for hardware photography:
 * 1. User-assigned Google Drive photo
 * 2. High-res 3x3 studio cutout from attached ElectroMartBD hardware sheet
 * 3. Rover studio photograph for robotics kits
 * 4. Resilient studio fallback frame
 */
export function ProductVisual({
  product,
  driveImageUrl,
  className = '',
  compact = false,
}: ProductVisualProps) {
  if (driveImageUrl) {
    return (
      <div
        className={`w-full h-full bg-[#FAFAF8] dark:bg-[#15181D] flex items-center justify-center overflow-hidden ${className}`}
      >
        <img
          src={driveImageUrl}
          alt={product.n}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain p-3 transition-transform duration-200 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  if (typeof product.spriteIndex === 'number' && product.spriteIndex >= 0 && product.spriteIndex <= 8) {
    const col = product.spriteIndex % 3;
    const row = Math.floor(product.spriteIndex / 3);
    const xPos = `${col * 50}%`;
    const yPos = `${row * 50}%`;
    return (
      <div
        className={`w-full h-full bg-white dark:bg-[#14171C] flex items-center justify-center overflow-hidden ${
          compact ? 'p-1' : 'p-4'
        } ${className}`}
      >
        <div
          className={`w-full h-full flex items-center justify-center bg-white dark:bg-[#F5F5F2] ${
            compact ? 'p-0.5' : 'p-3 dark:border dark:border-[#2A2F38]'
          }`}
        >
          <div
            role="img"
            aria-label={product.n}
            className="w-full h-full max-w-[210px] max-h-[210px] aspect-square bg-no-repeat transition-transform duration-200 ease-out group-hover:scale-[1.04]"
            style={{
              backgroundImage: `url(${SPRITE_SHEET_IMAGE})`,
              backgroundSize: '300% 300%',
              backgroundPosition: `${xPos} ${yPos}`,
            }}
          />
        </div>
      </div>
    );
  }

  const isRoverKit = product.i === 48 || product.i === 49;
  return (
    <div
      className={`w-full h-full overflow-hidden ${
        isRoverKit ? 'bg-[#0C0E12]' : 'bg-[#EAEAE6] dark:bg-[#15181D]'
      } ${className}`}
    >
      <ResilientImage
        src={product.image}
        alt={product.n}
        fallbackTitle={product.title}
        className="w-full h-full object-cover object-center transition-transform duration-200 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}
