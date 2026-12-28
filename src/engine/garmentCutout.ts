/**
 * V2.0 Zero-Burn On-Device 2D Garment Cutout & Studio Plate Cleaner ($0 API Cost)
 *
 * Uses perimeter-seeded flood-fill background segmentation + soft edge feathering
 * right inside the user's browser Canvas so messy mirror/wall backgrounds become
 * clean transparent cutouts or neutral Museum Stone (#F2F1ED) studio plates in <90ms.
 */

export type CutoutPlateMode = 'stone' | 'transparent' | 'darkroom';

export interface CutoutOptions {
  tolerance?: number;
  featherBand?: number;
  plate?: CutoutPlateMode;
}

export interface CutoutPixelResult {
  rgba: Uint8ClampedArray;
  removedRatio: number;
  estimatedBgHex: string;
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * Pure pixel-buffer perimeter-seeded flood-fill background remover & studio plate compositor.
 * Exported directly so unit tests can verify cutout math deterministically in Node/Vitest.
 */
export function applyPerimeterBackgroundMatte(
  sourceRgba: Uint8ClampedArray,
  rawWidth: number,
  rawHeight: number,
  options: CutoutOptions = {},
): CutoutPixelResult {
  const tolerance =
    typeof options.tolerance === 'number' && Number.isFinite(options.tolerance)
      ? Math.max(0, options.tolerance)
      : 44;
  const featherBand =
    typeof options.featherBand === 'number' && Number.isFinite(options.featherBand)
      ? Math.max(0, options.featherBand)
      : 20;
  const plate = options.plate ?? 'stone';
  const width = Math.floor(Number.isFinite(rawWidth) ? rawWidth : 0);
  const height = Math.floor(Number.isFinite(rawHeight) ? rawHeight : 0);
  const totalPixels = width * height;
  const out = new Uint8ClampedArray(sourceRgba);

  if (width < 4 || height < 4 || sourceRgba.length < totalPixels * 4) {
    return { rgba: out, removedRatio: 0, estimatedBgHex: '#F2F1ED' };
  }

  // 1. Sample outer perimeter pixels (top, left, right, corners) to estimate studio wall/backdrop RGB
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let samples = 0;

  const samplePixel = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    if (sourceRgba[idx + 3] < 20) return;
    sumR += sourceRgba[idx];
    sumG += sourceRgba[idx + 1];
    sumB += sourceRgba[idx + 2];
    samples += 1;
  };

  const stepX = Math.max(1, Math.floor(width / 32));
  const stepY = Math.max(1, Math.floor(height / 32));
  for (let x = 0; x < width; x += stepX) {
    samplePixel(x, 0);
    samplePixel(x, Math.min(height - 1, 2));
  }
  for (let y = 0; y < Math.floor(height * 0.85); y += stepY) {
    samplePixel(0, y);
    samplePixel(width - 1, y);
  }

  const bgR = samples > 0 ? sumR / samples : 240;
  const bgG = samples > 0 ? sumG / samples : 239;
  const bgB = samples > 0 ? sumB / samples : 235;
  const estimatedBgHex = rgbToHex(bgR, bgG, bgB);

  // 2. Register-inlined 4-connected BFS flood fill (zero inner closures so V8 keeps head/tail/bgRGB in CPU registers!)
  const outerThreshold = tolerance + featherBand;
  const outerThresholdSq = outerThreshold * outerThreshold;
  const coreMax = tolerance * 0.58;
  const coreMaxSq = coreMax * coreMax;
  const stepMaxSq = 28 * 28; // 784 exact integer threshold

