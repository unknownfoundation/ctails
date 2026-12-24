// Two weeks let a reader return from a break while abandoned games expire.
export const CHECKPOINT_RETENTION_DAYS = 14;

// A reload loses at most five seconds of elapsed play, and the store is written twelve times a minute rather than on every tick.
export const CHECKPOINT_INTERVAL_MS = 5000;
