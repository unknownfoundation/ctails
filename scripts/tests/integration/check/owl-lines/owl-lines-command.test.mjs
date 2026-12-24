import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildCheckFixtureTree,
	runCheck,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

const LEADING_OWL_LINES_READ_NO_PATTERN = /^owl-lines: read no owl lines:/;
const LEADING_OWL_LINES_SRC_CIRRUS_LOCALES_MJS_EISDIR_PATTERN =
	/^owl-lines: src\/cirrus\/locales\/owl\.mjs: EISDIR/;

it("opens only the selected locale or names why its file cannot be read", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		"src/nimbus/locales/owl.mjs": { turn: "{actor} Choose a card." },
		"src/cirrus/locales/owl.mjs/entry.txt": "An invalid locale directory",
	});
	const lawful = runCheck("owl-lines", root, { args: ["nimbus"] });
	assert.equal(lawful.code, 0, lawful.stderr);
	assert.deepEqual(lawful.lines, [
		"owl-lines: 1 owl lines read, 0 findings in nimbus",
	]);

	const refused = runCheck("owl-lines", root, { args: ["cirrus"] });
	assert.equal(refused.code, 1);
	assert.match(refused.lines[0], LEADING_OWL_LINES_READ_NO_PATTERN);
	assert.match(
		refused.lines[1],
		LEADING_OWL_LINES_SRC_CIRRUS_LOCALES_MJS_EISDIR_PATTERN,
	);
	assert.equal(
		refused.last,
		"owl-lines: 0 owl lines read, 2 findings in cirrus",
	);
});