  const visited = new Uint8Array(totalPixels);
  const bgMask = new Uint8Array(totalPixels); // 1 = connected background region
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  for (let x = 0; x < width; x++) {
    const topPos = x;
    if (!visited[topPos]) {
      visited[topPos] = 1;
      const b0 = topPos << 2;
      const dr0 = sourceRgba[b0] - bgR;
      const dg0 = sourceRgba[b0 + 1] - bgG;
      const db0 = sourceRgba[b0 + 2] - bgB;
      if (dr0 * dr0 + dg0 * dg0 + db0 * db0 <= outerThresholdSq) {
        bgMask[topPos] = 1;
        queue[tail++] = topPos;
      }
    }
    const botPos = (height - 1) * width + x;
    if (!visited[botPos]) {
      visited[botPos] = 1;
      const b1 = botPos << 2;
      const dr1 = sourceRgba[b1] - bgR;
      const dg1 = sourceRgba[b1 + 1] - bgG;
      const db1 = sourceRgba[b1 + 2] - bgB;
      if (dr1 * dr1 + dg1 * dg1 + db1 * db1 <= outerThresholdSq) {
        bgMask[botPos] = 1;
        queue[tail++] = botPos;
      }
    }
  }
  for (let y = 1; y < height - 1; y++) {
    const leftPos = y * width;
    if (!visited[leftPos]) {
      visited[leftPos] = 1;
      const b0 = leftPos << 2;
      const dr0 = sourceRgba[b0] - bgR;
      const dg0 = sourceRgba[b0 + 1] - bgG;
      const db0 = sourceRgba[b0 + 2] - bgB;
      if (dr0 * dr0 + dg0 * dg0 + db0 * db0 <= outerThresholdSq) {
        bgMask[leftPos] = 1;
        queue[tail++] = leftPos;
      }
    }
    const rightPos = y * width + (width - 1);
    if (!visited[rightPos]) {
      visited[rightPos] = 1;
      const b1 = rightPos << 2;
      const dr1 = sourceRgba[b1] - bgR;
      const dg1 = sourceRgba[b1 + 1] - bgG;
      const db1 = sourceRgba[b1 + 2] - bgB;
      if (dr1 * dr1 + dg1 * dg1 + db1 * db1 <= outerThresholdSq) {
        bgMask[rightPos] = 1;
        queue[tail++] = rightPos;
      }
    }
  }

  // Keep center silhouette safe core (inner 26% x 36% torso anchor) from accidental eat-through
  const safeMinX = Math.floor(width * 0.37);
  const safeMaxX = Math.ceil(width * 0.63);
  const safeMinY = Math.floor(height * 0.24);
  const safeMaxY = Math.ceil(height * 0.68);

  while (head < tail) {
    const pos = queue[head++];
    const x = pos % width;
    const y = (pos - x) / width;
    const pBase = pos << 2;
    const pr = sourceRgba[pBase];
    const pg = sourceRgba[pBase + 1];
    const pb = sourceRgba[pBase + 2];

    if (x > 0) {
      const nPos = pos - 1;
      if (!visited[nPos]) {
        visited[nPos] = 1;
        const nb = nPos << 2;
        const nr = sourceRgba[nb], ng = sourceRgba[nb + 1], nbl = sourceRgba[nb + 2];
        const sdr = nr - pr, sdg = ng - pg, sdb = nbl - pb;
        if (sdr * sdr + sdg * sdg + sdb * sdb <= stepMaxSq) {
          const nx = x - 1;
          const inCore = nx >= safeMinX && nx <= safeMaxX && y >= safeMinY && y <= safeMaxY;
          const dr = nr - bgR, dg = ng - bgG, db = nbl - bgB;
          if (dr * dr + dg * dg + db * db <= (inCore ? coreMaxSq : outerThresholdSq)) {
            bgMask[nPos] = 1;
            queue[tail++] = nPos;
          }
        }
      }
    }
    if (x + 1 < width) {
      const nPos = pos + 1;
      if (!visited[nPos]) {
        visited[nPos] = 1;
        const nb = nPos << 2;
        const nr = sourceRgba[nb], ng = sourceRgba[nb + 1], nbl = sourceRgba[nb + 2];
        const sdr = nr - pr, sdg = ng - pg, sdb = nbl - pb;
        if (sdr * sdr + sdg * sdg + sdb * sdb <= stepMaxSq) {
          const nx = x + 1;
          const inCore = nx >= safeMinX && nx <= safeMaxX && y >= safeMinY && y <= safeMaxY;
          const dr = nr - bgR, dg = ng - bgG, db = nbl - bgB;
          if (dr * dr + dg * dg + db * db <= (inCore ? coreMaxSq : outerThresholdSq)) {
            bgMask[nPos] = 1;
            queue[tail++] = nPos;
          }
        }
      }
    }
    if (y > 0) {
      const nPos = pos - width;
      if (!visited[nPos]) {
        visited[nPos] = 1;
        const nb = nPos << 2;
        const nr = sourceRgba[nb], ng = sourceRgba[nb + 1], nbl = sourceRgba[nb + 2];
        const sdr = nr - pr, sdg = ng - pg, sdb = nbl - pb;
        if (sdr * sdr + sdg * sdg + sdb * sdb <= stepMaxSq) {
          const ny = y - 1;
          const inCore = x >= safeMinX && x <= safeMaxX && ny >= safeMinY && ny <= safeMaxY;
          const dr = nr - bgR, dg = ng - bgG, db = nbl - bgB;
          if (dr * dr + dg * dg + db * db <= (inCore ? coreMaxSq : outerThresholdSq)) {
            bgMask[nPos] = 1;
            queue[tail++] = nPos;
          }
        }
      }
    }
    if (y + 1 < height) {
      const nPos = pos + width;
      if (!visited[nPos]) {
        visited[nPos] = 1;
        const nb = nPos << 2;
        const nr = sourceRgba[nb], ng = sourceRgba[nb + 1], nbl = sourceRgba[nb + 2];
        const sdr = nr - pr, sdg = ng - pg, sdb = nbl - pb;
        if (sdr * sdr + sdg * sdg + sdb * sdb <= stepMaxSq) {
          const ny = y + 1;
          const inCore = x >= safeMinX && x <= safeMaxX && ny >= safeMinY && ny <= safeMaxY;
          const dr = nr - bgR, dg = ng - bgG, db = nbl - bgB;
          if (dr * dr + dg * dg + db * db <= (inCore ? coreMaxSq : outerThresholdSq)) {
            bgMask[nPos] = 1;
            queue[tail++] = nPos;
          }
        }
      }
    }
  }

