// The natural peck becomes due ten seconds after the page opens.
// It starts only while the heron is in view and awake, and otherwise waits for both.
export const PECK_DELAY_MS = 10_000;
// The first two presses peck; the third starts flight.
export const MANUAL_PECK_COUNT = 2;
// Play a group drawing once most of it is visible.
export const IN_VIEW_SHARE = 0.6;
// From this much night on, the page is dressed for the night.
export const NIGHT_MARK_SHARE = 0.5;
