/**
 * ProductImage.tsx
 * Unified image renderer for Sanskriti Boutique.
 * - Resolves local /uploads/ paths served by Express
 * - Falls back to a clean branded placeholder on error (NO random internet images)
 */

import React, { useState } from 'react';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  productId?: number;
  fallbackSeed?: number;
}

/** Resolve any image URL to something the browser can load.
 *  Works on both localhost:3000 and any deployed origin. */
export function resolveImageUrl(src: string): string {
  if (!src) return '';
  // Already absolute (http/https/protocol-relative)
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('//')) return src;
  // Local upload served by Express — use a relative path so it works on any host
  if (src.startsWith('/uploads/')) return src;
  return src;
}

/** Inline SVG placeholder — no external requests, always renders */
const PLACEHOLDER_SVG = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='400' viewBox='0 0 300 400'><rect width='300' height='400' fill='%23f5f0eb'/><text x='150' y='185' font-family='Georgia,serif' font-size='14' fill='%23c9a84c' text-anchor='middle'>Sanskriti</text><text x='150' y='205' font-family='Georgia,serif' font-size='10' fill='%23a08040' text-anchor='middle'>Boutique</text><rect x='110' y='220' width='80' height='1' fill='%23c9a84c'/><text x='150' y='240' font-family='Georgia,serif' font-size='9' fill='%23b09050' text-anchor='middle'>Image Loading...</text></svg>`;

export const ProductImage: React.FC<ProductImageProps> = ({
  src, alt, className = '', productId: _productId, fallbackSeed: _fallbackSeed,
}) => {
  const [imgSrc, setImgSrc] = useState(resolveImageUrl(src) || PLACEHOLDER_SVG);
  const [errored, setErrored] = useState(false);

  const handleError = () => {
    if (!errored) {
      setErrored(true);
      setImgSrc(PLACEHOLDER_SVG);
    }
  };

  return (
    <img
      src={imgSrc}
      alt={alt}
      className={className}
      referrerPolicy="no-referrer"
      onError={handleError}
    />
  );
};
