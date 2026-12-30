// Figure artwork, in millimetres at size 100%. x = left/right, y = height above
// the box lid. A third element of 1 makes a point a sharp corner.
//   body  – fixed front piece that slots into the lid
//   mover – the piece that swings; drawn around its own pivot
//   lever – distance from pivot to push rod
//   limbs – for figures with several moving pieces, each with its own cam.
//           side -1 puts the push rod to the left of the pivot
//   props – extra fixed pieces beside the body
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
  bob: { name: 'Bob', blurb: 'One cam lifts the whole piece straight up.' },
  combo: { name: 'Combo', blurb: 'Several limbs, each with a cam of its own.' },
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
      { name: 'Comb', on: 0, color: '#d8402f', pts: [[-1, 53, 1], [0, 64, 1], [8, 61], [12, 70, 1], [17, 61], [23, 68, 1], [25, 54, 1], [13, 57]], eng: [] },
      { name: 'Beak', on: 0, color: '#f0a51e', pts: [[26, 34, 1], [42, 41, 1], [28, 48, 1]], eng: [] },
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
      { name: 'Belly', on: 0, color: '#f7f5ee', pts: sym([[0, -15], [14, -11], [22, 5], [21, 26], [12, 42], [0, 38]]), eng: [] },
      { name: 'Beak', on: 0, color: '#f0941e', pts: [[-7, 54, 1], [0, 45, 1], [7, 54, 1], [0, 57]], eng: [] },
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
      { name: 'Chest panel', on: 0, color: '#ffd23f', pts: sym([[19, -7, 1], [19, 25, 1]]), eng: [ring(-8, 16, 4.5), line([-8, 16, 1], [-5, 19, 1]), ring(8, 16, 4.5), line([8, 16, 1], [5, 19, 1])] },
      { name: 'Face plate', on: 0, color: '#ffd23f', pts: sym([[16, 40, 1], [16, 60, 1]]), eng: [...mir([ring(7, 53, 3.6), dot(7, 53, 1.8)]), line([-8, 45, 1], [8, 45, 1])] },
    ],
    mover: {
      name: 'Body', color: '#d8402f',
      pts: sym([[25, -14, 1], [27, -11, 1], [27, 10, 1], [36, 10, 1], [36, -4, 1], [45, -4, 1], [45, 20, 1], [27, 20, 1], [27, 31, 1], [21, 35, 1], [21, 63, 1], [18, 66, 1], [3, 66, 1], [3, 74, 1], [6, 79, 1], [3, 84, 1]]),
      eng: [],
    },
  },
  hump: {
    name: 'Serpent coil', motion: 'bob', at: [0, 2],
    mover: { name: 'Coil', color: '#2fa36b', pts: [[-22, 0, 1], [-20, 22], [-10, 38], [-5, 41], [0, 51, 1], [5, 41], [10, 38], [20, 22], [22, 0, 1]],
      eng: [line([-12, 4], [-9, 20], [0, 28], [9, 20], [12, 4]), ring(-13, 25, 2.2), ring(13, 25, 2.2), ring(0, 35, 2.2)] },
    deco: [],
  },
  serpent: {
    name: 'Serpent head', motion: 'bob', at: [0, 2],
    mover: { name: 'Head', color: '#2fa36b', pts: [[-13, 0, 1], [11, 0, 1], [9, 24], [7, 44], [12, 52], [28, 52], [36, 58], [34, 68], [20, 74], [12, 84, 1], [6, 76], [-4, 82, 1], [-5, 72], [-14, 68, 1], [-10, 58], [-19, 50, 1], [-13, 40], [-21, 30, 1], [-14, 20]],
      eng: [ring(14, 66, 4), dot(15, 66, 2), line([35, 58], [26, 57], [20, 60]), dot(31, 65, 1), line([-6, 8], [2, 11], [9, 8]), line([-7, 20], [1, 23], [8, 20]), line([-7, 32], [0, 35], [7, 32])] },
    deco: [],
  },
  tail: {
    name: 'Serpent tail', motion: 'bob', at: [0, 2],
    mover: { name: 'Tail', color: '#2fa36b', pts: [[-9, 0, 1], [9, 0, 1], [6, 22], [2, 38], [7, 48], [20, 58, 1], [4, 58], [-2, 70, 1], [-7, 57], [-19, 52, 1], [-8, 46], [-7, 24]], eng: [line([-6, 10], [0, 13], [6, 10]), line([-5, 22], [0, 25], [4, 22])] },
    deco: [],
  },
  fox: {
    name: 'Fox', motion: 'bob', at: [0, 2],
    mover: { name: 'Fox', color: '#e0702a', pts: [[-15, 0, 1], [15, 0, 1], [13, 18], [20, 30], [18, 42], [20, 60, 1], [8, 51], [-8, 51], [-20, 60, 1], [-18, 42], [-20, 30], [-13, 18]],
      eng: mir([dot(8, 39, 2.2), line([15, 52, 1], [12, 47, 1], [16, 45, 1])]) },
    deco: [{ name: 'Muzzle', on: 0, color: '#fbf3e6', pts: [[-15, 31, 1], [-6, 32], [0, 37, 1], [6, 32], [15, 31, 1], [6, 22], [0, 18, 1], [-6, 22]], eng: [dot(0, 23, 2.6)] }],
  },
  chick: {
    name: 'Chick', motion: 'bob', at: [0, 2],
    mover: { name: 'Chick', color: '#ffd23f', pts: [[-7, 0, 1], [7, 0, 1], [12, 10], [11, 20], [9, 31], [2, 41, 1], [0, 37], [-3, 40, 1], [-9, 31], [-11, 20], [-12, 10]], eng: [...mir([dot(4, 29, 1.4), line([10, 18], [6, 13], [9, 8])])] },
    deco: [{ name: 'Beak', on: 0, color: '#ee8a1d', pts: [[-4, 26, 1], [0, 19, 1], [4, 26, 1]], eng: [] }],
  },
  boat: {
    name: 'Sailing boat', motion: 'waddle', pivot: [0, 32], lever: 18,
    mover: { name: 'Hull and mast', color: '#a8552f', pts: [[-30, -14, 1], [28, -14, 1], [44, 10, 1], [2.5, 10, 1], [2.5, 84, 1], [-2.5, 84, 1], [-2.5, 10, 1], [-42, 10, 1]], eng: [line([-39, 4, 1], [40, 4, 1]), line([-35, -5, 1], [34, -5, 1])] },
    deco: [
      { name: 'Main sail', on: 0, color: '#f7f1e1', pts: [[-1, 15, 1], [34, 15, 1], [22, 44], [-1, 80, 1]], eng: [line([4, 24, 1], [26, 24, 1]), line([4, 42, 1], [18, 42, 1])] },
      { name: 'Jib', on: 0, color: '#d8402f', pts: [[-5, 15, 1], [-5, 68, 1], [-18, 38], [-33, 15, 1]], eng: [] },
    ],
  },
  dragon: {
    name: 'Dragon', motion: 'combo',
    body: {
      color: '#5b9b3c',
      pts: [[16, 0, 1], [36, 0, 1], [33, 9], [35, 24], [45, 38], [47, 56], [38, 68], [22, 70], [16, 80, 1], [8, 72], [0, 80, 1], [-7, 71], [-15, 76, 1], [-22, 66], [-32, 68, 1], [-37, 58], [-50, 50], [-54, 40], [-46, 32], [-40, 20], [-44, 0, 1], [-22, 0, 1], [-20, 16], [-4, 24], [12, 18]],
      eng: [line([44, 40], [32, 36], [22, 40]), line([44, 50], [33, 46], [22, 50]), line([42, 60], [32, 56], [23, 60]), ring(-10, 48, 4), ring(4, 42, 3), ring(-24, 46, 3), ring(-6, 34, 2.5), line([22, 0, 1], [22, 5]), line([29, 0, 1], [29, 5]), line([-36, 0, 1], [-36, 5]), line([-30, 0, 1], [-30, 5])],
    },
    limbs: [
      { name: 'Head', type: 'nod', pivot: [28, 58], lever: 15, side: 1, words: ['Look up', 'Dip down'],
        mover: { name: 'Neck and head', color: '#5b9b3c', pts: [[-9, 0], [-4, -9], [14, -10], [23, 0], [21, 14], [23, 32], [30, 42], [44, 41], [58, 38, 1], [52, 46], [62, 50], [64, 58], [56, 61], [44, 60], [38, 70, 1], [32, 65], [22, 78, 1], [20, 64], [8, 62, 1], [11, 50], [-1, 44, 1], [5, 34], [-7, 26, 1], [-1, 16]],
          eng: [ring(37, 55, 4), dot(38, 55, 2), dot(58, 56, 1.2), line([52, 46], [44, 47], [38, 49]), line([9, 22], [14, 25], [21, 23]), line([12, 34], [17, 36], [23, 33])] } },
      { name: 'Wing', type: 'nod', pivot: [-6, 60], lever: 15, side: -1, words: ['Upstroke', 'Downstroke'],
        mover: { name: 'Wing', color: '#e0912f', pts: [[8, -2], [7, 9], [-2, 30], [-10, 54], [-26, 74, 1], [-42, 62], [-68, 52, 1], [-56, 42], [-54, 30, 1], [-42, 28], [-37, 16, 1], [-29, 13], [-20, -8], [-6, -9]],
          eng: [line([-6, 12], [-18, 40], [-26, 66]), line([-10, 10], [-34, 34], [-58, 49]), line([-13, 7], [-32, 20], [-48, 30])] } },
      { name: 'Tail', type: 'nod', pivot: [-42, 40], lever: 15, side: -1, words: ['Swish up', 'Swish down'],
        mover: { name: 'Tail', color: '#5b9b3c', pts: [[7, 0], [2, 8], [-16, 10], [-34, 9], [-46, 16], [-48, 28], [-40, 36, 1], [-62, 44, 1], [-66, 24, 1], [-57, 24], [-54, 10], [-40, -3], [-20, -9], [0, -8]], eng: [line([-26, 5], [-24, -1], [-27, -6]), line([-37, 5], [-36, 0], [-40, -3])] } },
    ],
    deco: [],
  },
  knight: {
    name: 'Knight', motion: 'combo',
    body: {
      color: '#aab4c0',
      pts: [[4, 0, 1], [18, 0, 1], [17, 8], [14, 22], [20, 38], [19, 56], [10, 62], [13, 70], [12, 84], [0, 91], [-12, 84], [-13, 70], [-10, 62], [-19, 56], [-20, 38], [-14, 22], [-17, 8], [-20, 0, 1], [-4, 0, 1], [-3, 16], [3, 16]],
      eng: [line([-12, 76, 1], [6, 76, 1]), line([-12, 80, 1], [6, 80, 1]), line([-9, 70, 1], [-9, 65, 1]), line([-5, 70, 1], [-5, 65, 1]), line([-1, 70, 1], [-1, 65, 1]), line([-16, 24], [0, 20], [16, 24])],
    },
    limbs: [{ name: 'Sword arm', type: 'nod', pivot: [-13, 50], lever: 15, side: -1, words: ['Raise', 'Strike'],
      mover: { name: 'Sword arm', color: '#7f8b99', pts: [[7, 0], [2, 7], [-12, 8], [-24, 9], [-26, 16, 1], [-31, 16, 1], [-32, 9], [-62, 13, 1], [-70, 8, 1], [-62, 4, 1], [-33, 1], [-33, -7, 1], [-28, -7, 1], [-26, -2], [-12, -7], [2, -7]], eng: [line([-36, 5, 1], [-60, 8, 1])] } }],
    deco: [
      { name: 'Shield', on: 'body', color: '#c9352c', pts: [[-6, 50, 1], [18, 50, 1], [17, 32], [6, 18, 1], [-5, 32]], eng: [line([6, 46, 1], [6, 24, 1]), line([-1, 38, 1], [13, 38, 1])] },
      { name: 'Plume', on: 'body', color: '#c9352c', pts: [[-3, 86], [6, 88], [15, 84], [24, 74, 1], [24, 92], [12, 102], [-2, 98]], eng: [] },
    ],
  },
  drummer: {
    name: 'Drummer robot', motion: 'combo',
    body: { color: '#2f8fb3', pts: sym([[17, 0, 1], [17, 6, 1], [12, 9, 1], [12, 20, 1], [30, 24, 1], [30, 66, 1], [26, 70, 1]]), eng: [...mir([ring(10, 54, 5), dot(10, 54, 2)]), line([-18, 42, 1], [18, 42, 1]), line([-18, 36, 1], [18, 36, 1]), line([-18, 30, 1], [18, 30, 1])] },
    props: [-1, 1].map(q => ({ name: q < 0 ? 'Left drum' : 'Right drum', color: '#d8402f', pts: [[58 * q - 17, 0, 1], [58 * q + 17, 0, 1], [58 * q + 19, 30, 1], [58 * q - 19, 30, 1]],
      eng: [line([58 * q - 18, 25, 1], [58 * q + 18, 25, 1]), line([58 * q - 17, 5, 1], [58 * q + 17, 5, 1]), line([58 * q - 16, 25, 1], [58 * q - 8, 5, 1], [58 * q, 25, 1], [58 * q + 8, 5, 1], [58 * q + 16, 25, 1])] })),
    limbs: [
      ...[1, -1].map(q => ({ name: q > 0 ? 'Right arm' : 'Left arm', type: 'nod', pivot: [22 * q, 58], lever: 16, side: q, words: ['Raise', 'Strike'],
        mover: { name: q > 0 ? 'Right arm' : 'Left arm', color: '#ffd23f', pts: (p => q > 0 ? p : p.map(([x, y, c]) => [-x, y, c]).reverse())([[-7, 0], [0, -7, 1], [24, -7, 1], [44, -22, 1], [48, -20, 1], [48, -15, 1], [32, 2, 1], [27, 7, 1], [0, 7, 1]]), eng: [] } })),
      { name: 'Head', type: 'bob', at: [0, 62], words: ['Bob height', ''],
        mover: { name: 'Head', color: '#ffd23f', pts: sym([[8, 0, 1], [8, 14, 1], [19, 14, 1], [19, 40, 1], [16, 43, 1], [3, 43, 1], [3, 50, 1], [6, 55, 1], [3, 60, 1]]), eng: [...mir([ring(8, 31, 4.5), dot(8, 31, 2)]), line([-9, 21, 1], [-5, 19, 1], [5, 19, 1], [9, 21, 1])] } },
    ],
    deco: [],
  },
};

