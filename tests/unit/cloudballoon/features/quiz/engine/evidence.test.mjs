// Verdict evidence retains the supplied facts, markings and answer explanations.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { question } from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";
import {
	buildCardKey,
	buildQuestionEvidence,
	buildAnswerLinks,
	buildMissedPicks,
	buildVerdictAnswerLinks,
	buildVerdictReason,
	resolveLinkSources as linkSources,
} from "../../../../../../src/cloudballoon/features/quiz/engine/evidence.mjs";

const SOURCES_MISSING_EVIDENCE_POINTER_PATTERN =
	/sources: missing evidence pointer choice/;
const SOURCES_NO_REGISTERED_CARD_PATTERN =
	/sources: no registered card A\/first/;

it("Every choice shows its evidence and only picked wrong choices show their difference", () => {
	const record = question("q");
	record.choices[0].text = "A long sentence. ".repeat(20);
	record.choices[0].facts = [
		{ attribute: "limit", label: "Limit", text: "20 GiB" },
	];
	record.choices.slice(1).forEach((choice, index) => {
		choice.is_right = true;
		choice.statement = { pointer: choice.id, text: index ? null : "statement" };
		record.thread.push({
			pointer: choice.id,
			card: { area: "A", service: choice.id },
			pages: ["shared", choice.id],
			checked_on: null,
		});
	});
	const before = buildQuestionEvidence(record);
	assert.deepEqual(before.choices[0], {
		id: "a",
		text: record.choices[0].text,
		facts: record.choices[0].facts,
	});
	const after = buildQuestionEvidence(record, ["a", "b"]);
	assert.deepEqual(
		after.choices.map((choice) => choice.mark),
		["picked-wrong", "picked-right", "omitted-right"],
	);
	assert.deepEqual(after.choices[0].facts, record.choices[0].facts);
	assert.deepEqual(after.choices[2].statement, { pointer: "c", text: null });
	record.choices[0].difference = { pointer: "b", text: "Difference" };
	assert.deepEqual(
		buildQuestionEvidence(record, ["a"]).choices[0].difference,
		record.choices[0].difference,
	);
	assert.deepEqual(
		buildQuestionEvidence(record, []).choices[0].difference,
		null,
	);
});

it("uses the term namespace and the service namespace for their respective cards", () => {
	assert.equal(buildCardKey({ area: "A", term: "t" }), "terms/A/t");
	assert.equal(buildCardKey({ area: "A", service: "s" }), "A/s");
});

const citedLine = (pointer, service, pages = []) => ({
	pointer,
	card: { area: "A", service },
	pages,
});
const sourceCards = {
	"A/first": { href: "/first", name: "First", reportName: "First service" },
	"A/second": { href: "/second", name: "Second", reportName: "Second service" },
};

function sourceChoice(record, index, pages) {
	record.choices[index].statement = { pointer: "choice", text: "Evidence" };
	record.thread = [citedLine("choice", "first", pages)];
	return {
		question: record,
		index,
		explanation: "statement",
		services: sourceCards,
	};
}

it("chooses the AWS page cited by more of the deciding uses", () => {
	const record = question("sources");
	const source = sourceChoice(record, 0, ["a", "z"]);
	record.rests_on = ["choice", "deciding"];
	record.thread.push(citedLine("deciding", "second", ["z"]));

	assert.equal(linkSources(source).awsPage.address, "z");
});

it("chooses the first sorted AWS page when deciding-use counts are tied", () => {
	const record = question("sources");
	const source = sourceChoice(record, 0, ["z", "a"]);
	record.rests_on = ["choice"];

	assert.equal(linkSources(source).awsPage.address, "a");
});

it("refuses a choice that cites an absent evidence pointer", () => {
	const record = question("sources");
	const source = sourceChoice(record, 0, []);
	record.thread = [citedLine("somewhere-else", "first")];

	assert.throws(
		() => linkSources(source),
		new RegExp(SOURCES_MISSING_EVIDENCE_POINTER_PATTERN),
	);
});

it("refuses a service card that has no address", () => {
	const source = sourceChoice(question("sources"), 0, []);

	assert.throws(
		() =>
			linkSources({ ...source, services: { "A/first": { name: "First" } } }),
		new RegExp(SOURCES_NO_REGISTERED_CARD_PATTERN),
	);
});

it("shows a repeated difference only on the first cited pick", () => {
	const record = question("miss");
	record.choices[0].difference = {
		pointer: "first",
		text: "Shared difference",
	};
	record.choices[1].difference = {
		pointer: "second",
		text: "Shared difference",
	};
	const preparePick = buildMissedPicks(record, { pickedIds: ["a", "b"] });

	assert.equal(preparePick("a").showsDifference, true);
	assert.equal(preparePick("b").showsDifference, false);
});

