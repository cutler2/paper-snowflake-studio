/** Offer a file to the browser to save. The browser does not say what became of it,
 * so this returns nothing. The caller waits for a promise too, and takes a rejected one as a failure. */
export function download(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
