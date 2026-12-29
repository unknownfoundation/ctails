// The question card, its actions and clock, and the quiz opened at each registered address.
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import {
	parseHtml,
	listMarkupNodes,
} from "../../../../src/shared/build/html.mjs";
import { lengthChoices } from "../../../support/cloudballoon/startup-page.mjs";
import { resolveSourcePath } from "../../../../scripts/shared/testing/roots.mjs";
import {
	registerRenderPagesFixture,
	app,
	read,
	built,
	openBuiltQuiz,
} from "../../../fixtures/cloudballoon/render-pages-fixture.mjs";

const checkActive = ({ page, dialog }) => {
	const active = page.select(`#dialog-${dialog}`);
	assert.equal(active.open, true);
	if (!active.querySelector("[autofocus]"))
		assert.equal(page.document.activeElement, active.querySelector("h2"));
};

const prepareEqual = ({ page, params }) => {
	assert.equal(page.set.open, true);
	if (params.has("area"))
		assert.equal(page.set.dataset.area, params.get("area"));
	assert.equal(page.start.disabled, params.has("loading"));
	const labels = page.set
		.querySelectorAll(".set-fields [data-label]")
		.map((element) => element.getAttribute("data-label"));
	assert.equal(labels.filter((label) => label === "timer.toAnswer").length, 1);
	assert.equal(
		page.set
			.querySelectorAll(".set-fields p, .set-fields legend")
			.filter((element) => element.textContent.trim() === "Time to answer")
			.length,
		1,
	);
	assert.equal(
		typeof page.notice()?.retry === "function",
		params.get("loading") === "failed",
	);
	const short =
		params.get("area") === "cost" || params.get("questions-available") === "12";
	return { short };
};

const checkParamsHasTimeAssertEqual = ({ params, page }) => {
	if (params.has("question-time"))
		assert.equal(
			page.select("input[name=time]:checked").value,
			params.get("question-time"),
		);
};

const checkEqual = ({ world, screen, page }) => {
	assert.equal(world.dataset.state, screen);
	if (screen !== "home")
		assert.equal(
			page.select("#end").getAttribute("aria-labelledby"),
			`${screen}-heading`,
		);
};

