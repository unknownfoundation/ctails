// Exercise the production quiz through the rendered setup, loader and answer controls.
// The DOM double binds notices and observes startup by original names, so its page-logic probe requests the bundle before minification.
import { readBarMarkup } from "../../../src/shared/build/render-bar.mjs";
import { buildFootPresentation } from "../../../src/shared/build/foot.mjs";
import { PAGE_ASSETS } from "../../../scripts/build/render-pages/settings.mjs";
import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import {
	buildPageSettingsSource,
	writeSourceFiles,
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import {
	copyFixtureFiles,
	ROOT,
} from "../../../scripts/shared/testing/roots.mjs";
import { after, before } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { renderListScript } from "../../../scripts/shared/delivery/write-parts.mjs";
import { readMastheadLogo } from "../../../src/cloudballoon/build/content/drawings.mjs";
import { renderQuizPage as renderPage } from "../../../src/cloudballoon/build/templates/page.mjs";
import { buildProductPageBundle } from "../../../scripts/shared/browser-bundles/build-product-page-bundle.mjs";
import { buildBrowserBundle } from "../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { listBrowserScriptSourcePaths } from "../../../scripts/shared/browser-bundles/list-browser-modules.mjs";
import { pool } from "./quiz-fixtures.mjs";
import { openQuizPage } from "../../support/cloudballoon/startup-page.mjs";

const APP = "src/cloudballoon";

const BUNDLER = "scripts/build/browser-scripts.mjs";

export const gzip = (value) =>
	gzipSync(JSON.stringify(value)).toString("base64");

const html = renderPage(undefined, readMastheadLogo(PAGE_ASSETS.logos), {
	environment: { SITE_STATE_ADDRESSES_ENABLED: "1" },
	bar: readBarMarkup("cloudballoon", PAGE_ASSETS.bar),
	foot: buildFootPresentation({ templatePath: PAGE_ASSETS.foot }),
});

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
						[`${id}/s`]: {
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

const reviewQuestion = areas.storage[0];

export const envelope = {
	fingerprint: "fixture",
	areaIds: gzip(areas),
	rows,
	reviewCases: {
		"longest-two-answer-question": { id: reviewQuestion, area: "storage" },
	},
	review: { length: 1, misses: [] },
};

export const answerKey = "cloudballoon.answered.storage";

let bundle;

let buildSetupBundle;

before(() => {
	const manifest = readSiteBuild(
		"cloudballoon",
		undefined,
		REPOSITORY_LAYOUT.distributionFolder,
	);
	const paths = [
		BUNDLER,
		"src/shared/build/review-addresses.mjs",
		"src/shared/build/read-registered-queries.mjs",
		"src/shared/is-record.mjs",
		"scripts/shared/browser-bundles/build-product-page-bundle.mjs",
		"scripts/shared/browser-bundles/build-browser-bundle.mjs",
		"scripts/shared/browser-bundles/list-browser-modules.mjs",
		"scripts/shared/config/bundles.mjs",
		`${APP}/build/config.mjs`,
		`${APP}/page-registry.mjs`,
		`${APP}/parameters.mjs`,
		`${APP}/config/keyboard.mjs`,
		"src/shared/config/keyboard.mjs",
		...listBrowserScriptSourcePaths(ROOT, manifest.scripts),
	];
	const root = buildCheckFixtureTree();
	copyFixtureFiles(root, paths);
	writeFileSync(
		join(root, APP, "build/config.mjs"),
		buildPageSettingsSource(manifest),
	);
	writeSourceFiles(root);
	symlinkSync(join(ROOT, "node_modules"), join(root, "node_modules"), "dir");
	const build = spawnSync(
		process.execPath,
		[join(root, BUNDLER), "cloudballoon"],
		{
			encoding: "utf8",
			env: { ...process.env, SITE_STATE_ADDRESSES_ENABLED: "1" },
		},
	);
	assert.equal(build.status, 0, build.stderr || build.stdout);
	assert.ok(readFileSync(join(root, "dist", manifest.scripts.out)).length);
	const options = {
		script: manifest.scripts,
		buildOptions: {
			environment: { ...process.env, SITE_STATE_ADDRESSES_ENABLED: "1" },
			bundle: BUNDLE_SETTINGS,
			options: { minify: false },
		},
	};
	bundle = buildProductPageBundle(root, "cloudballoon", options).text;
	buildSetupBundle = () =>
		buildProductPageBundle(root, "cloudballoon", {
			...options,
			bundleScript: (buildRoot, request, settings) =>
				buildBrowserBundle(
					buildRoot,
					{
						...request,
						contents: `
						import { applyQuizSetRequest, stopSetupRequests } from "./src/cloudballoon/features/quiz/managers/quiz-setup.mjs";
						import { readActiveQuizParts } from "./src/cloudballoon/features/quiz/managers/sitting-state.mjs";
						globalThis.setup = { applyQuizSetRequest, stopSetupRequests, readActiveQuizParts };
						${request.contents}
					`,
					},
					settings,
				),
		}).text;
});

after(stopFixtureTrees);

export const madePage = (
	search,
	{
		quizRows,
		catalogue = JSON.stringify({
			...envelope,
			rows: quizRows ?? envelope.rows,
		}),
		savedAnswers,
		storageQuestions = parts.storage.questions.length,
		prepareQuestion = (question) => question,
		observeSetup = false,
	} = {},
) => {
	const compressed = Object.fromEntries(
		Object.entries(parts).map(([id, part]) => [
			id,
			gzip({
				...part,
				questions: (id === "storage"
					? part.questions.slice(0, storageQuestions)
					: part.questions
				).map(prepareQuestion),
			}),
		]),
	);
	return openQuizPage({
		search,
		bundle: observeSetup ? buildSetupBundle() : bundle,
		savedAnswers,
		quizRows,
		html: html
			.replace('data-part-list=""', 'data-part-list="parts/parts.js"')
			.replace(
				catalogueMarkup,
				(_, ...[open, _value, close]) => open + catalogue + close,
			),
		loadPart(file) {
			if (file === "parts.js")
				return renderListScript(
					Object.entries(compressed).map(([matchedName, content]) => ({
						name: matchedName,
						file: `${matchedName}.js`,
						checksum: process
							.getBuiltinModule("node:crypto")
							.createHash("sha256")
							.update(JSON.stringify(content), "utf8")
							.digest("hex"),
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
};
