// Figure artwork, in millimetres at size 100%. x = left/right, y = height above
// the box lid. A third element of 1 makes a point a sharp corner.
//   body  – fixed front piece that slots into the lid
//   mover – the piece that swings; drawn around its own pivot
//   lever – distance from pivot to push rod
const sym = half => [...half, ...half.filter(p => p[0] !== 0).reverse().map(([x, y, c]) => [-x, y, c])];
const dot = (x, y, r) => ({ circle: [x, y, r], fill: true });
const ring = (x, y, r) => ({ circle: [x, y, r] });
const line = (...pts) => ({ pts });
const mir = list => list.flatMap(e => e.circle
  ? [e, { ...e, circle: [-e.circle[0], e.circle[1], e.circle[2]] }]
  : [e, { ...e, pts: e.pts.map(([x, y, c]) => [-x, y, c]) }]);

export const MOTIONS = {
  flap: { name: 'Flap', blurb: 'One cam lifts a fork that swings both wings.' },
  nod: { name: 'Nod', blurb: 'One cam lifts a rod under the chin.' },
  waddle: { name: 'Waddle', blurb: 'Two opposite cams rock the body and lift the feet.' },
};

export const FIGURES = {
  owl: {
    name: 'Owl', motion: 'flap', pivot: [22, 62], lever: 15,
    body: {
      color: '#8a5a3c',
      pts: sym([[15, 0, 1], [18, 9], [28, 24], [32, 45], [31, 68], [29, 84], [31, 104, 1], [15, 95], [0, 93]]),
      eng: [...mir([ring(12, 76, 9), dot(12, 76, 4), line([4, 50], [9, 45], [14, 50]), line([4, 38], [9, 33], [14, 38]), line([13, 44], [18, 39], [23, 44]), line([5, 0, 1], [7, 10])]),
        line([-5, 50], [0, 45], [5, 50]), line([-5, 38], [0, 33], [5, 38]), line([-5, 26], [0, 21], [5, 26])],
    },
    deco: [{ name: 'Beak', on: 'body', color: '#f0a51e', pts: [[-5, 71, 1], [0, 58, 1], [5, 71, 1], [0, 73]] }],
    mover: {
      name: 'Wing', color: '#c98a4b',
      pts: [[-7, 0], [-3, 8], [12, 12], [34, 17], [58, 16], [76, 6, 1], [64, 1], [62, -7, 1], [50, -9], [47, -16, 1], [34, -15], [29, -20, 1], [12, -15], [-3, -8]],
      eng: [line([28, 6], [44, 7], [60, 4]), line([28, -1], [40, -1], [50, -4]), line([26, -8], [33, -9], [38, -11])],
    },
  },
  butterfly: {
    name: 'Butterfly', motion: 'flap', pivot: [7, 70], lever: 14,
    body: {
      color: '#2f7d4f',
      pts: [[17, 0, 1], [14, 5], [5, 7], [5, 20], [16, 24], [25, 36, 1], [12, 34], [5, 30], [5, 48], [11, 58], [12, 72], [9, 84], [10, 92], [19, 106, 1], [15, 108, 1], [5, 97], [0, 95],
        [-5, 97], [-15, 108, 1], [-19, 106, 1], [-10, 92], [-9, 84], [-12, 72], [-11, 58], [-5, 48], [-5, 42], [-14, 44], [-25, 54, 1], [-20, 38], [-5, 32], [-5, 7], [-14, 5], [-17, 0, 1]],
      eng: [...mir([dot(4, 89, 1.6)]), line([-9, 80], [0, 78], [9, 80]), line([-9, 60], [0, 58], [9, 60]), line([-7, 52], [0, 50], [7, 52])],
    },
    deco: [],
    mover: {
      name: 'Wing', color: '#f2703d',
      pts: [[-5, 0], [0, 6], [12, 10], [28, 30], [52, 40], [66, 32], [60, 14], [44, 1], [52, -10], [50, -28], [36, -36], [22, -26], [12, -9], [0, -6]],
      eng: [ring(48, 25, 7), dot(48, 25, 3), ring(37, -20, 6), dot(37, -20, 2.5), line([25, 5], [32, 14], [36, 24]), line([25, -4], [29, -10], [30, -17])],
    },
  },
  hen: {
    name: 'Hen', motion: 'nod', pivot: [20, 54], lever: 15,
    body: {
      color: '#f3efe4',
      pts: [[14, 0, 1], [15, 13], [32, 24], [43, 44], [41, 62], [29, 71], [10, 63], [-12, 62], [-30, 76], [-44, 98, 1], [-48, 86], [-59, 84, 1], [-55, 72], [-63, 65, 1], [-53, 46], [-35, 24], [-15, 13], [-14, 0, 1]],
      eng: [line([-32, 50], [-16, 34], [4, 38], [10, 52]), line([-24, 50], [-13, 42], [0, 46]), line([-40, 78], [-38, 68]), line([-48, 70], [-42, 62])],
    },
    deco: [
      { name: 'Comb', on: 'mover', color: '#d8402f', pts: [[-1, 53, 1], [0, 64, 1], [8, 61], [12, 70, 1], [17, 61], [23, 68, 1], [25, 54, 1], [13, 57]], eng: [] },
      { name: 'Beak', on: 'mover', color: '#f0a51e', pts: [[26, 34, 1], [42, 41, 1], [28, 48, 1]], eng: [] },
    ],
    mover: {
      name: 'Head', color: '#f3efe4',
      pts: [[-8, -4], [0, -10], [17, -9], [23, 0], [19, 14], [18, 27], [21, 33], [19, 24, 1], [26, 27], [26, 36], [40, 41, 1], [28, 47], [24, 54], [22, 65, 1], [17, 59], [12, 67, 1], [8, 59], [1, 62, 1], [1, 52], [-3, 34], [-9, 14]],
      eng: [dot(18, 46, 2.4), line([2, 26], [8, 22], [14, 26])],
    },
  },
  longneck: {
    name: 'Longneck', motion: 'nod', pivot: [15, 52], lever: 15,
    body: {
      color: '#3f9c8c',
      pts: [[8, 0, 1], [23, 0, 1], [24, 20], [35, 38], [38, 54], [28, 67], [2, 73], [-24, 68], [-46, 48], [-64, 36], [-88, 36, 1], [-64, 26], [-44, 26], [-36, 16], [-35, 0, 1], [-19, 0, 1], [-17, 18], [-4, 25], [6, 18]],
      eng: [ring(-18, 56, 5), ring(-4, 62, 3.5), ring(-30, 46, 3.5), ring(-6, 48, 4), line([11, 0, 1], [11, 4]), line([16, 0, 1], [16, 4]), line([-31, 0, 1], [-31, 4]), line([-26, 0, 1], [-26, 4])],
    },
    deco: [],
    mover: {
      name: 'Neck and head', color: '#3f9c8c',
      pts: [[-9, -2], [-3, -9], [14, -10], [23, 0], [22, 12], [27, 30], [36, 44], [48, 44], [61, 47], [62, 56], [50, 65], [36, 65], [25, 54], [12, 34], [-1, 18]],
      eng: [dot(45, 57, 2.2), line([61, 50], [54, 49], [49, 51]), ring(19, 30, 3), ring(12, 20, 3.5)],
    },
  },
  penguin: {
    name: 'Penguin', motion: 'waddle', pivot: [0, 34], lever: 18, foot: '#f0941e',
    deco: [
      { name: 'Belly', on: 'mover', color: '#f7f5ee', pts: sym([[0, -15], [14, -11], [22, 5], [21, 26], [12, 42], [0, 38]]), eng: [] },
      { name: 'Beak', on: 'mover', color: '#f0941e', pts: [[-7, 54, 1], [0, 45, 1], [7, 54, 1], [0, 57]], eng: [] },
    ],
    mover: {
      name: 'Body', color: '#2b3444',
      pts: sym([[0, -18], [17, -15], [28, -2], [32, 14], [43, 6], [50, 8], [40, 28], [28, 42], [23, 60], [14, 73], [0, 77]]),
      eng: mir([dot(10, 61, 2.6), ring(10, 61, 4.4)]),
    },
  },
  robot: {
    name: 'Robot', motion: 'waddle', pivot: [0, 34], lever: 18, foot: '#4b5563',
    deco: [
      { name: 'Chest panel', on: 'mover', color: '#ffd23f', pts: sym([[19, -7, 1], [19, 25, 1]]), eng: [ring(-8, 16, 4.5), line([-8, 16, 1], [-5, 19, 1]), ring(8, 16, 4.5), line([8, 16, 1], [5, 19, 1])] },
      { name: 'Face plate', on: 'mover', color: '#ffd23f', pts: sym([[16, 40, 1], [16, 60, 1]]), eng: [...mir([ring(7, 53, 3.6), dot(7, 53, 1.8)]), line([-8, 45, 1], [8, 45, 1])] },
    ],
    mover: {
      name: 'Body', color: '#d8402f',
      pts: sym([[25, -14, 1], [27, -11, 1], [27, 10, 1], [36, 10, 1], [36, -4, 1], [45, -4, 1], [45, 20, 1], [27, 20, 1], [27, 31, 1], [21, 35, 1], [21, 63, 1], [18, 66, 1], [3, 66, 1], [3, 74, 1], [6, 79, 1], [3, 84, 1]]),
      eng: [],
    },
  },
};

