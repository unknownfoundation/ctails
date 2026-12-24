import assert from "node:assert/strict";
import { it } from "node:test";
import { runLayers } from "../../../../check/layers/layers.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const sourcePath = "src/cloudforest/adapters/layout.mjs";

const familyAdapter = "src/shared/adapters/screen.mjs";

const scan = (files, site = "cloudforest") =>
	runLayers(buildCheckValues(files, site));

for (const [expression, member] of [
	["innerWidth", "innerWidth"],
	["window.innerHeight", "innerHeight"],
	['globalThis?.["matchMedia"]("(hover: hover)")', "matchMedia"],
	['window.addEventListener("resize", repaint)', "resize"],
]) {
	it(`reports a direct Forest screen read of ${member}`, () => {
		const report = scan({
			[sourcePath]: `export const read = () => ${expression};`,
		});
		assert.equal(report.code, 1);
		assert.deepEqual(report.lines, [
			`layers: ${sourcePath}:1: read ${member} through the family screen adapter`,
			"layers: 1 source files read, 1 finding in cloudforest",
		]);
	});
}

it("allows handed-in values, element measurements and screen reads at the family adapter", () => {
	const report = scan({
		[sourcePath]: [
			"// window.innerWidth and matchMedia are read by the adapter.",
			'export const bindVideo = (video, paint) => video.addEventListener("resize", paint);',
			'export const paint = (width, element) => [width, element.clientWidth, "resize"];',
		].join("\n"),
		[familyAdapter]: "export const read = () => window.innerWidth;",
	});
	assert.equal(report.code, 0);
	assert.deepEqual(report.lines, [
		"layers: 2 source files read, 0 findings in cloudforest",
	]);
});

it("reports an aliased screen read through destructuring", () => {
	const report = scan({
		[sourcePath]:
			'export function read() { const { ["innerWidth"]: width } = window; return width; }',
	});
	assert.equal(report.code, 1);
	assert.deepEqual(report.lines.slice(0, -1), [
		`layers: ${sourcePath}:1: read innerWidth through the family screen adapter`,
	]);
});

it("reports a direct Soup screen read", () => {
	const soupAdapter = "src/cloudsoup/adapters/layout.mjs";
	const report = scan(
		{
			[soupAdapter]: "export const read = () => innerWidth;",
		},
		"cloudsoup",
	);
	assert.equal(report.code, 1);
	assert.deepEqual(report.lines, [
		`layers: ${soupAdapter}:1: read innerWidth through the family screen adapter`,
		"layers: 1 source files read, 1 finding in cloudsoup",
	]);
});