/* ---------- scenery: built to the width of the box ---------- */

// Each returns pieces with their own layer: negative is behind the figures, 4 is in front.
// half = half the box width; spots = where each character stands.
const wavy = (half, h, amp, len, shift) => {
  const n = Math.max(3, Math.round(2 * half / len)), w = 2 * half / n, pts = [[-half, 0, 1], [half, 0, 1]];
  for (let i = n; i > 0; i--) { const x = -half + w * i; pts.push([x, h + (i === n ? 0 : shift), 1], [x - w * 0.35, h + amp * 0.55], [x - w * 0.78, h + amp]); }
  pts.push([-half, h, 1]); return pts;
};
export const SCENERY = {
  none: { name: 'None', build: () => [] },
  sea: { name: 'Sea', build: half => [
    { name: 'Front waves', layer: 4, color: '#2f86c9', pts: wavy(half, 17, 9, 38, 0), eng: Array.from({ length: Math.floor(half / 22) }, (_, i) => line([-half + 14 + i * 44, 8], [-half + 24 + i * 44, 12], [-half + 34 + i * 44, 8])) },
    { name: 'Back waves', layer: -3, color: '#1d5f9e', pts: wavy(half, 34, 10, 52, 0), eng: [] },
  ] },
  farm: { name: 'Farm', build: (half, spots) => {
    const fox = spots.find(p => p.fig === 'fox') || spots[0], w = Math.max(28, (fox.x1 - fox.x0) / 2 + 3), n = Math.max(4, Math.round(2 * w / 14)), step = 2 * w / n;
    const c = Math.max(-half + w, Math.min(half - w, fox.x)), top = [];
    for (let i = n; i > 0; i--) { const x = c - w + step * i; top.push([x - 2, 24, 1], [x - step / 2, 31, 1], [x - step + 2, 24, 1]); if (i > 1) top.push([x - step + 2, 18, 1], [x - step - 2, 18, 1]); }
    const b = Math.min(62, half - 4), bx = -half + b + 2;
    return [
      { name: 'Fence', layer: 4, color: '#f4efe2', pts: [[c - w, 0, 1], [c + w, 0, 1], [c + w, 24, 1], ...top, [c - w, 24, 1]], eng: [line([c - w + 2, 14, 1], [c + w - 2, 14, 1]), line([c - w + 2, 7, 1], [c + w - 2, 7, 1])] },
      { name: 'Barn', layer: -3, color: '#b23a2c', pts: [[bx - b, 0, 1], [bx + b, 0, 1], [bx + b, 74, 1], [bx + b + 4, 74, 1], [bx + b * 0.62, 112, 1], [bx, 134, 1], [bx - b * 0.62, 112, 1], [bx - b - 4 + 6, 74, 1], [bx - b, 74, 1]],
        eng: [line([bx - 20, 88, 1], [bx + 20, 88, 1], [bx + 20, 116, 1], [bx - 20, 116, 1], [bx - 20, 88, 1]), line([bx - 20, 88, 1], [bx + 20, 116, 1]), line([bx - 20, 116, 1], [bx + 20, 88, 1]), line([bx - b + 3, 74, 1], [bx + b - 3, 74, 1])] },
      ...(half > 90 ? [{ name: 'Hill and tree', layer: -3, color: '#6f9f45', pts: [[bx + b + 8, 0, 1], [half - 2, 0, 1], [half - 2, 38, 1], [half - 14, 46], [half - 26, 50, 1], [half - 27, 64, 1], [half - 12, 70], [half - 10, 88], [half - 24, 102], [half - 42, 100], [half - 54, 86], [half - 50, 70], [half - 35, 64, 1], [half - 34, 50, 1], [half - 56, 44], [bx + b + 8, 26, 1]], eng: [ring(half - 30, 82, 3), ring(half - 40, 88, 3), ring(half - 22, 90, 3)] }] : []),
    ];
  } },
  castle: { name: 'Castle', build: half => {
    const h = half - 2, teeth = (x1, x0, y, n) => Array.from({ length: n }, (_, i) => { const w = (x1 - x0) / (2 * n - 1), x = x1 - 2 * i * w; return [[x, y, 1], [x - w, y, 1], ...(i < n - 1 ? [[x - w, y - 7, 1], [x - 2 * w, y - 7, 1]] : [])]; }).flat();
    const T = Math.min(30, h * 0.3), window = (x, y) => line([x - 4, y, 1], [x + 4, y, 1], [x + 4, y + 10], [x, y + 16], [x - 4, y + 10], [x - 4, y, 1]);
    const wall = [];
    for (let y = 14; y < 60; y += 12) for (let x = -h + 10 + (y % 24 ? 0 : 14); x < h - 16; x += 38) wall.push(line([x, y, 1], [x + 12, y, 1]));
    return [{ name: 'Castle', layer: -3, color: '#8d8798', pts: [[-h, 0, 1], [h, 0, 1], ...teeth(h, h - 2 * T, 128, 4), [h - 2 * T, 74, 1], ...teeth(h - 2 * T - 6, -h + 2 * T + 6, 74, Math.max(3, Math.round((h - 2 * T) / 14))), [-h + 2 * T, 74, 1], ...teeth(-h + 2 * T, -h, 112, 4)], eng: [window(h - T, 92), window(-h + T, 80), ...wall] }];
  } },
  ice: { name: 'Ice', build: half => [
    { name: 'Icebergs', layer: -3, color: '#bfe3ef', pts: [[-half + 2, 0, 1], [half - 2, 0, 1], [half - 8, 40, 1], [half * 0.72, 66, 1], [half * 0.52, 58, 1], [half * 0.3, 88, 1], [half * 0.08, 50, 1], [-half * 0.12, 62, 1], [-half * 0.4, 104, 1], [-half * 0.55, 84, 1], [-half * 0.7, 92, 1], [-half + 6, 36, 1]],
      eng: [line([half * 0.3, 88, 1], [half * 0.24, 60, 1], [half * 0.34, 40, 1]), line([-half * 0.4, 104, 1], [-half * 0.46, 70, 1], [-half * 0.34, 44, 1]), line([half * 0.72, 66, 1], [half * 0.68, 44, 1])] },
    { name: 'Snow bank', layer: 4, color: '#ffffff', pts: [[-half + 1, 0, 1], [half - 1, 0, 1], [half - 1, 7, 1], [half * 0.6, 5], [half * 0.2, 7], [-half * 0.2, 5], [-half * 0.6, 7], [-half + 1, 5, 1]], eng: [] },
  ] },
  stage: { name: 'Stage', build: half => {
    const h = half - 2, star = (x, y, r) => line(...Array.from({ length: 11 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; return [x + q * Math.cos(a), y + q * Math.sin(a), 1]; }));
    const n = Math.max(5, Math.round(h / 13)), w = 2 * h / n, scallop = Array.from({ length: n }, (_, i) => [[h - i * w, 124, 1], [h - (i + 0.5) * w, 130]]).flat();
    return [{ name: 'Curtain', layer: -3, color: '#7a2f63', pts: [[-h, 0, 1], [h, 0, 1], ...scallop, [-h, 124, 1]], eng: [...Array.from({ length: n - 1 }, (_, i) => line([-h + (i + 1) * w, 4], [-h + (i + 1) * w + 2, 46], [-h + (i + 1) * w, 88])), ...Array.from({ length: Math.floor(h / 26) }, (_, i, ) => star(-h + 26 + i * 52, 108, 9))] }];
  } },
};

