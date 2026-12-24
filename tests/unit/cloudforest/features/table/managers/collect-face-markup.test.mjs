// Every painted Collect face reads the service named by its physical card.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardViews } from "../../../../../../src/cloudforest/deferred-table.mjs";
import { buildCollectFaceMarkup } from "../../../../../../src/cloudforest/features/table/managers/collect-face-markup.mjs";
import { applyScriptWords } from "../../../../../../src/cloudforest/shared/script-word-book.mjs";

const EBS_DATA_SERVICE_EBS_PATTERN = /EBS|data-service="ebs"/;

const ARIA_LABEL_CONE_S3_PATTERN = /aria-label="4 Cone, S3"/;

const DATA_CAPTION_SERVICE_SVG_PATTERN =
	/data-caption="service"><svg data-service="s3"\/>/;

it("gives a live face the icon and spoken name of its selected service", (test) => {
	const place = {
		id: "place-1",
		kind: "number",
		rank: "4",
		suit: "cone",
		service: "s3",
	};
	const services = new Map([
		["s3", { service: "S3", tile: '<svg data-service="s3"/>' }],
		["ebs", { service: "EBS", tile: '<svg data-service="ebs"/>' }],
	]);
	test.after(() => Reflect.deleteProperty(globalThis, "window"));
	globalThis.window = { CTales: {} };
	startBoardViews();
	applyScriptWords({
		"collect.cardName": { one: "{rank} {suit}, {service}" },
		"suit.cone": { one: "Cone" },
	});
	const face = buildCollectFaceMarkup(place, services);

	assert.match(face, ARIA_LABEL_CONE_S3_PATTERN);
	assert.match(face, DATA_CAPTION_SERVICE_SVG_PATTERN);
	assert.doesNotMatch(face, EBS_DATA_SERVICE_EBS_PATTERN);
});
