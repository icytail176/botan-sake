import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

const { products } = JSON.parse(await readFile('data/catalog.json', 'utf8'));

// Protected rectangles in the original pixel grid: Cava neck and front label,
// then the entire Hyakunen no Kodoku photo except the 8 px edge.
const regions = {
  'v01-004': [
    { left: 328, top: 55, width: 42, height: 232 },
    { left: 272, top: 434, width: 154, height: 196 },
  ],
  'v01-006': [{ left: 8, top: 8, width: 1362, height: 1362 }],
};

for (const [id, protectedAreas] of Object.entries(regions)) {
  test(`${id} keeps the original label pixels and has clean white margins`, async () => {
    const asset = products.find(product => product.id === id).images[0];
    const photo = `src/assets/product-photos/${asset.hash}.webp`;
    const { width, height, hasAlpha } = await sharp(photo).metadata();
    assert.deepEqual([width, height, hasAlpha], [asset.width, asset.height, false]);
    const pixels = (file, rect) => sharp(file).extract(rect).removeAlpha().raw().toBuffer();
    for (const rect of protectedAreas) {
      const original = await pixels(asset.source, rect);
      assert(original.equals(await pixels(photo, rect)), 'Original detail changed');
    }
    const margin = Math.floor(width / 4);
    for (const rect of [
      { left: 0, top: 0, width, height: 3 },
      { left: 0, top: height - 3, width, height: 3 },
      { left: 0, top: 0, width: margin, height },
      { left: width - margin, top: 0, width: margin, height },
    ]) {
      assert((await pixels(photo, rect)).every(v => v === 255), 'Nonwhite border');
    }
  });
}