// Six finished designs. Each is a full set of settings, not just a drawing.
const base = { size: 100, up: 30, down: 20, rise: 50, hold: 0, fall: 50, beats: 1, ratio: 2, t: 3, dowel: 6, kerf: 0.15, sheet: '400x300', painted: true };
export const EXAMPLES = [
  { name: 'Night owl', note: 'Slow, even wingbeats', s: { ...base, fig: 'owl', up: 32, down: 22 } },
  { name: 'Pecking hen', note: 'Looks up, pauses, then pecks', s: { ...base, fig: 'hen', up: 5, down: 38, rise: 42, hold: 18, fall: 34 } },
  { name: 'Waddling penguin', note: 'Rocks and lifts its feet', s: { ...base, fig: 'penguin', up: 11, down: 11, rise: 38, hold: 12, fall: 38 } },
  { name: 'Butterfly', note: 'Quick flutters, two per cycle', s: { ...base, fig: 'butterfly', up: 22, down: 6, beats: 2, ratio: 3 } },
  { name: 'Longneck', note: 'Grazes low, looks up slowly', s: { ...base, fig: 'longneck', up: 10, down: 30, rise: 40, hold: 20, fall: 30 } },
  { name: 'Stomping robot', note: 'Stiff steps with a pause', s: { ...base, fig: 'robot', up: 10, down: 10, rise: 25, hold: 25, fall: 25, size: 110 } },
];
export const DEFAULTS = EXAMPLES[2].s;
