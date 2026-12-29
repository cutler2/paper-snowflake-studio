// Hands the picture of the flake to the device's own share menu or, where there is none for pictures, to the browser to save.
import { download } from './download.js';

const NAME = 'snowflake.png';
const asFiles = (blob) => ({ files: [new File([blob], NAME, { type: 'image/png' })] });

/** Whether this browser says that it can share a picture. */
export function canShare() {
  try {
    return Boolean(navigator.share && navigator.canShare?.(asFiles(new Blob(['']))));
  } catch {
    return false;
  }
}

/**
 * Share the picture, or download it if it cannot be shared or the browser refuses. Closing the share menu is an answer too.
 * Rejects if the download was refused. Safari shares only soon after a press, so nothing may be waited for before this.
 */
export async function givePicture(blob) {
  if (canShare()) {
    try {
      await navigator.share(asFiles(blob));
      return;
    } catch (error) {
      if (error?.name === 'AbortError') return;
    }
  }
  await download(blob, NAME);
}
