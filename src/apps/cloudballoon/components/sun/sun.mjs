// The sun: its disc, the small cloud that crosses it on a miss, and its rays, twelve flat wedges folded behind the
// disc that open once and turn a twelfth on a right answer.
import { drawing } from '../../build/drawings.mjs';

// the drawing's geometry, in the sun's own 200 units: the rays round its centre, each a wedge from its tip out at
// RAY_TIP to its foot at RAY_FOOT, RAY_HALF_WIDTH to each side of its line, one every RAY_EVERY
const CENTRE = 100;
const RAYS = 12;
const RAY_EVERY = 30;
const RAY_HALF_WIDTH = 8;
const RAY_TIP = 150;
const RAY_FOOT = 84;
const DEGREES_HALF_TURN = 180;
const DECIMALS = 1;

const radians = (deg) => (deg * Math.PI) / DEGREES_HALF_TURN;
const point = (r, t) => `${(CENTRE + r * Math.cos(t)).toFixed(DECIMALS)} ${(CENTRE + r * Math.sin(t)).toFixed(DECIMALS)}`;
const rays = Array.from({ length: RAYS }, (_, k) => {
  const a = radians(k * RAY_EVERY), w = radians(RAY_HALF_WIDTH);
  return `M${point(RAY_TIP, a)}L${point(RAY_FOOT, a + w)}L${point(RAY_FOOT, a - w)}Z`;
}).join('');

const sun = () => drawing('sun', { rays });

export { sun };
