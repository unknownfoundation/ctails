// A portrait is followed by the words of the address without a comma.
import assert from "node:assert/strict";
import { it } from "node:test";
import { checkOwlLines } from "../../../../check/owl-lines/owl-lines.mjs";

const forestFile = "src/cloudforest/locales/owl.json";

it("refuses a comma immediately after a portrait and reads all the owl’s lines", () => {
	const readVerdict = (text) =>
		checkOwlLines(
			[
				{
					path: forestFile,
					product: "cloudforest",
					source: JSON.stringify({
						choose: [text],
						verdict: { late: ["{answerer}{flashScore} Time’s up."] },
					}),
				},
			],
			["cloudforest"],
		);

	assert.deepEqual(readVerdict("{name} Choose a card."), {
		findings: [],
		linesRead: 2,
	});
	assert.deepEqual(readVerdict("{name}, Choose a card."), {
		findings: [`${forestFile}:choose.0: comma after portrait`],
		linesRead: 2,
	});
	for (const portrait of ["{actor}", "{answerer}{flashScore}", "{seat} "]) {
		assert.deepEqual(readVerdict(`${portrait}, Choose a card.`), {
			findings: [`${forestFile}:choose.0: comma after portrait`],
			linesRead: 2,
		});
	}
});

it("reads only the selected product and names an unreadable owl record", () => {
	const balloonFile = "src/cloudballoon/locales/owl.json";
	const locales = [
		{
			path: forestFile,
			product: "cloudforest",
			source: '{"choose":["{name} Choose a card."]}',
		},
		{ path: balloonFile, product: "cloudballoon", source: "{invalid" },
	];
	assert.deepEqual(checkOwlLines(locales, ["cloudforest"]), {
		findings: [],
		linesRead: 1,
	});
	const unreadable = checkOwlLines(locales, ["cloudballoon"]);
	assert.equal(unreadable.linesRead, 0);
	assert.equal(unreadable.findings.length, 1);
	assert.ok(unreadable.findings[0].startsWith(`${balloonFile}: `));
});
