// The finished flake as a PNG, drawn and saved entirely on this device.
import { RADIUS } from './config.js';
import { pathData, unfold } from './geometry.js';

const SIZE = 2000;
const BACKGROUND = '#bcd7ea';

export function savePicture(outline) {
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
  canvas.toBlob((blob) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'snowflake.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }, 'image/png');
}
