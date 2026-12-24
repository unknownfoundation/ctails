// Settings shared by every game and by the pages. The rules pages link here for the answer timer.
export default {
	games: ["last-card", "ladder", "collect", "flash"],
	firstGame: "last-card",
	// A woken owl stays 3 s, long enough to read its line, before it goes back to peeking.
	pauseOwlLookMilliseconds: 3000,
	// Setup offers one, two or three minutes per answer and a new table takes two; whole minutes so setup can word them as minutes.
	timer: {
		choices: [60, 120, 180],
		chosen: 120,
		// The A major sig30 chord warns at 30 s left, ahead of the last ten ticks.
		signals: [30],
		// A count tick for each of the last ten seconds.
		lastTicks: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
	},
	// Choose offers three answers, one right and two wrong, so every answer fits on the question card.
	wrongChoiceCount: 2,
	keepScreenAwake: true,
	// One to four players at one shared screen; a new table seats two.
	seats: {
		choices: ["1", "2", "3", "4"],
		chosen: "2",
	},
	answers: {
		chosen: "pick",
	},
	cardReviews: {
		defaultFace: "when8",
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
	turnStep: 1,
	firstPlace: 1,
	// Each seat starts with six cards.
	handSize: 6,
	stock: {
		// This value is carried in saved Flash rules so released checkpoints still load.
		topUpSize: 10,
	},
	// 20–30 suggestions bound the exported name list; two words and 14 characters keep a name on its plate.
	seatNames: {
		minimumSuggestions: 20,
		maximumSuggestions: 30,
		maximumWords: 2,
		maximumCharacters: 14,
	},
	// Each owl mood needs at least three lines, so the owl, which never repeats its last line, does not just alternate two.
	owl: {
		minimumVariants: 3,
	},
	// The end awards play out over 4.5 s, enough to watch each place's award land before the report settles.
	awards: {
		durationMs: 4500,
	},
};
