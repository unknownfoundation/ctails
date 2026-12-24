// passes the printed rank, kind and caption to the spoken name.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/card-names.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("passes the printed rank, kind and caption to the spoken name", () => {
	const card = { dataset: { kind: "what" }, matches: () => false };
	const speak = runForestModules({
		paths: ["features/table/managers/card-names.mjs"],
		source: "formatCardName",
		sandbox: {
			findElement: (selector) =>
				new Map([
					[".rank", { textContent: " 7 " }],
					[".caption", { textContent: " Storage " }],
				]).get(selector),
			formatWord: (key, fields) =>
				({
					"kind.what": "What",
					"announce.card": fields && `${fields.rank} ${fields.kind}`,
					"announce.cardCaption": fields && `${fields.card}, ${fields.caption}`,
				})[key],
		},
	});
	assert.equal(speak(card), "7 What, Storage");
});
