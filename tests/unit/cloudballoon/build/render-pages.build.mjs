// Build a scratch site with changed converted labels, words and review settings.
// Use page logic before minification for the DOM probe; delivery checks and browser runs prove the minified bytes.
import {
	findScriptAddress,
	readLogicalScriptAddress,
} from "../../../../scripts/shared/delivery/script-addresses.mjs";
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";
import {
	readSourceRecord,
	renderSourceRecord,
} from "../../../../src/shared/build/source-record.mjs";
import { REPOSITORY_LAYOUT } from "../../../../scripts/shared/config/repository-layout.mjs";
import { BALLOON_CATALOGUE } from "../../../../scripts/shared/config/balloon-catalogue.mjs";
import { PART_DELIVERY } from "../../../../scripts/shared/config/part-delivery.mjs";
import { BUNDLE_SETTINGS } from "../../../../scripts/shared/config/bundles.mjs";
import { before, after, it } from "node:test";
import assert from "node:assert/strict";
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildProductPageBundle } from "../../../../scripts/shared/browser-bundles/build-product-page-bundle.mjs";
import {
	readSiteBuild,
	SITE_REGISTRY_PATH,
} from "../../../../src/shared/build/places.mjs";
import { buildReviewEnvironment } from "../../../../src/shared/build/review-addresses.mjs";
import { checkBalloonCatalogue } from "../../../../scripts/shared/records/check-balloon-catalogue.mjs";
import { gunzipSync } from "node:zlib";
import {
	listParts,
	renderListScript,
} from "../../../../scripts/shared/delivery/write-parts.mjs";
import { resolveParts } from "../../../../src/shared/build/resolve-parts.mjs";
import {
	parseHtml,
	listMarkupNodes,
} from "../../../../src/shared/build/html.mjs";
import { builtDocument } from "../../../support/built-document.mjs";
import {
	lengthChoices,
	openArea,
	openQuizPage,
	playQuiz,
} from "../../../support/cloudballoon/startup-page.mjs";
import {
	copyFixtureFiles,
	copySourceTree,
	resolveSourcePath,
} from "../../../../scripts/shared/testing/roots.mjs";
import { buildSourceFileReader } from "../../../../src/shared/build/source-files.mjs";
import { runSite } from "../../../../scripts/shared/testing/fixtures/site-archive.mjs";
const root = fileURLToPath(new URL("../../../../", import.meta.url));
const site = "cloudballoon";
const app = join("src", site);
const scratch = buildTestScratch("balloon-pages-");
const page = join(scratch, "dist/cloudballoon");
const read = (path) => readFileSync(path, "utf8");
const built = (name) =>
	read(findScriptAddress(join(root, "dist/cloudballoon", name)));
