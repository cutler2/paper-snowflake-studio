// The finished flake as a PNG, drawn and saved entirely on this device.
import { RADIUS } from './config.js';
import { download } from './download.js';
import { pathData, unfold } from './geometry.js';

const SIZE = 2000;
const BACKGROUND = '#bcd7ea';

/** Offers the picture as a download. Resolves to whether there was a picture to offer, and rejects if it was refused. */
export async function savePicture(outline) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.translate(SIZE / 2, SIZE / 2);
  ctx.scale((SIZE * 0.45) / RADIUS, (SIZE * 0.45) / RADIUS);
  ctx.fillStyle = '#fff';
  ctx.fill(new Path2D(pathData(unfold(outline), 90)), 'evenodd');
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) return false;
  await download(blob, 'snowflake.png');
  return true;
}
