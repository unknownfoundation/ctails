import { buildTableBoardView } from "../../../src/cloudforest/features/table/managers/board-presentation.mjs";

export const twoRightQuestion = () => {
	const card = {
		id: "two-right",
		suit: "what",
		kind: "which",
		rank: "5",
		print: "low",
		family: "pick-type",
		stripHidden: false,
		page: {
			service: "Service",
			prompt: { ask: "Which two?", clue: "" },
			soup: [],
			soupNames: [],
			sources: [],
		},
		choiceLabels: { a: "First", b: "Second", c: "Third", d: "Fourth" },
		right: ["a", "b"],
	};
	const input = {
		table: {
			game: "flash",
			question: {
				id: card.id,
				mode: "pick",
				choices: Object.keys(card.choiceLabels),
				required: 2,
				picks: card.right,
				revealed: false,
				judged: false,
			},
			results: [],
		},
		actions: [
			...card.right.map((choice) => ({ type: "pick", choice })),
			{ type: "confirm" },
		],
		cards: new Map([[card.id, card]]),
		names: {},
		formatWord: (key, slots) =>
			key === "question.pickCount" ? `Pick ${slots.n}` : key,
		escape: String,
		render: (parts) => parts,
	};
	return buildTableBoardView(input).question();
};