it("omits a difference already expressed by the right choice", () => {
	const record = question("miss");
	record.choices[0].difference = { pointer: "first", text: "Shared line" };
	record.choices[2].statement = { pointer: "right", text: "Shared line" };

	const preparePick = buildMissedPicks(record, { pickedIds: ["a"] });

	assert.equal(preparePick("a").showsDifference, false);
});

it("omits the shared card from a wrong choice and keeps that choice's distinct AWS page", () => {
	const record = question("sources");
	record.thread = [
		citedLine("wrong", "first", ["wrong page"]),
		citedLine("right", "first", ["right page"]),
		citedLine("other-right", "first", ["another page"]),
	];
	record.choices[0].statement = { pointer: "wrong" };
	record.choices[1].is_right = true;
	record.choices[1].statement = { pointer: "other-right" };
	record.choices[2].statement = { pointer: "right" };
	const wrong = buildAnswerLinks({
		question: record,
		index: 0,
		services: sourceCards,
	});
	const right = buildAnswerLinks({
		question: record,
		index: 2,
		services: sourceCards,
	});

	assert.deepEqual(wrong.cards, []);
	assert.equal(wrong.awsPage.address, "wrong page");
	assert.deepEqual(
		right.cards.map(({ address }) => address),
		["/first"],
	);
});

it("names the two right-answer cards and supplies the search subject only on the last cited answer", () => {
	const record = question("pair");
	record.choices[0].is_right = true;
	record.choices[0].statement = { pointer: "first" };
	record.choices[2].statement = { pointer: "second" };
	record.choices[1].statement = { pointer: "wrong" };
	record.thread = [
		citedLine("first", "first"),
		citedLine("second", "second"),
		citedLine("wrong", "first"),
	];
	const links = buildVerdictAnswerLinks({
		question: record,
		order: ["c", "a", "b"],
		verdict: { outcome: "wrong", pickedIds: ["b", "c"] },
		services: sourceCards,
	});

	assert.deepEqual(
		links.map(([index, link]) => [index, link.namedCards, link.cards[0].name]),
		[
			[2, true, "Second service"],
			[0, true, "First service"],
			[1, false, "First"],
		],
	);
	assert.deepEqual(
		links.map(([, link]) => link.subject),
		[
			null,
			{
				type: "answer",
				mode: "pick",
				moment: "wrong",
				situation: "A situation",
				ask: "Which?",
				answer: ["c", "a"],
				pick: ["b", "c"],
			},
			null,
		],
	);
});

it("uses the difference as the reason when the statement repeats the choice", () => {
	const record = question("reason");
	record.choices[0].statement = { text: "a" };
	record.choices[0].difference = { text: "A distinct difference" };

	assert.deepEqual(buildVerdictReason(record, 0), {
		explanation: "difference",
		statement: "A distinct difference",
		isPresent: true,
	});
});

// A verdict source belongs to the line its choice cites.

describe("linkSources", () => {
	const card = { area: "storage", service: "example" };
	const otherCard = { area: "compute", service: "distinct" };
	const recorded = "https://docs.aws.amazon.com/example/deciding.html";
	const services = {
		"storage/example": {
			href: "../cloudsoup/storage/example/",
			name: "Example",
			field: "cards#example",
		},
		"compute/distinct": {
			href: "../cloudsoup/compute/distinct/",
			name: "Distinct",
			field: "cards#distinct",
		},
	};
	const currentQuestion = {
		id: "example",
		field: "questions#example",
		rests_on: ["deciding"],
		choices: [
			{ text: "One", statement: { pointer: "uncited" } },
			{ text: "Two", statement: { pointer: "deciding" } },
		],
		thread: [
			{ pointer: "uncited", card, pages: [] },
			{ pointer: "deciding", card: otherCard, pages: [recorded] },
		],
	};

	it("a choice with no page uses its own card without borrowing another line’s page", () => {
		const { card: source, awsPage } = linkSources({
			question: currentQuestion,
			index: 0,
			explanation: "statement",
			services,
		});
		assert.equal(source.address, "../cloudsoup/storage/example/");
		assert.equal(awsPage, undefined);
	});

	it("a cited choice keeps the page from its own line", () => {
		const { card: source, awsPage } = linkSources({
			question: currentQuestion,
			index: 1,
			explanation: "statement",
			services,
		});
		assert.equal(source.address, "../cloudsoup/compute/distinct/");
		assert.equal(awsPage.address, recorded);
		assert.equal(awsPage.standsOn, "questions#example.thread[1].pages[0]");
	});
});
