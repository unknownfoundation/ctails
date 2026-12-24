// Operator settings are exempt from the raw number check.
export const TOOL_VALUES = Object.freeze({
	configFile:
		/^scripts\/(?:shared\/config\/|[^/]+\/[^/]+\/(?:settings|read-wordmark-settings|type-compiler)[.]mjs$)/,
});

// Zero, unit steps and the pair count are structural arithmetic values (including doubling and halving).
export const ALLOWED_NUMBERS = new Set(["0", "1", "-1", "2"]);
