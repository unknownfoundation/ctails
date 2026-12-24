// The deck sheet and printed cards share the same ordered suits, kinds, pictures and rank treatments.
export default {
	suits: ["what", "when", "which", "how"],
	ranks: [
		{ rank: "2", print: "light" },
		{ rank: "3", print: "light" },
		{ rank: "4", print: "light" },
		{ rank: "5", print: "light" },
		{ rank: "6", print: "light" },
		{ rank: "7", print: "light" },
		{ rank: "8", print: "light" },
		{ rank: "9", print: "light" },
		{ rank: "10", print: "light" },
		{ rank: "J", print: "half" },
		{ rank: "Q", print: "half" },
		{ rank: "K", print: "half" },
		{ rank: "A", print: "solid" },
	],
	creatures: [
		{ creature: "mushroom", art: "mushrooms" },
		{ creature: "bird", art: "raven" },
		{ creature: "beast", art: "fox-head" },
		{ creature: "tree", art: "oak" },
	],
	playSuits: ["cone", "leaf", "acorn", "mushroom"],
	questionSuitByPrintedSuit: {
		cone: "what",
		leaf: "how",
		acorn: "when",
		mushroom: "which",
	},
	rankKinds: {
		number: ["2", "3", "4", "5", "6", "7", "8", "9", "10"],
		jack: ["J"],
		queen: ["Q"],
		king: ["K"],
		ace: ["A"],
		joker: ["joker"],
	},
	difficultyByKind: {
		number: "simple",
		jack: "middle",
		queen: "middle",
		king: "middle",
		ace: "hard",
		joker: "hard",
	},
	jokerPictureIds: ["moth", "firefly", "ladybird", "crow"],
	numberPrintBands: {
		// 2–7 form the low band and 8–10 the middle band, which set a number card's question band and its Flash points.
		low: ["2", "3", "4", "5", "6", "7"],
		middle: ["8", "9", "10"],
	},
};
