// Read the registered board bundle and parts from the same distribution.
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

export const part = (name) => {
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
