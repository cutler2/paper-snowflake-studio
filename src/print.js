// The device's own print window.
const WAIT = 1500; // ms. Browsers say at once that they are printing, but a phone may take a moment

/** Open the print window. Resolves to whether it seems to have opened: a blocked one gives no sign at all. */
export const openPrint = () => new Promise((done) => {
  addEventListener('beforeprint', () => done(true), { once: true });
  setTimeout(() => done(false), WAIT);
  print();
});
