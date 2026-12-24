// Tool limits and clocks are operator settings even when a constant names them.
export const TOOL_VALUES = Object.freeze({
	configFile:
		/^scripts\/(?:shared\/config\/|[^/]+\/[^/]+\/(?:settings|read-wordmark-settings|type-compiler)[.]mjs$)/,
	toolFile: /^scripts\/(?!.*[.]test[.]mjs$)/,
	numericSetting:
		/(?:^DEFAULT_|^MAX_|^MIN_|_(?:LIMIT|TIMEOUT|PORT|MS|BUDGET|BYTES)(?:_|$))/,
	intrinsicNumber:
		/(?:RADIX|HEADER_BYTES|OVERHEAD_BYTES|BYTES_PER_|_PER_SECOND|_PER_MINUTE)/,
});
