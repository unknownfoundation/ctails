import { buildAnswerHistory } from "../../../src/cloudforest/adapters/answer-history.mjs";
import { forest } from "../../../src/cloudforest/build/content/page-data.mjs";

// The answer history over every card of every part of the generated deck.
const buildFullAnswerHistory = (store) =>
	buildAnswerHistory({
		areas: Object.fromEntries(
			forest.parts.map((recordPart) => [
				recordPart.id,
				recordPart.cards.map((card) => card.id),
			]),
		),
		store,
	});

export { buildFullAnswerHistory };
