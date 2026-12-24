// Pack the per-area card IDs used when restoring answer history.
import { formatPackedJson } from "../../../shared/build/packed-parts.mjs";
import { forest } from "./page-data.mjs";

export const buildPackedAnswerIndex = () => {
	const ids = Object.fromEntries(
		forest.parts.map(({ id, cards }) => [id, cards.map((card) => card.id)]),
	);
	return formatPackedJson(ids);
};
