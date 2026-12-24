// Settings shared by every game and by the pages. The rules pages in docs/cloudforest/rules/ link here for the answer
// timer. The wrong choices offered with a question (wrongChoiceCount) and the stock top-up (stock.topUpSize) are read by
// the game alone: no rules page states them.
export default {
	games: ["last-card", "ladder", "collect", "flash"],
	firstGame: "last-card",
	pauseOwlLookMilliseconds: 3000,
	// Answer choices are whole minutes; warnings and final ticks use the remaining seconds.
	timer: {
		choices: [60, 120, 180],
		chosen: 120,
		signals: [30],
		lastTicks: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
	},
	wrongChoiceCount: 2,
	keepScreenAwake: true,
	seats: {
		choices: ["1", "2", "3", "4"],
		chosen: "2",
	},
	answers: {
		chosen: "pick",
	},
	cardReviews: {
		faces: {
			when8: "aws-global-accelerator/definition-1#job-to-name",
			long: "elastic-load-balancing/definition-1#name-to-job",
			ask: "amazon-ebs/gp2:maximum-iops#type-property",
			back: "amazon-efs/bursting#pick-type",
			ace: "amazon-ebs/gp3:maximum-iops#type-property",
			queen: "elastic-load-balancing/network-load-balancer-purpose#job-to-name",
		},
		hand: [
			{
				slot: "s3-which-10",
				id: "amazon-efs/pays-for-2#cost",
			},
			{
				slot: "ebs-what-8",
				id: "aws-transit-gateway/definition-2#job-to-name",
			},
			{
				slot: "s3-what-a",
				id: "amazon-efs/elastic:maximum-read-throughput-regional-general-purpose#type-property",
			},
			{
				slot: "ebs-what-9",
				id: "aws-backup/definition-13#job-to-name",
			},
		],
	},
	// The deck review opens the area and suit that show the empty slots.
	deckReview: {
		area: "networking",
		suit: "which",
	},
	soupArea: "storage",
	// These names retain their published digits during locale validation.
	namesWithFigures: ["CC BY 3.0", "CC BY-SA 4.0", "×2"],
	starterAdvance: 1,
	firstPlace: 1,
	handSize: 6,
	stock: {
		topUpSize: 10,
	},
	seatNames: {
		minimumSuggestions: 20,
		maximumSuggestions: 30,
		maximumWords: 2,
		maximumCharacters: 14,
	},
	owl: {
		minimumVariants: 3,
	},
	awards: {
		durationMs: 4500,
	},
};
