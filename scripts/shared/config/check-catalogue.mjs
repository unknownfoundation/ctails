// Each check entry lives beneath the aggregate check.
export const CHECK_CATALOGUE = Object.freeze({
	folder: "scripts/check",
	aggregate: "all.mjs",
	independent: Object.freeze(["duplicates.mjs", "unused-exports.mjs"]),
	extension: ".mjs",
});
