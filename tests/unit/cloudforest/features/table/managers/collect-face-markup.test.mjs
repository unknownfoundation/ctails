// Every painted Collect face reads the service named by its physical card.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/collect-face-markup.mjs";
import { renderCollectFace } from "../../../../../../src/cloudforest/shared/collect-face.mjs";
import { formatSuitWord } from "../../../../../../src/cloudforest/shared/suit-words.mjs";
import { formatHtmlText } from "../../../../../../src/shared/markup/escape.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("gives a live face the icon and spoken name of its selected service", () => {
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
	const buildMarkup = runForestModules(
		["features/table/managers/collect-face-markup.mjs"],
		"buildCollectFaceMarkup",
		{
			readBoardViews: () => ({ renderCollectFace }),
			collectServices: services,
			formatWord: (key, values) =>
				key === "collect.cardName"
					? `${values.rank} ${values.suit}, ${values.service}`
					: "Cone",
			formatSuitWord,
			formatHtmlText,
		},
	);
	const face = buildMarkup(place);
	assert.match(face, /aria-label="4 Cone, S3"/);
	assert.match(face, /data-caption="service"><svg data-service="s3"\/>/);
	assert.doesNotMatch(face, /EBS|data-service="ebs"/);
});