  // 3. Composite background pixels to transparent or neutral Museum Stone / Darkroom plate with soft edge feathering
  const isTransparent = plate !== 'stone' && plate !== 'darkroom';
  const plateR = plate === 'stone' ? 242 : 26;
  const plateG = plate === 'stone' ? 241 : 26;
  const plateB = plate === 'stone' ? 237 : 30;

  const toleranceSq = tolerance * tolerance;
  const featherDenom = Math.max(1, featherBand);
  let removedCount = 0;
  for (let pos = 0; pos < totalPixels; pos++) {
    if (!bgMask[pos]) continue;
    const idx = pos << 2;
    const dr = sourceRgba[idx] - bgR;
    const dg = sourceRgba[idx + 1] - bgG;
    const db = sourceRgba[idx + 2] - bgB;
    const distSq = dr * dr + dg * dg + db * db;
    if (distSq <= toleranceSq) {
      removedCount += 1;
      if (isTransparent) {
        out[idx + 3] = 0;
      } else {
        out[idx] = plateR;
        out[idx + 1] = plateG;
        out[idx + 2] = plateB;
        out[idx + 3] = 255;
      }
    } else {
      const fgWeight = Math.min(1, Math.max(0, (Math.sqrt(distSq) - tolerance) / featherDenom));
      if (fgWeight < 0.5) removedCount += 1;
      if (isTransparent) {
        out[idx + 3] = Math.round(sourceRgba[idx + 3] * fgWeight);
      } else {
        const bgWeight = 1 - fgWeight;
        out[idx] = Math.round(sourceRgba[idx] * fgWeight + plateR * bgWeight);
        out[idx + 1] = Math.round(sourceRgba[idx + 1] * fgWeight + plateG * bgWeight);
        out[idx + 2] = Math.round(sourceRgba[idx + 2] * fgWeight + plateB * bgWeight);
        out[idx + 3] = 255;
      }
    }
  }

  return {
    rgba: out,
    removedRatio: Number((removedCount / totalPixels).toFixed(3)),
    estimatedBgHex,
  };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode photo for studio cutout.'));
    img.src = src;
  });
}

export async function removeGarmentBackgroundClientSide(
  imageSrc: string,
  options: CutoutOptions = {},
): Promise<{ dataUrl: string; removedRatio: number; estimatedBgHex: string }> {
  const img = await loadImageElement(imageSrc);
  const maxEdge = 900;
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(16, Math.round((img.naturalWidth || 720) * scale));
  const height = Math.max(16, Math.round((img.naturalHeight || 960) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  ctx.drawImage(img, 0, 0, width, height);
  const imgData = ctx.getImageData(0, 0, width, height);
  const processed = applyPerimeterBackgroundMatte(imgData.data, width, height, options);

  const outData = new ImageData(new Uint8ClampedArray(processed.rgba), width, height);
  ctx.putImageData(outData, 0, 0);

  // WebP supports full alpha transparency too, saving ~65% bytes vs uncompressed PNG!
  let dataUrl = canvas.toDataURL('image/webp', 0.84);
  if (!dataUrl.startsWith('data:image/webp')) {
    const fallbackMime = options.plate === 'transparent' ? 'image/png' : 'image/jpeg';
    dataUrl = canvas.toDataURL(fallbackMime, 0.84);
  }
  if (dataUrl.length * 0.75 > 240 * 1024) {
    dataUrl = canvas.toDataURL('image/webp', 0.72);
  }

  return {
    dataUrl,
    removedRatio: processed.removedRatio,
    estimatedBgHex: processed.estimatedBgHex,
  };
}
