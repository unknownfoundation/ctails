// Pack the per-area card IDs used when restoring answer history.
import { constants, gzipSync } from "node:zlib";
import { forest } from "./page-data.mjs";

export function buildPackedAnswerIndex() {
	const ids = Object.fromEntries(
		forest.parts.map(({ id, cards }) => [id, cards.map((card) => card.id)]),
	);
	return gzipSync(JSON.stringify(ids), {
		level: constants.Z_BEST_COMPRESSION,
	}).toString("base64");
}
