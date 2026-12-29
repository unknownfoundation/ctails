// A published site carries no prepared tables. Exercise those parts from the same registered source in memory.
import { registry } from "../../../scripts/shared/testing/roots.mjs";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { buildReviewTables } from "../../../src/cloudforest/build/review-states/table-reviews.mjs";
import { endReviews } from "../../../src/cloudforest/build/review-states/end-reviews.mjs";
import { isStateAddressMode } from "../../../src/shared/build/review-addresses.mjs";
import { REVIEW_PART_PREFIX } from "../../../src/cloudforest/consts/resource-addresses.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { gunzipSync } from "node:zlib";
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";

const site = new URL("../../../src/cloudforest/", import.meta.url);

export const dist = new URL("../../dist/cloudforest/", site);

export const read = (name, base = dist) =>
	readFileSync(
		base === site
			? resolveSourceUrl(new URL(name, base))
			: findScriptAddress(new URL(name, base)),
		"utf8",
	);

let prepared;
export const part = (name) => {
	if (name.startsWith(REVIEW_PART_PREFIX) && !isStateAddressMode(process.env)) {
		if (!prepared) {
			readPageInputs();
			const { states, animations } = registry("cloudforest");
			prepared = buildReviewTables([
				...states,
				...animations,
				...endReviews.map(({ state }) => ({
					page: "cloudforest/index.html",
					state,
				})),
			]);
		}
		return JSON.parse(gunzipSync(Buffer.from(prepared[name], "base64")));
	}
	let data;
	runInNewContext(read(`parts/${name}.js`), {
		window: {
			CTales: {
				parts: {
					register: (id, value) => {
						assert.equal(id, name);
						data = structuredClone(value);
					},
				},
			},
		},
	});
	return typeof data === "string"
		? JSON.parse(gunzipSync(Buffer.from(data, "base64")))
		: data;
};

const window = { CTales: {} };

runInNewContext(read("board-views.js"), { window, URL });

export const views = window.CTales.forestBoards;