const { scripts: mainScript } = readSiteBuild(
	site,
	root,
	REPOSITORY_LAYOUT.distributionFolder,
);
const bundle = buildProductPageBundle(root, site, {
	script: mainScript,
	buildOptions: {
		environment: buildReviewEnvironment(process.env, { reviewAddresses: true }),
		bundle: BUNDLE_SETTINGS,
		options: {
			minify: false,
		},
	},
}).text;
function build() {
	return runSite(scratch, "scripts/build/product/product.mjs", site);
}
function plant(t, file, edit) {
	const path = buildSourceFileReader(scratch).resolvePhysicalFile(file);
	const original = read(path);
	const value = readSourceRecord(original);
	edit(value);
	writeFileSync(
		path,
		path.endsWith(".mjs") ? renderSourceRecord(value) : JSON.stringify(value),
	);
	t.after(() => writeFileSync(path, original));
}
before(() => {
	cpSync(join(root, "scripts"), join(scratch, "scripts"), {
		recursive: true,
		verbatimSymlinks: true,
		filter: (source) => !source.endsWith("/dist"),
	});
	copyFixtureFiles(scratch, [
		"package.json",
		"LICENSE",
		"LICENSE-CONTENT",
		SITE_REGISTRY_PATH,
		"src/cloudforest/build/config.mjs",
		"src/cloudforest/consts/resource-addresses.mjs",
		"src/cloudsoup/build/config.mjs",
		"src/cloudsunset/build/config.mjs",
		"src/cloudsunset/consts/register-vocabulary.mjs",
	]);
	copySourceTree(scratch, [app, "src/shared", join("data", site)]);
});
after(() => rmSync(scratch, { recursive: true, force: true }));
function openBuiltQuiz(search, readBuilt = built, seed = 0) {
	const html = readBuilt("index.html");
	const nodes = [...listMarkupNodes(parseHtml(html))];
	const script = nodes.find(
		(node) =>
			node.name === "script" &&
			node.attributes.src &&
			readLogicalScriptAddress(node.attributes.src).endsWith("balloon.js"),
	);
	assert.ok(script, "the page loads its quiz bundle");
	assert.ok(
		readBuilt(script.attributes.src).length,
		"the page loads a built script",
	);

	return openQuizPage({
		search,
		html,
		bundle,
		seed,
		loadPart: (name) => readBuilt("parts/" + name),
	});
}
it("the home lists quiz names and starts play from its area rows", async () => {
	const page = openBuiltQuiz("");
	await page.ready;
	const panel = page.select("#home .panel");
	assert.deepEqual(
		panel.children.map((child) => child.className),
		["masthead-block masthead-large", "quizzes"],
	);
	const rows = page.document.querySelectorAll("#home .quiz-row");
	const nameOf = (row) => row.querySelector(".quiz-name").textContent.trim();
	assert.ok(
		rows.some(
			(row) => row.dataset.area === "all" && nameOf(row) === "All areas",
		),
	);
	assert.ok(
		rows.some((row) => row.dataset.area === "cost" && nameOf(row) === "Cost"),
	);
	for (const row of rows) {
		const face = row.firstElementChild;
		assert.deepEqual(
			face.children.map((child) => child.className),
			["quiz-icons", "quiz-text"],
		);
		assert.equal(face.firstElementChild.getAttribute("aria-hidden"), "true");
		assert.equal(nameOf(row), row.dataset.name, row.dataset.area);
		assert.match(
			row.querySelector(".quiz-count").textContent.trim(),
			/^\d+ questions?$/,
			row.dataset.area,
		);
	}
	assert.doesNotMatch(
		built("balloon.js"),
		/qz-left|question\.(?:left|allLeft|fullCount)\b/,
	);
	await openArea(page, "storage");
	await page.start.click();
	assert.match(
		page.select(".question.is-current .counter").textContent,
		/Question 1 of 20/,
	);
});
it("a topic without service artwork draws its letter tile", (t) => {
	plant(t, "data/cloudballoon/catalogue.json", (catalogue) => {
		catalogue.quizzes.find((quiz) => quiz.id === "cost").icons = [];
	});
	const run = build();
	assert.equal(run.status, 0, run.stderr);
	const page = builtDocument(
		read(join(scratch, "dist/cloudballoon", "index.html")),
	);
	const tile = page.querySelector(
		"#home .quiz-row[data-area=cost] .service-icon.letter-tile",
	);
	assert.ok(tile, "Cost has a frame for its fallback artwork");
	assert.deepEqual(
		tile.children.map((child) => child.localName),
		["svg"],
	);
	assert.equal(tile.querySelector("svg text").textContent, "C");
});
it("the Balloon page selection rule has no retired choice note", () => {
	const css = read(resolveSourcePath(join(app, "styles/page.css")));
	assert.doesNotMatch(css, /\.choice-note\b/);
});

it("setup selects two minutes by default and honours the other offered times", async () => {
	for (const [time, selected] of [
		["", "120"],
		["&time=30", "120"],
		["&time=60", "60"],
		["&time=180", "180"],
	]) {
		const page = openBuiltQuiz("?state=setup" + time);
		await page.ready;
		const times = page.document.querySelectorAll("input[name=time]");
		assert.deepEqual(
			times.map((input) => input.value),
			["60", "120", "180"],
		);
		assert.deepEqual(
			page.set
				.querySelectorAll(".time-choices .length-choice")
				.map((label) => label.textContent.trim()),
			["1 min", "2 min", "3 min"],
		);
		assert.equal(page.select("input[name=time]:checked").value, selected);
	}
});

