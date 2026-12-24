// Joins a verdict’s choice markings to their statements and differences.
import { compareText } from "../../../../shared/compare-text.mjs";
import { selectCorrectChoices } from "./answer-choices.mjs";

const buildCardKey = (card) => {
	return (card.service ?? null) === null
		? `terms/${card.area}/${card.term}`
		: `${card.area}/${card.service}`;
};

const resolveVerdictReasonField = (choice) => {
	return choice.statement?.text === choice.text && choice.difference?.text
		? "difference"
		: "statement";
};

export const buildQuestionEvidence = (question, pickedIds) => {
	const choices = question.choices.map((choice) => {
		const { id, text, facts, statement } = choice;
		const picked = pickedIds.includes(id);
		let mark;
		if (choice.is_right) {
			if (picked) {
				mark = "picked-right";
			} else {
				mark = "omitted-right";
			}
		} else {
			if (picked) {
				mark = "picked-wrong";
			} else {
				mark = null;
			}
		}
		return {
			id,
			text,
			facts,
			mark,
			statement,
			difference: mark === "picked-wrong" ? choice.difference : null,
		};
	});
	return { choices };
};

// The card records a question draws on: the services of its area and the cards of its thread lines.
export const listQuestionCardKeys = (question) => {
	return [
		...question.services.map((service) =>
			buildCardKey({ area: question.area, service }),
		),
		...question.thread
			.filter((line) => line.card.area !== null)
			.map((line) => buildCardKey(line.card)),
	];
};

export const buildQuestionSource = (question, path) => {
	return question.field && `${question.field}.${path}`;
};

export const buildQuestionFieldReferences = (question) => {
	const paths = ["situation", "ask"];
	for (const [index, choice] of question.choices.entries()) {
		const path = `choices[${index}]`;
		paths.push(
			`${path}.text`,
			`${path}.statement.text`,
			`${path}.difference.text`,
		);
		for (const [at] of (choice.facts ?? []).entries())
			paths.push(`${path}.facts[${at}].label`, `${path}.facts[${at}].text`);
	}
	return new Map(
		paths.map((path) => [path, buildQuestionSource(question, path)]),
	);
};

export const resolveDistinctStatementText = (text, statement) =>
	statement && statement !== text ? statement : null;

export const buildVerdictReason = (question, index) => {
	const choice = question.choices[index];
	const explanation = resolveVerdictReasonField(choice);
	const statement = choice[explanation]?.text;
	return {
		explanation,
		statement,
		isPresent: Boolean(choice.facts.length || statement),
	};
};

export const buildMissedPicks = (question, miss) => {
	const { choices } = buildQuestionEvidence(question, miss.pickedIds);
	const shown = new Set(
		choices
			.filter(
				(choice) =>
					miss.pickedIds.includes(choice.id) && choice.statement?.text,
			)
			.map((choice) => choice.statement.pointer),
	);
	const differences = new Set();
	// A difference already expressed by a correct answer would repeat the same line.
	const answerLines = new Set(
		selectCorrectChoices(question)
			.flatMap((choice) => [choice.statement?.text, choice.text])
			.filter(Boolean),
	);
	return (id) => {
		const index = choices.findIndex(
			(candidateChoice) => candidateChoice.id === id,
		);
		const choice = choices[index],
			path = `choices[${index}]`;
		const statement = choice.statement?.text;
		const isRight = question.choices[index].is_right;
		const shownStatement = !isRight && statement;
		const showsDifference =
			Boolean(choice.difference?.text) &&
			!shown.has(choice.difference.pointer) &&
			!differences.has(choice.difference.text) &&
			!answerLines.has(choice.difference.text);
		if (showsDifference) differences.add(choice.difference.text);
		return { index, choice, path, statement: shownStatement, showsDifference };
	};
};

