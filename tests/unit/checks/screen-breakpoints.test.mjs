// Plant each width query beside a permitted height or pointer query.
import { after, it } from "node:test";
import assert from "node:assert/strict";
import { makeTree, removeTrees, runCheck } from "./tree.mjs";
after(removeTrees);
it("names each width query at its source, leaves height and pointer queries alone, and refuses an empty tree", () => {
	const base = "src/cloudforest/";
	const run = (css, script) =>
		runCheck(
			"screen-breakpoints",
			makeTree({
				[base + "components/table.css"]: css,
				[base + "features/table.js"]: script,
			}),
		);
	for (const query of [
		"(min-width:40rem)",
		"(max-width: 15px)",
		"(width >= 25em)",
		"(30em < width < 40em)",
	]) {
		const css = run("@media " + query + " {}", "");
		assert.equal(css.code, 1);
		assert.ok(
			css.lines.some((line) => line.includes("components/table.css:1")),
		);
		const js = run("", "matchMedia('" + query + "')");
		assert.ok(js.lines.some((line) => line.includes("features/table.js:1")));
	}
	for (const script of [
		"if (innerWidth < 768) show()",
		"if (1000 <= document.documentElement.clientWidth) show()",
	]) {
		assert.equal(run("", script).code, 1);
	}
	assert.equal(
		run("@media (max-height:40rem) {}", "matchMedia('(pointer:coarse)')").code,
		0,
	);
	assert.equal(runCheck("screen-breakpoints", makeTree()).code, 1);
});

const app = "src/cloudforest/";
for (const [label, file, source] of [
	[
		"a width query in the build",
		"build.mjs",
		"const query='(min-width:40rem)'",
	],
	[
		"a media query token",
		"cloudforest.tokens.json",
		'{"items":[{"tokens":[{"name":"--q-phone","$value":"(max-width:47.99rem)"}]}]}',
	],
	[
		"a device width",
		"components/page.css",
		"@media (min-device-width:768px) {}",
	],
	[
		"the visual viewport",
		"features/page.js",
		"if (visualViewport.width < limit) draw()",
	],
	["a named bound", "features/page.js", "if (innerWidth < PHONE_BOUND) draw()"],
	[
		"a scoped root",
		"components/page.css",
		"@scope (:root.phone) { .game {} @media (hover:hover) { :root { --width:100%; } } }",
	],
])
	it("refuses " + label + " at its source", () => {
		const files = {
			[app + "features/page.js"]:
				"matchMedia(getComputedStyle(root).getPropertyValue('--q-phone'))",
			[app + file]: source,
		};
		const found = runCheck("screen-breakpoints", makeTree(files));
		assert.equal(found.code, 1);
		assert.ok(found.lines.some((line) => line.includes(file + ":1")));
	});

it("allows a container width, an unscoped root and a comment naming a forbidden comparison", () => {
	const found = runCheck(
		"screen-breakpoints",
		makeTree({
			[app + "components/page.css"]:
				"@scope (:root.phone) { :scope {} } :root { color: red } @container (min-width:20rem) {}",
			[app + "features/page.js"]:
				'// innerWidth < 768\nmatchMedia("(hover:hover)")',
		}),
	);
	assert.equal(found.code, 0, found.lines.join("\n"));
});

it("leaves the family sheet's own phone query to the family, while the same query in Forest is refused", () => {
	const SHEET_SHAPES = "src/shared/views/windows/sheet-shapes.css";
	const query = "@media (max-width: 47.99rem) { .actions { gap: 1rem } }";
	const base = { [app + "features/page.js"]: 'matchMedia("(hover:hover)")' };
	assert.equal(
		runCheck("screen-breakpoints", makeTree({ ...base, [SHEET_SHAPES]: query }))
			.code,
		0,
	);
	const found = runCheck(
		"screen-breakpoints",
		makeTree({ ...base, [app + "components/sheet.css"]: query }),
	);
	assert.equal(found.code, 1);
	assert.ok(
		found.lines.some((line) => line.includes(app + "components/sheet.css:1")),
	);
});
