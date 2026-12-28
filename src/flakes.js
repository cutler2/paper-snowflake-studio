// Our own flakes for the title, in the order they come: the cuts of each, as in the design format (`design.js`). The first
// half of the cuts are in the outer part of the folded paper, where the first snip is made, and the rest nearer the center.
export const FLAKES = [
  // An ice crystal.
  [
    { type: 'free', points: [[97.3, 4.6], [94, 4.6], [70, 28], [58, 9.6], [55.1, 21.1], [45, 26]] },
    { type: 'free', points: [[90.9, 7.6], [88, 2.6], [82.2, 2.6], [87.2, 11.3]] },
    { type: 'free', points: [[83.9, 14.6], [76.9, 2.6], [71.1, 2.6], [80.2, 18.3]] },
    { type: 'free', points: [[76.8, 21.7], [65.8, 2.6], [60, 2.6], [73.1, 25.4]] },
    { type: 'free', points: [[55, 0], [50.4, 8], [42, 0]] },
    { type: 'free', points: [[40.3, 23.2], [48.9, 17.8], [41.4, 7.3], [26, 15]] },
    { type: 'free', points: [[37, 0], [27.9, 8], [23, 0]] },
    { type: 'free', points: [[21.7, 12.5], [21.3, 5.3], [10.4, 6]] },
  ],
  // Lace, with an open center.
  [
    { type: 'free', points: [[96, 0], [85.3, 11.2], [76.6, 26.4], [67.5, 39]], via: [[93.3, 5.7], [86.4, 21.5], [75.7, 35.3]] },
    { type: 'free', points: [[88, 0], [58, 0]], via: [[65.1, 10.9]] },
    { type: 'free', points: [[63.2, 36.5], [39.8, 23]], via: [[53, 14.7]] },
    { type: 'free', points: [[53.5, 0], [36, 0]], via: [[45, 9.6]] },
    { type: 'free', points: [[35.9, 20.7], [25.1, 14.5]], via: [[34.2, 12.8]] },
    { type: 'free', points: [[22.5, 0], [19.5, 11.2]], via: [[25.8, 6.9]], falls: 'center' },
  ],
  // A star of stars.
  [
    { type: 'free', points: [[97.5, 4.3], [52, 30]] },
    { type: 'free', points: [[89, 0], [77.5, 8.8], [65, 0]] },
    { type: 'free', points: [[47.6, 27.5], [62.1, 15.5], [56.7, 12.1], [38.1, 22]] },
    { type: 'free', points: [[60, 0], [49.1, 9.5], [34, 0]] },
    { type: 'free', points: [[33.8, 19.5], [40.4, 11.6], [29.1, 7.3], [20.8, 12]] },
    { type: 'free', points: [[28, 0], [19.4, 4.8], [13, 0]] },
  ],
  // Hearts.
  [
    { type: 'free', points: [[98.5, 2.6], [79.2, 16.8], [62.4, 36]], via: [[85.2, 12], [76.7, 34.2]] },
    { type: 'shape', shape: 'heart', edge: 'point', at: 63, height: 20 },
    { type: 'shape', shape: 'heart', edge: 'valley', at: 36, height: 31 },
    { type: 'free', points: [[58, 0], [37, 0]], via: [[51.4, 7.7]] },
    { type: 'free', points: [[27.7, 16], [13, 7.5]], via: [[23.4, 7.4]] },
    { type: 'free', points: [[33, 0], [25.8, 3.4], [18, 0]] },
  ],
  // Trees under stars.
  [
    { type: 'free', points: [[92.5, 13], [83.8, 19.3], [84.2, 27.4]] },
    { type: 'shape', shape: 'star', edge: 'point', at: 70, height: 22 },
    { type: 'shape', shape: 'tree', edge: 'valley', at: 42, height: 40 },
    { type: 'free', points: [[65, 0], [55.5, 7.8], [46, 0]] },
    { type: 'free', points: [[32.9, 19], [33, 8.2], [18.2, 10.5]] },
    { type: 'free', points: [[40, 0], [27.6, 4.9], [18, 0]] },
  ],
];
