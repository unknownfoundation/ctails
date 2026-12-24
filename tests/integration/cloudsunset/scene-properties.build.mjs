import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

const page = readFileSync(
	new URL("../../../dist/cloudsunset/index.html", import.meta.url),
	"utf8",
);
const rootStyle = /<html[^>]* style="([^"]*)"/.exec(page)[1];

it("the built page sets the properties the scene styles read and no property that nothing reads", () => {
	assert.match(rootStyle, /--now-position:/);
	assert.match(rootStyle, /--rise-fraction:/);
	assert.match(rootStyle, /--night:/);
	assert.doesNotMatch(rootStyle, /--share:/);
});
