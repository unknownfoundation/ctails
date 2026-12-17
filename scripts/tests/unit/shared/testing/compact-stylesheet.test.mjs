import assert from "node:assert/strict";
import { it } from "node:test";
import { compactStylesheet } from "../../../../shared/testing/compact-stylesheet.mjs";

it("compacts comments and spacing around stylesheet tokens while retaining quoted text", () => {
	const source =
		'@media ( width > 1px ) {\n  a/* note */b {\n    content: "( a  b ) /* words */"; }\n}';
	assert.equal(
		compactStylesheet(source),
		'@media (width > 1px) { a b { content: "( a  b ) /* words */"; } }',
	);
	assert.equal(
		compactStylesheet("a[title='a  ( b )'] {\tcolor: red; }"),
		"a[title='a  ( b )'] { color: red; }",
	);
});
