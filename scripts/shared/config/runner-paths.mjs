// Runner inputs and receipts identify the work each command starts.
const MAX_TOOL_OUTPUT = 32 * 1024 * 1024;

export const COMMAND_PATHS = Object.freeze({
	runnersMutateModule:
		"scripts/run/mutation-tests/format-mutation-test-events.mjs",
	maxCommandOutput: MAX_TOOL_OUTPUT,
});
