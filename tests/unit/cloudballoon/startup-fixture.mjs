// Exercise the production quiz through the rendered setup, loader and answer controls.
// The DOM double binds notices and observes startup by original names, so its page-logic probe requests the bundle before minification.
import { pageSettingsSource } from "../checks/tree.mjs";
import { readSiteBuild } from "../../../scripts/build/places.mjs";
import { copyFixtureFiles, ROOT } from "../../lib/roots.mjs";
import { after, before } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { renderListScript } from "../../../scripts/build/parts.mjs";
import { page as renderPage } from "../../../src/cloudballoon/pages/page.mjs";
import { copySourceFiles, makeTree, removeTrees } from "../checks/tree.mjs";
import { productPageBundle } from "../../../scripts/build/page-script.mjs";
import { browserScriptSourcePaths } from "../../../scripts/build/browser-bundle.mjs";
import { pool } from "./fixtures.mjs";
import { openQuizPage } from "./startup-page.mjs";

const APP = "src/cloudballoon";
const BUNDLER = "scripts/build/js.mjs";
export const gzip = (value) =>
	gzipSync(JSON.stringify(value)).toString("base64");
const html = renderPage();
const catalogueMarkup =
	/(<script type="application\/json" id="catalogue">)([^<]+)(<\/script>)/;
const { rows } = JSON.parse(html.match(catalogueMarkup)[2]);
const capacities = { compute: 82, storage: 40, cost: 18 };
export const questionWithReasons = "storage/000";
const parts = Object.fromEntries(
	rows
		.filter((id) => id !== "all")
		.map((id) => {
			const { questions } = pool(id, capacities[id] ?? 1);
			return [
				id,
				{
					id,
					areaName: { name: id, field: "fixture#area" },
					groups: {},
					services: {
						[id + "/s"]: {
							reportName: "Service",
							reportField: "fixture#service",
							name: "Service",
							href: "../cloudsoup/service.html",
							field: "fixture#service",
						},
					},
					questions: questions.map((question) => {
						const playable = {
							...question,
							kind: "which",
							ask: `Question about ${question.id}`,
						};
						if (question.id !== questionWithReasons) return playable;
						const reasons = [
							"The selected option only works in one zone.",
							"The unpicked option needs a public network.",
							"The right option reaches both zones.",
						];
						return {
							...playable,
							field: "fixture#question",
							rests_on: ["right"],
							thread: ["picked", "unpicked", "right"].map((pointer) => ({
								pointer,
								card: { area: id, service: "s" },
								pages: ["https://docs.aws.amazon.com/example.html"],
							})),
							choices: question.choices.map((choice, index) => ({
								...choice,
								statement: {
									text: reasons[index],
									pointer: ["picked", "unpicked", "right"][index],
								},
							})),
						};
					}),
				},
			];
		}),
);
export const areas = Object.fromEntries(
	Object.entries(parts).map(([id, part]) => [
		id,
		part.questions.map((question) => question.id),
	]),
);
export const reviewQuestion = areas.storage[0];
export const envelope = {
	fingerprint: "fixture",
	areaIds: gzip(areas),
	rows,
	reviewCases: { longstem: { id: reviewQuestion, area: "storage" } },
	review: { length: 1, misses: [] },
};
export const answerKey = "cloudballoon.answered.storage";
export let bundle;

before(() => {
	const manifest = readSiteBuild("cloudballoon");
	const paths = [
		BUNDLER,
		"scripts/build/review-addresses.mjs",
		"scripts/build/registered-queries.mjs",
		"scripts/build/page-script.mjs",
		"scripts/build/browser-bundle.mjs",
		"scripts/build/bundle-settings.mjs",
		APP + "/pages/config.mjs",
		APP + "/pages.json",
		APP + "/config/keyboard.json",
		"src/shared/config/keyboard.json",
		...browserScriptSourcePaths(ROOT, manifest.scripts),
	];
	const root = makeTree();
	copyFixtureFiles(root, paths);
	writeFileSync(
		join(root, APP, "pages/config.mjs"),
		pageSettingsSource(manifest),
	);
	copySourceFiles(root);
	symlinkSync(join(ROOT, "node_modules"), join(root, "node_modules"), "dir");
	const build = spawnSync(
		process.execPath,
		[join(root, BUNDLER), "cloudballoon"],
		{
			encoding: "utf8",
			env: { ...process.env, SITE_REVIEW_ADDRESSES: "1" },
		},
	);
	assert.equal(build.status, 0, build.stderr || build.stdout);
	assert.ok(readFileSync(join(root, "dist", manifest.scripts.out)).length);
	bundle = productPageBundle(
		root,
		"cloudballoon",
		manifest.scripts,
		{ ...process.env, SITE_REVIEW_ADDRESSES: "1" },
		{ minify: false },
	).text;
});
after(removeTrees);

export function madePage(
	search,
	{
		catalogue = JSON.stringify(envelope),
		delay = false,
		savedAnswers,
		storageQuestions = parts.storage.questions.length,
	} = {},
) {
	const compressed = Object.fromEntries(
		Object.entries(parts).map(([id, part]) => [
			id,
			gzip(
				id === "storage"
					? { ...part, questions: part.questions.slice(0, storageQuestions) }
					: part,
			),
		]),
	);
	return openQuizPage({
		search,
		bundle,
		savedAnswers,
		delay,
		html: html.replace(
			catalogueMarkup,
			(_, open, _value, close) => open + catalogue + close,
		),
		loadPart(file, window) {
			if (file === "parts.js")
				return renderListScript(
					Object.entries(compressed).map(([name, content]) => ({
						name,
						file: name + ".js",
						checksum: window.CTales.parts.checksumOf(content),
					})),
				);
			const name = file.slice(0, -3);
			return (
				"window.CTales.parts.register(" +
				JSON.stringify(name) +
				"," +
				JSON.stringify(compressed[name]) +
				");"
			);
		},
	});
}