const checkParamsHasSignalAssertEqual = ({
	params,
	question,
	screen,
	expected,
}) => {
	if (params.has("seconds-left"))
		assert.equal(
			question.querySelector(".timer").dataset.signal,
			params.get("seconds-left"),
		);
	if (screen === "two-answers")
		assert.equal(
			question.querySelectorAll('[aria-checked="true"]').length,
			params.get("answers-picked") === "1" ? 1 : 2,
		);
	if (expected !== "question") {
		assert.equal(question.querySelector(".answer").open, true);
		assert.equal(question.querySelector(".timer").hidden, true);
		assert.equal(question.querySelector(".question-result").hidden, false);
	}
	if (screen === "time-up") {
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
		assert.equal(right.at(-1).querySelector("[data-web-search]"), webSearch[0]);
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
				AMAZON_OPEN_SEARCH_SERVICE_REDSHIFT_PATTERN,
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
};

const MARK_TICK_CROSS_PATTERN = /mark-tick|mark-cross/;

const TIMER_NOT_DATA_SIGNAL_PATTERN =
	/\.timer:not\(\[data-signal="none"\]\) \.timer-label/;

const QUESTION_CHOICES_CURRENT_PATTERN = /\.(?:question|choices?|is-current)\b/;

const OVERFLOW_AUTO_SCROLL_HIDDEN_PATTERN =
	/overflow(?:-x|-y)?:\s*(?:auto|scroll|hidden|clip)/;

const AMAZON_OPEN_SEARCH_SERVICE_REDSHIFT_PATTERN =
	/Amazon OpenSearch Service and Amazon Redshift/;

registerRenderPagesFixture();

const classesOf = (node) => (node.attributes?.class ?? "").split(" ");

const withClass = (buildRoot, name) =>
	[...listMarkupNodes(buildRoot)].filter((node) =>
		classesOf(node).includes(name),
	);

const readQuizScreen = (params) => {
	if (params.has("script")) return "noscript";
	if (params.get("screen") === "report")
		return params.has("earlier-answers") ? "summit" : "end";
	return (
		params.get("example") ??
		params.get("state") ??
		params.get("screen") ??
		"home"
	);
};
const { states, animations } = readSourceRecord(
	read(resolveSourcePath(join(app, "page-registry.mjs"))),
);

it("each question card ends in one action row holding Confirm, then Next question, both hidden until their turn", () => {
	const cards = withClass(parseHtml(built("index.html")), "question");
	assert.equal(cards.length, 8);
	for (const card of cards) {
		const [article] = card.children.filter((node) => node.name === "article");
		const last = article.children.filter((node) => node.name).at(-1);
		assert.ok(
			classesOf(last).includes("question-actions"),
			`${card.attributes.id}: the card does not end in its action row`,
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
	assert.doesNotMatch(html, MARK_TICK_CROSS_PATTERN);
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
		const page = openBuiltQuiz(`?screen=question&state=${state}`);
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
	assert.doesNotMatch(built("cloudballoon.css"), TIMER_NOT_DATA_SIGNAL_PATTERN);
});

it("nothing scrolls or clips inside the quiz card: the page scrolls the verdict", () => {
	// every innermost rule of the sheet, those inside a media query too: its selector and its declarations
	const rules = [...built("cloudballoon.css").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.map(([, selector, body]) => ({ selector, body }))
		.filter(({ selector }) => QUESTION_CHOICES_CURRENT_PATTERN.test(selector));
	assert.ok(rules.length > 10, "the sheet holds the rules of the question");
	assert.deepEqual(
		rules
			.filter(({ body }) => OVERFLOW_AUTO_SCROLL_HIDDEN_PATTERN.test(body))
			.map(({ selector }) => selector),
		[],
	);
});

it("the action of a question follows its step: Confirm says how many picks are still to make, Next question comes with the verdict", async () => {
	const faceOf = (page, selector) =>
		page.select(`${selector} > span`).textContent.trim();
	const picking = openBuiltQuiz(
		"?screen=question&state=picked&example=two-answers&answers-picked=1",
	);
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
	const ready = openBuiltQuiz(
		"?screen=question&state=picked&example=two-answers",
	);
	await ready.ready;
	assert.equal(faceOf(ready, ".question.is-current .confirm-two"), "Confirm");
	const single = openBuiltQuiz("?screen=question");
	await single.ready;
	assert.equal(single.select(".question.is-current .confirm-two").hidden, true);
	assert.equal(single.select(".question.is-current .next").hidden, true);
	const answered = openBuiltQuiz("?screen=question&state=right");
	await answered.ready;
	assert.equal(
		answered.select(".question.is-current .confirm-two").hidden,
		true,
	);
	assert.equal(answered.select(".question.is-current .next").hidden, false);
});

for (const { state } of states) {
	it(`the built quiz opens ${state || "the plain address"}`, async () => {
		const page = openBuiltQuiz(state);
		await page.ready;
		assert.deepEqual(page.logged, []);
		const params = new URLSearchParams(state);
		const screen = readQuizScreen(params);
		const world = page.select(".world");
		if (screen === "noscript") {
			assert.equal(page.document.documentElement.className, "script-not-ready");
			assert.equal(
				page.document.querySelectorAll(".question .static-answer").length,
				8,
			);
			return;
		}
		const dialog = params.has("pause") ? "away" : params.get("dialog");
		if (dialog) {
			checkActive({ page, dialog });
		}
		if (screen === "setup") {
			const { short } = prepareEqual({ page, params });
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
			if (params.has("quiz-length"))
				assert.ok(
					chosen.some(
						([length, disabled, checked]) =>
							length === Number(params.get("quiz-length")) &&
							!disabled &&
							checked,
					),
				);
			checkParamsHasTimeAssertEqual({ params, page });
			return;
		}
		if (["home", "end", "summit"].includes(screen)) {
			checkEqual({ world, screen, page });
			return;
		}
		const expected =
			{ "time-up": "wrong", right: "right", wrong: "wrong" }[
				params.get("state")
			] ?? "question";
		assert.equal(world.dataset.state, expected);
		const question = page.select(".question.is-current");
		assert.ok(question.dataset.question);
		assert.ok(question.querySelector(".stem").textContent.trim());
		const { reviewCases } = JSON.parse(page.select("#catalogue").textContent);
		if (reviewCases[params.get("example")])
			assert.equal(
				question.dataset.question,
				reviewCases[params.get("example")].id,
			);
		if (params.has("question-number"))
			assert.match(
				question.querySelector(".counter").textContent,
				new RegExp(`^Question ${params.get("question-number")} of `),
			);
		if (params.has("quiz-length"))
			assert.equal(page.sittingLength, Number(params.get("quiz-length")));
		checkParamsHasSignalAssertEqual({ params, question, screen, expected });
	});
}

for (const { choice, state, press } of animations.filter(
	(animation) => animation.press,
)) {
	it(`the animation “${choice}” finds what it presses`, async () => {
		const page = openBuiltQuiz(state);
		await page.ready;
		const pressed = page.document.querySelectorAll(press);
		// The page double keeps a notice as its words, so its buttons are never drawn there.
		if (page.notice()) return assert.equal(page.notice().retry, undefined);
		assert.ok(pressed.length);
		assert.notEqual(pressed[0].disabled, true);
		assert.equal(pressed[0].closest("[hidden]"), null);
	});
}

for (const [choice, verdict] of [
	["right", "right"],
	["wrong", "wrong"],
	["report-opens", "end"],
]) {
	it(`the animation “${choice}” presses its way to ${verdict}`, async () => {
		const { state, press } = animations.find(
			(animation) => animation.choice === choice,
		);
		const page = openBuiltQuiz(state);
		await page.ready;
		await page.select(press).click();
		assert.equal(page.select(".world").dataset.state, verdict);
	});
}
