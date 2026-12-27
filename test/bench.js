// The test page's script. It drives the parts that no screen shows until Stage 2 of change 002.
import { fromData } from '../src/design.js';
import { pathData, unfold } from '../src/geometry.js';
import { savePicture } from '../src/picture.js';
import { sheetSvg } from '../src/sheet.js';
import { openPaper } from '../src/unfold.js';

const $ = (id) => document.getElementById(id);
let outline;

window.bench = {
  load(data) {
    const result = fromData(data);
    if (!result.ok) throw new Error(result.message);
    ({ outline } = result.design);
    $('paper').innerHTML = sheetSvg(outline);
    $('flake-path').setAttribute('d', pathData(unfold(outline), 90));
  },
  open() {
    $('opening').innerHTML = '';
    openPaper(outline, $('opening'), () => { $('opening').innerHTML = ''; });
  },
  save: () => savePicture(outline),
};
