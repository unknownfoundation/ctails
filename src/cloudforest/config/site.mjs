export default {
	// The setup offers these game IDs in order.
	games: ["last-card", "ladder", "collect", "flash"],
	firstGame: "last-card",
	// The paused owl keeps looking up for this interval after a press.
	pauseOwlLookMilliseconds: 3000,
	// Answer choices are whole minutes; warnings and final ticks use the remaining seconds.
	timer: {
		choices: [60, 120, 180],
		chosen: 120,
		signals: [30],
		lastTicks: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
	},
	// Every reachable card supplies this many distractors in a pick or shared question.
	wrongChoiceCount: 2,
	keepScreenAwake: true,
	// The setup reads its offered seat counts and starting selection here.
	seats: {
		choices: ["1", "2", "3", "4"],
		chosen: "2",
	},
	// The setup markup initially selects this answer mode.
	answers: {
		chosen: "pick",
	},
	// The review addresses use these example card faces and hand slots.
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
	// The next starter advances this many occupied seats where a game rotates the starter.
	starterAdvance: 1,
	// Competition places begin at one.
	firstPlace: 1,
	// The shared opening hand supplies this many cards unless a game declares its own size.
	handSize: 6,
	// The stock is topped up by this many cards at a time.
	stock: {
		topUpSize: 10,
	},
	// The suggestion list is bounded, with separate limits on words in a suggestion and characters in an input.
	seatNames: {
		minimumSuggestions: 20,
		maximumSuggestions: 30,
		maximumWords: 2,
		maximumCharacters: 14,
	},
	// Each prompt has at least this many variants so it can vary across play.
	owl: {
		minimumVariants: 3,
	},
	// The solo awards finish at this duration, divided into the shared animation beats.
	awards: {
		durationMs: 4500,
	},
};
