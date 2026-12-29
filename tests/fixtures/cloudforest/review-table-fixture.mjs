import { gunzipSync } from "node:zlib";
import { buildReviewTables } from "../../../src/cloudforest/build/review-states/table-reviews.mjs";

export const buildReviewTable = (game, input) => {
	const parameters = new URLSearchParams(input);
	parameters.set("game", game);
	if (!parameters.has("screen")) parameters.set("screen", "table");
	const address = `?${parameters.toString()}`;
	const packed = buildReviewTables([
		{ page: "cloudforest/index.html", state: address },
	])[`review-${game}`];
	const { fields, positions } = JSON.parse(
		gunzipSync(Buffer.from(packed, "base64")),
	);
	parameters.sort();
	const key = parameters.toString();
	return Object.fromEntries(
		Object.entries(positions[key]).map(([name, index]) => [
			name,
			fields[name][index],
		]),
	);
};
