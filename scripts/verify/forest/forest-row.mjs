// A row compares both live sessions and credits only completed games and observed transitions.
import { expectedTransitions, GAME_SEEDS, playComparison } from './forest-trial.mjs';

export async function compareRow({ index, cell, deadline }, base, candidate) {
  const receipt = { status: 'equal', games: 0, transitions: 0 };
  const row = { index, cell, seeds: [], reached: [], neverReached: [] };
  
  const prepared = { base: base.prepare(cell), candidate: candidate.prepare(cell) };
  if (prepared.base.refused !== prepared.candidate.refused) {
    receipt.status = 'different';
    receipt.difference = { index, cell, stage: 'admission', base: prepared.base.refused ?? 'admitted',
      candidate: prepared.candidate.refused ?? 'admitted' };
    return { row, ...receipt };
  }
  if (prepared.base.refused) {
    row.refused = prepared.base.refused;
    row.reached.push('refusal/' + row.refused);
    if (cell.purpose !== 'refusal') return { row, ...receipt, status: 'incomplete', reason: 'unplanned refusal at row ' + index };
    return { row, ...receipt };
  }
  if (cell.purpose === 'refusal') return { row, ...receipt, status: 'incomplete', reason: 'planned refusal admitted at row ' + index };
  const required = expectedTransitions(cell, prepared.base);
  const reached = new Set();
  for (const seed of GAME_SEEDS) {
    const observed = new Set();
    const trial = await playComparison({ base, candidate, cell, prepared, seed, reached: observed,
      deadline });
    row.seeds.push({ seed, ...trial });
    for (const name of observed) reached.add(name);
    row.reached = [...reached].sort();
    row.neverReached = required.filter(name => !reached.has(name));
    if (trial.status !== 'equal') {
      receipt.transitions += trial.step ?? 0;
      receipt.status = trial.status;
      receipt[trial.status === 'different' ? 'difference' : 'failure'] = { index, cell, seed, ...trial };
      return { row, ...receipt };
    }
    if (!['action/restore', 'action/resume', 'event/ended'].every(name => observed.has(name))) {
      receipt.status = 'incomplete';
      receipt.reason = 'game ended without completing save, restore, resume and end at cell ' + index + ', seed ' + seed;
      return { row, ...receipt };
    }
    receipt.games++;
    receipt.transitions += trial.steps;
  }

  return { row, ...receipt };
}
