// Pixel Mark. 24x34, 1-bit. Blond tousled quiff (outlined), glasses, ginger beard (filled),
// big smile, cream overshirt open over a dark tee, chest pocket.

function sprite(rows) {
  const w = rows[0].length;
  rows.forEach((r, i) => { if (r.length !== w) throw new Error(`row ${i} width ${r.length} != ${w}: "${r}"`); });
  return { w, h: rows.length, rows };
}

const FACE_AND_BODY = [
  '.#....................#.', // 0 forehead
  '.#..#######..#######..#.', // 1 glasses top
  '.#..#......##......#..#.', // 2 bridge
  '.#..#.##..#..#.##..#..#.', // 3 eyes
  '.#..#######..#######..#.', // 4 glasses bottom
  '.##.........##.......##.', // 5 nose, sideburns
  '.###.......#..#.....###.', // 6 nostrils
  '.######################.', // 7 moustache
  '.####..............####.', // 8 mouth open
  '.####.#.#.#.#.#.#..####.', // 9 teeth
  '..####################..', // 10 lower lip
  '...##################...', // 11 beard
  '.....##############.....', // 12
  '........########........', // 13 beard tip
  '....####.######.####....', // 14 shoulders, tee
  '..##...#.######.#...##..', // 15
  '.#.....#.######.#.....#.', // 16
  '.#.....#.######.#.##..#.', // 17 pocket
  '.#.....#.######.#.....#.', // 18
  '.#.....#.######.#.....#.', // 19
  '.#.....#.######.#.....#.', // 20
  '.######################.', // 21 hem
];

const HAIR_A = [
  '....##..................',
  '...#..#..##.............',
  '..#....##..#..##........',
  '..#.........##..##......',
  '.#...#............##....',
  '.#..#.#.............##..',
  '.#..#..#..............#.',
  '.#...#..#.............#.',
  '.#....########........#.',
  '.#..##........####....#.',
  '.####.............#####.',
];

const HAIR_B = [
  '.....##.................',
  '...##..#.##.............',
  '..#.....#..#..##........',
  '..#.........##..##......',
  '.#...#............##....',
  '.#..#.#.............##..',
  '.#..#..#..............#.',
  '.#...#..#.............#.',
  '.#....########........#.',
  '.#..##........####....#.',
  '.####.............#####.',
];

const FEET_A = ['.....##..........##.....'];
const FEET_B = ['......##........##......'];

const withRows = (base, changes) => base.map((r, i) => (changes[i] !== undefined ? changes[i] : r));

const FACE_GLANCE = withRows(FACE_AND_BODY, { 3: '.#..#..##.#..#..##.#..#.' });
const FACE_SLEEP = withRows(FACE_AND_BODY, {
  3: '.#..#.###.#..#.###.#..#.', // eyes shut
  8: '.#########....#########.', // small snoring mouth
  9: '.#########....#########.',
});
const FACE_SHOUT = withRows(FACE_AND_BODY, {
  8: '.####..............####.',
  9: '.####..............####.', // wide open, no teeth
  10: '..####............####..',
});
const FACE_FOCUS = withRows(FACE_AND_BODY, {
  3: '.#..#.##..#..#..##.#..#.', // eyes down-right at the laptop
  8: '.######################.', // mouth closed, concentrating
  9: '.####.############.####.',
});

export const MARK_A = sprite([...HAIR_A, ...FACE_AND_BODY, ...FEET_A]);
export const MARK_B = sprite([...HAIR_B, ...FACE_GLANCE, ...FEET_B]);
export const MARK_SLEEP = sprite([...HAIR_A, ...FACE_SLEEP, ...FEET_A]);
export const MARK_SHOUT = sprite([...HAIR_B, ...FACE_SHOUT, ...FEET_B]);
export const MARK_FOCUS = sprite([...HAIR_A, ...FACE_FOCUS, ...FEET_A]);

export const MARK = {
  key: 'mark',
  label: 'MARK',
  frames: [MARK_A, MARK_B],
  poses: { sleep: MARK_SLEEP, shout: MARK_SHOUT, focus: MARK_FOCUS },
};

// Raised hand for waving and fist pumps. Drawn beside the body.
export const HAND_OPEN = sprite([
  '.#.#.#',
  '.#.#.#',
  '######',
  '.####.',
  '..##..',
  '..##..',
]);
export const HAND_FIST = sprite([
  '.####.',
  '######',
  '######',
  '.####.',
  '..##..',
  '..##..',
]);