/* ---------- finished designs ---------- */

const move = (o = {}) => ({ up: 30, down: 20, rise: 50, hold: 0, fall: 50, beats: 1, pause: 0, start: 0, ...o });
export const HABITS = { // how each figure moves until you change it
  owl: [move({ up: 32, down: 22 })],
  butterfly: [move({ up: 22, down: 6, beats: 2 })],
  hen: [move({ up: 5, down: 38, rise: 42, hold: 18, fall: 34 })],
  longneck: [move({ up: 10, down: 30, rise: 40, hold: 20, fall: 30 })],
  penguin: [move({ up: 11, down: 11, rise: 38, hold: 12, fall: 38 })],
  robot: [move({ up: 10, down: 10, rise: 25, hold: 25, fall: 25 })],
  boat: [move({ up: 9, down: 9 })],
  hump: [move({ up: 14, down: 0 })], serpent: [move({ up: 16, down: 0 })], tail: [move({ up: 14, down: 0 })],
  fox: [move({ up: 18, down: 0, rise: 34, hold: 22, fall: 34 })],
  chick: [move({ up: 5, down: 0, beats: 3 })],
  dragon: [move({ up: 8, down: 28, rise: 34, hold: 26, fall: 34 }), move({ up: 14, down: 12, beats: 2 }), move({ up: 14, down: 10 })],
  knight: [move({ up: 28, down: 12, rise: 45, hold: 15, fall: 30 })],
  drummer: [move({ up: 10, down: 8, beats: 3 }), move({ up: 10, down: 8, beats: 3, start: 17 }), move({ up: 5, down: 0, beats: 2 })],
};
export const character = (fig, size = 100, over = [], flip = false) => ({ fig, size, flip, moves: HABITS[fig].map((m, i) => ({ ...m, ...(over[i] || {}) })) });
const machine = { scenery: 'none', ratio: 2, t: 3, dowel: 6, kerf: 0.15, sheet: '400x300', painted: true };
const big = { ...machine, ratio: 3, sheet: '600x400' };
const at = start => [{ start }];