it("the result ends in an action row, in either form, after the result content", async () => {
	const page = openBuiltQuiz("?state=end");
	await page.ready;
	const names = (row) =>
		row
			.querySelectorAll(".action-button")
			.map((button) => button.textContent.trim());
	const [ordinary] = page.document.querySelectorAll(
		".end-ordinary .question-actions",
	);
	assert.ok(ordinary, "the ordinary result holds the action row");
	assert.deepEqual(
		names(ordinary),
		["Retry missed", "Start new"],
		"the quiet actions first, the main action last",
	);
	assert.equal(
		ordinary.parentElement.children.at(-1),
		ordinary,
		"the row is the last thing of its form",
	);
	assert.match(ordinary.querySelector(".retry").className, /quiet-button/);
	assert.ok(ordinary.querySelector(".again").hasAttribute("data-page-main"));
	const [summit] = page.document.querySelectorAll(
		".end-summit .question-actions",
	);
	assert.deepEqual(names(summit), ["Other quizzes", "Start new"]);
	assert.match(
		summit.querySelector(".other-quizzes").className,
		/quiet-button/,
	);
	assert.ok(summit.querySelector(".again").hasAttribute("data-page-main"));
	assert.equal(
		page.document.querySelectorAll(".acts").length,
		0,
		"no second row of the same actions",
	);
	for (const form of page.document.querySelectorAll(
		".end-ordinary, .end-summit",
	)) {
		assert.deepEqual(form.querySelectorAll(".end-groups, .by-svc"), []);
	}
});

it("a quiz below the first offer shows the time choices without a question count", async () => {
	const page = openBuiltQuiz("?state=setup&area=cost");
	await page.ready;
	const counts = /\b\d+\s+questions?\b/i;
	const dialog = [...listMarkupNodes(parseHtml(built("index.html")))].find(
		(node) => node.attributes?.id === "dialog-set",
	);
	assert.ok(dialog);
	const setupWords = [...listMarkupNodes(dialog)]
		.filter((node) => node.type === "text")
		.map((node) => node.text)
		.join(" ");
	assert.doesNotMatch(setupWords, counts);
	assert.match(
		page
			.select("#home .quiz-row[data-area=cost] .quiz-count")
			.textContent.trim(),
		/^\d+ questions$/,
	);
	assert.equal(page.set.querySelector("fieldset.setup-length").hidden, true);
	assert.equal(page.set.querySelectorAll("input[name=time]").length, 3);
});

it("missed rows fold independently", async () => {
	const page = openBuiltQuiz("?state=end");
	await page.ready;
	const rows = page.select(".missed").querySelectorAll("details");
	assert.ok(rows.length >= 2, "the result needs at least two misses");
	assert.ok(
		rows.every((row) => !row.hasAttribute("open")),
		"missed rows start folded",
	);
	const groups = rows.map((row) => row.getAttribute("name")).filter(Boolean);
	assert.equal(
		new Set(groups).size,
		groups.length,
		"missed rows do not share a native disclosure group",
	);
});

it("the shipped quiz rejects a missing Start control", async () => {
	const withoutStart = (name) =>
		name === "index.html"
			? built(name).replace('data-do="start"', 'data-do="missing-start"')
			: built(name);
	await assert.rejects(
		openBuiltQuiz("?state=setup", withoutStart).ready,
		/addEventListener/,
	);
});

it("the shipped reading marks each displayed explanation and both source chips", () => {
	const questions = [...listMarkupNodes(parseHtml(built("index.html")))].filter(
		(node) => node.attributes?.class === "question",
	);
	assert.equal(questions.length, 8);
	for (const question of questions) {
		const nodes = [...listMarkupNodes(question)];
		const facts = nodes.filter((node) => node.attributes?.["data-explanation"]);
		assert.ok(facts.length > 0);
		assert.ok(
			facts.some(
				(fact) =>
					[...listMarkupNodes(fact)].filter(
						(node) => node.attributes?.class === "source-link",
					).length === 2,
			),
			"the right answer carries both chips",
		);
		for (const fact of facts) {
			const links = [...listMarkupNodes(fact)].filter(
				(node) => node.attributes?.class === "source-link",
			);
			assert.ok(links.length <= 2);
			// a source opens with noopener; web search also names no referring page
			assert.ok(
				links.every(
					({ attributes }) =>
						attributes.target === "_blank" &&
						attributes.rel ===
							(Object.hasOwn(attributes, "data-web-search")
								? "noopener noreferrer"
								: "noopener") &&
						attributes["data-stands-on"] &&
						attributes["data-field-aria"],
				),
			);
		}
	}
});
const classesOf = (node) => (node.attributes?.class ?? "").split(" ");
const withClass = (root, name) =>
	[...listMarkupNodes(root)].filter((node) => classesOf(node).includes(name));

