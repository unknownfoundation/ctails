import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

const NOW_POSITION_PATTERN = /--now-position:/;

const RISE_FRACTION_PATTERN = /--rise-fraction:/;

const NIGHT_PATTERN = /--night:/;

const SHARE_PATTERN = /--share:/;

const page = readFileSync(
	new URL("../../../dist/cloudsunset/index.html", import.meta.url),
	"utf8",
);

const rootStyle = /<html[^>]* style="([^"]*)"/.exec(page)[1];

it("the built page sets the properties the scene styles read and no property that nothing reads", () => {
	assert.match(rootStyle, NOW_POSITION_PATTERN);
	assert.match(rootStyle, RISE_FRACTION_PATTERN);
	assert.match(rootStyle, NIGHT_PATTERN);
	assert.doesNotMatch(rootStyle, SHARE_PATTERN);
});
