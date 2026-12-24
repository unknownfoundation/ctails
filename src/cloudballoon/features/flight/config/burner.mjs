// One burn lifts the aerostat a fifth of its own height, a visible hop that stays near its score.
export const PUFF_STEP_SHARE = 0.2;

// Each further burn in a streak lifts a quarter more than the one before, so pressing again visibly climbs higher.
export const PUFF_GROW_SHARE = 0.25;

// Long falls are bounded to avoid a prolonged return to the score.
export const PUFF_FALL_MAX_RATIO = 3.5;
