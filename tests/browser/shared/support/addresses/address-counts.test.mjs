// The address judgement refuses output that hides an unmeasured address, a doubled result, a count nobody observed or a record that is not the child's own.
import assert from "node:assert/strict";
import { it } from "node:test";
import { checkAddressObservations } from "./address-counts.mjs";
import { formatAddressObservation } from "./plan.mjs";

const PHONE = { width: 360, height: 740 };
const DESKTOP = { width: 1440, height: 900 };
const SOUP_VIEW = {
	product: "cloudsoup",
	address: "cloudsoup/index.html",
	action: "registered view",
	kind: "view",
};
const phoneView = { ...SOUP_VIEW, ...PHONE };
const desktopView = { ...SOUP_VIEW, ...DESKTOP };
const quizCase = {
	product: "cloudballoon",
	address: "cloudballoon/index.html",
	action: "play a quiz",
	kind: "case",
	...PHONE,
};
const identityOf = ({ product, address, width, height, action }) =>
	JSON.stringify([product, address, width, height, action]);

const planOf = (observations, counts = {}) => ({
	scope: "cloudsoup",
	observations,
	selected: 1,
	views: observations.filter(({ kind }) => kind === "view").length,
	forest: 0,
	balloon: observations.filter(({ product }) => product === "cloudballoon")
		.length,
	skips: [],
	...counts,
});

const totalsOf = (plan, counts = {}) => ({
	"addresses selected": plan.selected,
	"views checked": plan.views,
	"views measured": plan.views,
	"Forest cases checked": plan.forest,
	"Balloon cases checked": plan.balloon,
	skipped: plan.skips.length,
	...counts,
});

const reported = (status, observation, extra) =>
	formatAddressObservation(status, observation, extra);

const lawfulLines = (observations) =>
	observations.flatMap((observation) => [
		reported("planned", observation),
		reported("measured", observation),
	]);

const judge = (lines, plan, { exit = 0, totals = totalsOf(plan) } = {}) => {
	const problems = [];
	checkAddressObservations(lines, plan, { exit, totals, problems });
	return problems;
};

it("accepts a child that planned and measured every observation and counted them as planned", () => {
	const plan = planOf([phoneView, desktopView, quizCase]);

	assert.deepEqual(judge(lawfulLines(plan.observations), plan), []);
});

it("refuses a clean exit that reports selected addresses but omits every visit", () => {
	const plan = planOf([phoneView, desktopView]);
	const problems = judge([], plan, {
		totals: totalsOf(plan, { "views checked": 0, "views measured": 0 }),
	});

	for (const observation of plan.observations) {
		const identity = identityOf(observation);

		assert.ok(
			problems.includes(`missing planned observation ${identity}`),
			problems.join("\n"),
		);
		assert.ok(
			problems.includes(`missing result for planned observation ${identity}`),
			problems.join("\n"),
		);
	}
	assert.ok(
		problems.some((problem) =>
			problem.includes("2 views planned, 0 checked, 0 measured"),
		),
		problems.join("\n"),
	);
});

it("refuses two different terminal outcomes for the same observation", () => {
	const plan = planOf([phoneView, desktopView]);
	const lines = [
		...lawfulLines(plan.observations),
		reported("missing", phoneView),
	];
	const problems = judge(lines, plan, { exit: 1 });

	assert.deepEqual(
		problems.filter((problem) => problem.startsWith("conflicting")),
		[`conflicting observation results for ${identityOf(phoneView)}`],
	);
});

it("refuses a clean exit when a planned address failed to measure", () => {
	const plan = planOf([phoneView, desktopView]);
	const lines = [
		reported("planned", phoneView),
		reported("missing", phoneView),
		reported("planned", desktopView),
		reported("measured", desktopView),
	];
	const totals = totalsOf(plan, { "views measured": 1 });

	assert.ok(
		judge(lines, plan, { exit: 0, totals }).includes(
			"exit 0 with missing or failed address observations",
		),
	);
	assert.ok(
		!judge(lines, plan, { exit: 1, totals }).includes(
			"exit 0 with missing or failed address observations",
		),
		"a failing exit may carry a failed visit",
	);
});

it("refuses a Balloon action count that no case observation supports", () => {
	const plan = planOf([phoneView, quizCase]);
	const withoutCase = [
		...lawfulLines([phoneView]),
		reported("planned", quizCase),
	];

	assert.ok(
		judge(withoutCase, plan).includes(
			`missing result for planned observation ${identityOf(quizCase)}`,
		),
	);
	assert.deepEqual(
		judge(lawfulLines(plan.observations), plan, {
			totals: totalsOf(plan, { "Balloon cases checked": 4 }),
		}),
		["Balloon cases planned 1, checked 4"],
	);
});

it("refuses malformed and misattributed records beside valid visits", () => {
	const plan = planOf([phoneView, desktopView]);
	const lawful = lawfulLines(plan.observations);
	const patches = [
		{ product: "neighbour", address: "neighbour/first.html" },
		{ address: "neighbour/first.html" },
		{ width: 0 },
		{ height: 1.5 },
		{ action: "" },
		{ status: "finished" },
		{ kind: "record" },
	];
	const lines = [
		...lawful,
		"address observation: {",
		...patches.map((patch) => reported("measured", { ...phoneView, ...patch })),
	];
	const problems = judge(lines, plan);

	assert.equal(
		problems.filter((problem) => problem.startsWith("malformed address"))
			.length,
		1,
		problems.join("\n"),
	);
	assert.equal(
		problems.filter((problem) =>
			problem.startsWith("unexpected address observation for cloudsoup"),
		).length,
		patches.length,
		problems.join("\n"),
	);
});
