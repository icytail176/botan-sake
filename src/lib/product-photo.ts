import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';
import { withBase, type Asset } from './catalog';

// A replacement photo has a new hash and cannot inherit an old cutout.
const photos = import.meta.glob<ImageMetadata>(
  '../assets/product-photos/*.webp',
  {
    eager: true,
    import: 'default',
  },
);

function whiteBackground(asset: Asset) {
  return photos[`../assets/product-photos/${asset.hash}.webp`];
}

export function photoURL(asset: Asset) {
  return whiteBackground(asset)?.src ?? withBase(asset.path);
}

export async function thumbnailURL(asset: Asset) {
  const src = whiteBackground(asset);
  if (!src) return withBase(asset.path);
  const { src: url } = await getImage({
    src,
    width: Math.min(asset.width, src.width),
    format: 'webp',
    quality: 88,
  });
  return url;
}