it("each question card ends in one action row holding Confirm, then Next question, both hidden until their turn", () => {
	const cards = withClass(parseHtml(built("index.html")), "question");
	assert.equal(cards.length, 8);
	for (const card of cards) {
		const [article] = card.children.filter((node) => node.name === "article");
		const last = article.children.filter((node) => node.name).at(-1);
		assert.ok(
			classesOf(last).includes("question-actions"),
			card.attributes.id + ": the card does not end in its action row",
		);
		assert.deepEqual(
			last.children
				.filter((node) => node.name)
				.map((node) =>
					classesOf(node).filter((name) => name !== "action-button"),
				),
			[["confirm-two"], ["next"]],
		);
		assert.ok(
			last.children
				.filter((node) => node.name)
				.every((node) => Object.hasOwn(node.attributes, "hidden")),
			card.attributes.id,
		);
	}
});

it("the verdict heading and basket have no verdict glyph, and the choices carry the two verdict signs", () => {
	const html = built("index.html");
	const tree = parseHtml(html);
	for (const name of ["vmark", "scene-mark", "verdict-mark"])
		assert.deepEqual(withClass(tree, name), [], name);
	assert.doesNotMatch(html, /mark-tick|mark-cross/);
	const obsoleteStyles =
		built("cloudballoon.css").match(
			/\.(?:vmark|scene-mark)\b|--verdict-ring\b/g,
		) ?? [];
	assert.deepEqual(
		obsoleteStyles,
		[],
		"the shipped styles contain no retired verdict decorations",
	);
	const signs = withClass(tree, "choice-sign");
	assert.equal(signs.length, withClass(tree, "choice").length);
	assert.ok(signs.length > 0);
	for (const sign of signs) {
		assert.ok(classesOf(sign.parent).includes("choice-mark"));
		assert.deepEqual(
			sign.children
				.filter((node) => node.name === "use")
				.map((node) => node.attributes.href),
			["#choice-right", "#choice-wrong"],
		);
	}
	for (const heading of withClass(tree, "verdict-say")) {
		assert.deepEqual(
			heading.children.filter((node) => node.name).map((node) => node.name),
			["b"],
			"only its words stand in the heading",
		);
	}
});

for (const [state, score, rowState, name] of [
	["right", "2 right", "right", "Right"],
	["wrong", "1 right", "wrong", "Wrong"],
]) {
	it(`shows ${score} and names the ${state} pick as ${name}`, async () => {
		const page = openBuiltQuiz("?state=" + state);
		await page.ready;
		assert.equal(
			page.select(".question.is-current .question-right").textContent.trim(),
			score,
		);
		assert.equal(page.select(".flag-number").textContent.trim(), score);
		const pick = page.select(
			`.question.is-current .choice[data-state="${rowState}"]`,
		);
		assert.equal(pick.querySelector(".choice-note"), null);
		assert.equal(
			pick.children
				.find((child) => child.className === "visually-hidden")
				.textContent.trim(),
			name,
		);
	});
}

it("the clock shows its label and its figure and nothing else beside them: no sentence of the seconds left, no dots", () => {
	const html = built("index.html");
	const [timer] = withClass(parseHtml(html), "timer");
	const [top] = withClass(timer, "timer-top");
	assert.deepEqual(
		top.children.filter((node) => node.name).map((node) => classesOf(node)[0]),
		["timer-label", "timer-figure"],
	);
	assert.deepEqual(withClass(parseHtml(html), "pips"), []);
	assert.doesNotMatch(
		built("cloudballoon.css"),
		/\.timer:not\(\[data-signal="none"\]\) \.timer-label/,
	);
});