export const SCENES = [
  { name: 'Dragon and knight', note: 'Wing, tail and head move apart while the knight swings back', s: { ...big, scenery: 'castle', cast: [character('dragon', 100), character('knight', 95, [{ start: 45 }])] } },
  { name: 'Sea serpent', note: 'A wave runs down the serpent as the boat rocks', s: { ...big, scenery: 'sea', cast: [character('tail', 90, at(68)), character('hump', 90, at(51)), character('hump', 100, at(34)), character('hump', 105, at(17)), character('serpent', 110), character('boat', 90, at(30))] } },
  { name: 'Robot band', note: 'Each arm drums three times a cycle between two dancers', s: { ...big, scenery: 'stage', cast: [character('robot', 90), character('drummer', 100), character('robot', 90, at(50))] } },
  { name: 'Farmyard alarm', note: 'Hens peck, chicks hop and a fox peers over the fence', s: { ...big, scenery: 'farm', cast: [character('hen', 90, at(10)), character('chick', 90), character('fox', 100, at(45)), character('chick', 100, at(15)), character('hen', 85, at(60), true)] } },
  { name: 'Penguin parade', note: 'Three sizes, each a third of a cycle behind, and a chick', s: { ...big, scenery: 'ice', cast: [character('penguin', 105), character('penguin', 95, at(33)), character('penguin', 85, at(67)), character('chick', 85)] } },
];
const solo = (name, note, fig, size = 100, over = {}) => ({ name, note, s: { ...machine, ...over, cast: [character(fig, size)] } });
export const EXAMPLES = [
  solo('Night owl', 'Slow, even wingbeats', 'owl'),
  solo('Pecking hen', 'Looks up, pauses, then pecks', 'hen'),
  solo('Waddling penguin', 'Rocks and lifts its feet', 'penguin'),
  solo('Butterfly', 'Quick flutters, two per cycle', 'butterfly', 100, { ratio: 3 }),
  solo('Longneck', 'Grazes low, looks up slowly', 'longneck'),
  solo('Stomping robot', 'Stiff steps with a pause', 'robot', 110),
];