export const resolveLinkSources = ({
	question,
	index,
	explanation,
	services,
	namedCard = false,
}) => {
	const choice = question.choices[index];
	const cited = choice[explanation];
	const pointer = cited?.pointer;
	const position = question.thread.findIndex(
		(candidateLine) => candidateLine.pointer === pointer,
	);
	if (position < 0)
		throw new Error(`${question.id}: missing evidence pointer ${pointer}`);
	const line = question.thread[position];
	const key = buildCardKey(line.card);
	const record = services[key];
	if (!record || ((line.card.service ?? null) !== null && !record.href))
		throw new Error(`${question.id}: no registered card ${key}`);

	const deciding = question.thread.filter((entry) =>
		question.rests_on.includes(entry.pointer),
	);
	const candidates = line.pages;
	const countAddressUses = (candidateAddress) =>
		deciding.filter((entry) => entry.pages.includes(candidateAddress)).length;
	const address = [...new Set(candidates)]
		.sort(compareText)
		.reduce(
			(preferred, candidate) =>
				preferred === undefined ||
				countAddressUses(candidate) > countAddressUses(preferred)
					? candidate
					: preferred,
			undefined,
		);
	const pageIndex = line.pages.indexOf(address);
	const name = namedCard ? (record.reportName ?? record.name) : record.name;
	const hasName = Boolean(name.trim());
	const fieldReference = namedCard
		? (record.reportField ?? record.field)
		: record.field;
	const citationName = namedCard || hasName ? name : null;
	const nameReference = hasName ? fieldReference : null;
	const card = record.href
		? {
				address: record.href,
				name: citationName,
				ref: fieldReference,
				standsOn: record.field,
				nameRef: nameReference,
			}
		: undefined;
	const awsPage =
		address === undefined
			? undefined
			: {
					address,
					name:
						explanation === "difference" ? choice.difference.text : choice.text,
					nameRef: buildQuestionSource(
						question,
						"choices[" +
							index +
							"]." +
							(explanation === "difference" ? "difference.text" : "text"),
					),
					standsOn: buildQuestionSource(
						question,
						`thread[${position}].pages[${pageIndex}]`,
					),
				};
	return { card, awsPage };
};

// Cite each choice’s own line and list shared destinations only once.
export const buildAnswerLinks = ({
	question,
	index,
	explanation = "statement",
	services,
	namedCards,
}) => {
	const { card, awsPage } = resolveLinkSources({
		question,
		index,
		explanation,
		services,
		namedCard: namedCards,
	});
	const offered = new Set(
		question.choices.flatMap((other, at) =>
			other.is_right && at !== index && other.statement?.pointer
				? Object.values(
						resolveLinkSources({
							question,
							index: at,
							explanation: "statement",
							services,
						}),
					)
						.filter(Boolean)
						.map((source) => source.address)
				: [],
		),
	);
	const repeated = !question.choices[index].is_right;
	return {
		cards: !card || (repeated && offered.has(card.address)) ? [] : [card],
		awsPage: repeated && offered.has(awsPage?.address) ? undefined : awsPage,
		namedCards,
	};
};

export const buildVerdictAnswerLinks = ({
	question,
	order,
	verdict: { outcome, pickedIds },
	services,
}) => {
	const positions = new Map(
		question.choices.map((choice, index) => [choice.id, index]),
	);
	const indexes = order.map((id) => positions.get(id));
	const answers = indexes.filter((index) => question.choices[index].is_right);
	const picks = pickedIds.map((id) => question.choices[positions.get(id)]);
	const subject = {
		type: "answer",
		mode: "pick",
		moment: outcome,
		situation: question.situation,
		ask: question.ask,
		answer: answers.map((index) => question.choices[index].text),
		pick: picks.map((choice) => choice.text),
	};
	const citedAnswers = answers.filter(
		(index) => question.choices[index].statement?.pointer,
	);
	const nameAnswerCards =
		new Set(
			citedAnswers
				.map(
					(index) =>
						resolveLinkSources({
							question,
							index,
							explanation: "statement",
							services,
						}).card?.address,
				)
				.filter(Boolean),
		).size > 1;
	return indexes.flatMap((index) => {
		const choice = question.choices[index];
		const explanation = resolveVerdictReasonField(choice);
		if (!choice[explanation]?.pointer) return [];
		const namedCards = nameAnswerCards && choice.is_right;
		const { card, awsPage } = resolveLinkSources({
			question,
			index,
			explanation,
			services,
			namedCard: namedCards,
		});
		return [
			[
				index,
				{
					cards: card ? [card] : [],
					awsPage,
					namedCards,
					subject: index === citedAnswers.at(-1) ? subject : null,
				},
			],
		];
	});
};