it("nothing scrolls or clips inside the quiz card: the page scrolls the verdict", () => {
	// every innermost rule of the sheet, those inside a media query too: its selector and its declarations
	const rules = [...built("cloudballoon.css").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.map(([, selector, body]) => ({ selector, body }))
		.filter(({ selector }) =>
			/\.(?:question|choices?|is-current)\b/.test(selector),
		);
	assert.ok(rules.length > 10, "the sheet holds the rules of the question");
	assert.deepEqual(
		rules
			.filter(({ body }) =>
				/overflow(?:-x|-y)?:\s*(?:auto|scroll|hidden|clip)/.test(body),
			)
			.map(({ selector }) => selector),
		[],
	);
});

it("the action of a question follows its step: Confirm says how many picks are still to make, Next question comes with the verdict", async () => {
	const faceOf = (page, selector) =>
		page.select(selector + " > span").textContent.trim();
	const picking = openBuiltQuiz("?state=picktwo&picked=1");
	await picking.ready;
	assert.equal(
		picking.select(".question.is-current .confirm-two").hidden,
		false,
	);
	assert.equal(
		faceOf(picking, ".question.is-current .confirm-two"),
		"Pick 1 more to confirm",
	);
	assert.equal(picking.select(".question.is-current .next").hidden, true);
	await picking
		.select('.question.is-current .choice[aria-checked="true"]')
		.click();
	assert.equal(
		faceOf(picking, ".question.is-current .confirm-two"),
		"Pick 2 more to confirm",
	);
	const ready = openBuiltQuiz("?state=picktwo");
	await ready.ready;
	assert.equal(faceOf(ready, ".question.is-current .confirm-two"), "Confirm");
	const single = openBuiltQuiz("?state=question");
	await single.ready;
	assert.equal(single.select(".question.is-current .confirm-two").hidden, true);
	assert.equal(single.select(".question.is-current .next").hidden, true);
	const answered = openBuiltQuiz("?state=right");
	await answered.ready;
	assert.equal(
		answered.select(".question.is-current .confirm-two").hidden,
		true,
	);
	assert.equal(answered.select(".question.is-current .next").hidden, false);
});
const verdictState = {
	evidence: "wrong",
	"paired-evidence": "right",
	"paired-services": "right",
	statements: "wrong",
	sources: "right",
	late: "wrong",
	wrong140: "wrong",
};
const { states } = readSourceRecord(
	read(resolveSourcePath(join(app, "page-registry.mjs"))),
);
for (const { state } of states) {
	it(`the built quiz opens ${state || "the plain address"}`, async () => {
		const page = openBuiltQuiz(state);
		await page.ready;
		assert.deepEqual(page.logged, []);
		const params = new URLSearchParams(state);
		const screen = params.get("state") ?? "home";
		const world = page.select(".world");
		if (screen === "noscript") {
			assert.equal(page.document.documentElement.className, "script-not-ready");
			assert.equal(
				page.document.querySelectorAll(".question .static-answer").length,
				8,
			);
			return;
		}
		const dialog = params.get("dialog");
		if (dialog) {
			const active = page.select("#dialog-" + dialog);
			assert.equal(active.open, true);
			if (!active.querySelector("[autofocus]"))
				assert.equal(page.document.activeElement, active.querySelector("h2"));
		}
		if (screen === "setup") {
			assert.equal(page.set.open, true);
			if (params.has("area"))
				assert.equal(page.set.dataset.area, params.get("area"));
			assert.equal(page.start.disabled, params.has("load"));
			const labels = page.set
				.querySelectorAll(".set-fields [data-label]")
				.map((element) => element.getAttribute("data-label"));
			assert.equal(
				labels.filter((label) => label === "timer.toAnswer").length,
				1,
			);
			assert.equal(
				page.set
					.querySelectorAll(".set-fields p, .set-fields legend")
					.filter((element) => element.textContent.trim() === "Time to answer")
					.length,
				1,
			);
			assert.equal(
				typeof page.notice()?.retry === "function",
				params.get("load") === "failed",
			);
			const short =
				params.get("area") === "cost" || params.get("steps") === "12";
			if (short) {
				assert.equal(page.select("fieldset.setup-length").hidden, true);
				assert.equal(
					page.document.querySelectorAll("input[name=len]").length,
					0,
				);
				assert.equal(page.select(".set-pool-length"), null);
				return;
			}
			const chosen = lengthChoices(page);
			assert.deepEqual(
				chosen.map(([length]) => length),
				[20, 40, 60],
			);
			if (params.has("length"))
				assert.ok(
					chosen.some(
						([length, disabled, checked]) =>
							length === Number(params.get("length")) && !disabled && checked,
					),
				);
			if (params.has("time"))
				assert.equal(
					page.select("input[name=time]:checked").value,
					params.get("time"),
				);
			return;
		}
		if (["home", "end", "summit"].includes(screen)) {
			assert.equal(world.dataset.state, screen);
			if (screen !== "home")
				assert.equal(
					page.select("#end").getAttribute("aria-labelledby"),
					screen + "-heading",
				);
			return;
		}
		const expected =
			verdictState[screen] ??
			(["right", "wrong"].includes(screen) ? screen : "question");
		assert.equal(world.dataset.state, expected);
		const question = page.select(".question.is-current");
		assert.ok(question.dataset.question);
		assert.ok(question.querySelector(".stem").textContent.trim());
		const { reviewCases } = JSON.parse(page.select("#catalogue").textContent);
		if (reviewCases[screen])
			assert.equal(question.dataset.question, reviewCases[screen].id);
		if (params.has("q"))
			assert.match(
				question.querySelector(".counter").textContent,
				new RegExp("^Question " + params.get("q") + " of "),
			);
		if (params.has("steps"))
			assert.equal(page.sittingLength, Number(params.get("steps")));
		if (params.has("signal"))
			assert.equal(
				question.querySelector(".timer").dataset.signal,
				params.get("signal"),
			);
		if (screen === "picktwo")
			assert.equal(
				question.querySelectorAll('[aria-checked="true"]').length,
				params.get("picked") === "1" ? 1 : 2,
			);
		if (expected !== "question") {
			assert.equal(question.querySelector(".answer").open, true);
			assert.equal(question.querySelector(".timer").hidden, true);
			assert.equal(question.querySelector(".question-result").hidden, false);
		}
		if (screen === "late") {
			assert.equal(
				question.querySelector(".verdict-late").textContent.trim(),
				"Time is up.",
			);
		}
		if (expected !== "question") {
			const explanations = question.querySelectorAll("[data-explanation]");
			assert.ok(explanations.length);
			assert.equal(question.querySelector(".verdict-explanation"), null);
			assert.equal(
				explanations.length,
				question.querySelectorAll(".choice").length,
			);
			assert.ok(
				explanations.every((explanation) =>
					explanation.querySelector(".choice-say")?.textContent.trim(),
				),
			);
			const ofRightAnswer = (explanation) =>
				["right", "answer"].includes(
					explanation.parentElement.querySelector(".choice")?.dataset.state,
				);
			const right = explanations.filter(ofRightAnswer);
			const webSearch = question.querySelectorAll("[data-web-search]");
			assert.equal(webSearch.length, 1);
			assert.equal(
				webSearch[0].parentElement.querySelectorAll("a").at(-1),
				webSearch[0],
			);
			assert.equal(
				right.at(-1).querySelector("[data-web-search]"),
				webSearch[0],
			);
			assert.equal(webSearch[0].getAttribute("target"), "_blank");
			assert.equal(webSearch[0].getAttribute("rel"), "noopener noreferrer");
			for (const explanation of explanations) {
				const links = explanation
					.querySelectorAll(".source-link")
					.filter((link) => link.getAttribute("data-web-search") === null);
				assert.ok(links.length <= 2);
				assert.ok(
					links.every(
						(link) =>
							link.getAttribute("data-stands-on") &&
							link.getAttribute("data-field-aria"),
					),
				);
			}
			if (screen === "paired-services") {
				assert.deepEqual(
					right.map((element) => element.querySelector("a").textContent.trim()),
					["Amazon OpenSearch Service", "Amazon Redshift"],
				);
				assert.match(
					new URL(webSearch[0].getAttribute("href")).searchParams.get("q"),
					/Amazon OpenSearch Service and Amazon Redshift/,
				);
			}
			if (screen === "paired-evidence") {
				assert.equal(right.length, 2);
				const sources = right
					.flatMap((element) => element.querySelectorAll(".source-link"))
					.filter((link) => link.getAttribute("data-web-search") === null);
				assert.deepEqual(
					sources.map((link) => link.textContent.trim()),
					["Cloud Soup", "AWS page", "Cloud Soup", "AWS page"],
				);
			}
		}
	});
}

it("supplied label forms reach static markup and script words, and missing labels keep their locale", (t) => {
	plant(t, "data/cloudballoon/catalogue.json", (data) => {
		data.labels.push({
			field: "cloudballoon/labels.json#labels[" + data.labels.length + "]",
			key: "next-question",
			text: "Go on together",
			text_for_one: "Go on",
		});
	});
	const run = build();
	assert.equal(run.status, 0, run.stderr);
	const html = read(join(page, "index.html"));
	const words = JSON.parse(html.match(/id="script-words">([^<]+)</)[1]);
	assert.deepEqual(words["question.next"], {
		one: "Go on",
		many: "Go on together",
	});
	assert.equal(words["question.toEnd"], "See where you are");
	assert.ok(!Object.hasOwn(words, "next-question"));
	assert.match(
		html,
		/class="action-button next" disabled hidden><span[^>]*>Go on<\/span>/,
	);
});

it("an unmapped label stops the build with the unknown key in the generated quiz catalogue", (t) => {
	plant(t, "data/cloudballoon/catalogue.json", (data) => {
		data.labels.push({
			field: "cloudballoon/labels.json#labels[" + data.labels.length + "]",
			key: "unmapped-label",
			text: "Extra",
			text_for_one: null,
		});
	});
	const run = build();
	assert.equal(run.status, 1);
	assert.match(run.stderr, /unmapped-label/);
});

it("the static quiz follows the translated order and punctuation of its phrases", (t) => {
	const change = (file, words) =>
		plant(t, app + "/locales/" + file + ".mjs", (data) =>
			Object.assign(data, words),
		);
	change("question", {
		counter: "{m} cards / {n}",
		progress: "{score}{mark}{counter}",
		mark: " ~ ",
	});
	change("home", {
		listNext: "{first} & {next}",
		listLast: "{next} OR {first}",
	});
	change("answer", { line: "{answers} = {label}" });
	change("pick", { withStatement: "{statement} BEFORE {choice}" });
	change("site", { masthead: "{product} ~ {cloud}" });
	const emptyAreas = new Set([
		"machine-learning",
		"generative-ai",
		"migration",
		"cost",
		"business-applications",
	]);
	plant(t, "data/cloudballoon/catalogue.json", (catalogue) => {
		catalogue.quizzes = catalogue.quizzes.filter(
			(row) => !emptyAreas.has(row.id),
		);
	});
	const run = build();
	assert.equal(run.status, 0, run.stderr);
	const html = read(join(page, "index.html"));
	const visible = html.replace(/<[^>]+>/g, "");
	assert.match(visible, /0 right ~ 8 cards \/ 1/);
	assert.match(
		visible,
		/Business applications OR Machine learning &amp; Generative AI &amp; Migration &amp; Cost/,
	);
	assert.match(visible, / = Answer/);
	assert.match(visible, / BEFORE S3 Standard/);
	assert.match(visible, /Balloon ~ Cloud/);
	assert.match(
		html,
		/class="foot-maker"[^>]*>[\s\S]*?data-label="link.wordJoiner">[^<]+<\/span><svg class="foot-out"/,
	);
	const words = JSON.parse(html.match(/id="script-words">([^<]+)</)[1]);
	for (const key of [
		"pick.withStatement",
		"pick.sentenceWithStatement",
		"timer.clock",
	]) {
		assert.equal(typeof words[key], "string", key);
	}
});

it("a multi-answer list follows its own format inside the translated answer line", async (t) => {
	plant(t, app + "/locales/answer.mjs", (words) => {
		words.list = "{next} / {first}";
		words.line = "{answers} = {label}";
	});
	const source = (path) =>
		pathToFileURL(buildSourceFileReader(scratch).locate(join(app, path))).href;
	const { reviewQuestions: QUESTIONS } = await import(
		source("build/content/read-catalogue.mjs")
	);
	const { renderReadingQuestion } = await import(
		source("build/templates/feature-markup.mjs")
	);
	const item = structuredClone(QUESTIONS[0]);
	item.choices.forEach((choice, index) => {
		choice.is_right = true;
		choice.text = "Item " + (index + 1);
	});
	const line = renderReadingQuestion(item, 0).match(
		/<p class="static-answer"[^>]*>(.*?)<\/p>/s,
	)[1];
	assert.ok(item.choices.length >= 2);
	assert.equal(
		line.replace(/<[^>]+>/g, ""),
		item.choices
			.map((choice) => choice.text)
			.reverse()
			.join(" / ") + " = Answer",
	);
});

it("the static report and the live catalogue use the length and misses of the same review fixture", (t) => {
	plant(t, app + "/features/quiz/config/review.mjs", (review) => {
		review.lengthCount = 5;
		review.missPositionsIndex = [0];
	});
	const run = build();
	assert.equal(run.status, 0, run.stderr);
	const html = read(join(page, "index.html"));
	assert.equal((html.match(/class="question" id="question-/g) ?? []).length, 5);
	assert.equal((html.match(/class="is-missed"/g) ?? []).length, 1);
	const catalogue = JSON.parse(html.match(/id="catalogue">([^<]+)</)[1]);
	assert.equal(catalogue.review.length, 5);
	assert.deepEqual(catalogue.review.misses, [0]);
});

for (const fixtureCount of [1, 5, 19, 20, 21, 60]) {
	it(`offers a pool of ${fixtureCount} in its own row and in All areas`, async (t) => {
		plant(t, "data/cloudballoon/areas/cost.json", (area) => {
			const example = area.questions[0];
			area.questions = Array.from({ length: fixtureCount }, (_, index) => ({
				...example,
				id: "fixture-" + index,
			}));
		});
		const run = build();
		assert.equal(run.status, 0, run.stderr);
		const html = read(join(page, "index.html"));
		const catalogue = JSON.parse(html.match(/id="catalogue">([^<]+)</)[1]);
		const areas = JSON.parse(
			gunzipSync(Buffer.from(catalogue.areaIds, "base64")),
		);
		assert.deepEqual(
			areas.cost,
			Array.from({ length: fixtureCount }, (_, index) => "fixture-" + index),
		);
		assert.match(html, /<button[^>]+ data-area="cost"[^>]+>/);
		assert.ok(catalogue.rows.includes("cost"));
		assert.ok(catalogue.rows.includes("all"));
		const manifest = readSiteBuild(
			site,
			scratch,
			REPOSITORY_LAYOUT.distributionFolder,
		);
		const parts = listParts({
			delivery: PART_DELIVERY,
			budgets: { default: 512000, sites: {} },
			parts: resolveParts(
				scratch,
				manifest.parts,
				REPOSITORY_LAYOUT.distributionFolder,
			),
			read: (path) =>
				read(
					findScriptAddress(
						buildSourceFileReader(scratch).resolvePhysicalFile(path),
					),
				),
		});
		assert.deepEqual(parts.problems, []);
		const scratchBuilt = (name) =>
			readLogicalScriptAddress(name) === "balloon.js"
				? built(readLogicalScriptAddress(name))
				: readLogicalScriptAddress(name) === "parts/parts.js"
					? renderListScript(parts.list)
					: read(join(page, name));
		const single = openBuiltQuiz(
			"?state=setup&area=cost&length=60",
			scratchBuilt,
		);
		await single.ready;
		const eligible = [20, 40, 60].filter((length) => length <= fixtureCount);
		const expected = eligible.at(-1) ?? fixtureCount;
		if (fixtureCount < 20) {
			assert.equal(single.select("fieldset.setup-length").hidden, true);
			assert.equal(single.select(".set-pool-length"), null);
		} else {
			assert.deepEqual(
				lengthChoices(single),
				[20, 40, 60].map((length) => [
					length,
					length > fixtureCount,
					length === expected,
				]),
			);
		}
		const dealt = await playQuiz(single, expected);
		assert.equal(new Set(dealt).size, expected);
		assert.ok(dealt.every((id) => areas.cost.includes(id)));
		const mixed = openBuiltQuiz(
			"?state=setup&area=all&length=60",
			scratchBuilt,
			4,
		);
		await mixed.ready;
		assert.ok(
			(await playQuiz(mixed, 60)).some((id) => areas.cost.includes(id)),
			`All areas dealt a question from the pool of ${fixtureCount}`,
		);
	});
}

it("the catalogue check requires an area with one question group in the ordinary quiz rows", (t) => {
	plant(t, "data/cloudballoon/catalogue.json", (data) => {
		const only = data.groups.find((group) => group.area === "cost");
		data.groups = data.groups.filter(
			(group) => group.area !== "cost" || group.id === only.id,
		);
	});
	plant(t, "data/cloudballoon/areas/cost.json", (area) => {
		const group = area.questions[0].group;
		area.questions = area.questions.filter(
			(question) => question.group === group,
		);
	});
	const run = build();
	assert.equal(run.status, 0, run.stderr);
	const builtPage = join(page, "index.html");
	assert.ok(
		checkBalloonCatalogue(scratch, join(scratch, app), {
			page: builtPage,
			settings: BALLOON_CATALOGUE,
		}).questions > 0,
	);
	const html = read(builtPage);
	const missing = html.replace(/("rows":\[[^\]]*)[,]"cost"/, "$1");
	assert.notEqual(missing, html);
	writeFileSync(builtPage, missing);
	assert.throws(
		() =>
			checkBalloonCatalogue(scratch, join(scratch, app), {
				page: builtPage,
				settings: BALLOON_CATALOGUE,
			}),
		/public rows differ from qualifying areas/,
	);
});
