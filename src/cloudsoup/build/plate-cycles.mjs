// The menu order sets the area colours. Each area starts the group cycle at green.
import { AREAS } from './read-reference.mjs';

const GROUP_CYCLE = [2, 1, 3, 4];
const PLATES = GROUP_CYCLE.length;
const ORDER = AREAS.map((area) => area.id);

const plateCycle = (i) => (i % PLATES) + 1;
const groupCycle = new Map(AREAS.flatMap((area) => area.groups.map((group, i) => [group.id, GROUP_CYCLE[i % PLATES]])));

function areaCycle(id) {
  const at = ORDER.indexOf(id);
  if (at < 0) throw new Error(`plates: the index holds no area ${id}`);
  return plateCycle(at);
}

export { areaCycle, groupCycle };
