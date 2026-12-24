// A test that stalls must give the rest of the mutation run a turn.
export const DEFAULT_TIMEOUT_MS = 30000;

export const SHOWN_LENGTH = 60;

export const MUTATION_SCRATCH_PREFIX = "mutate-";

export const MUTATION_REPORTER = "./format-mutation-test-events.mjs";

export const KILLED = "killed";

export const ASSERTION_FAILED = "assertion failed";

export const EXCLUDED_COPY_NAMES = new Set([
	".git",
	"node_modules",
	"dist",
	".tmp",
]);
