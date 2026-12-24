export default {
	// The sitting lengths "Set the quiz" offers, the first chosen on a new visit.
	length: [20, 40, 60],
	// A right answer lifts the aerostat one step and a miss drops it one, never below the ground.
	climb: {
		right: 1,
		miss: -1,
		floor: 0,
	},
	// The setup offers one, two or three minutes per question and starts at two on a new visit; whole minutes let the setup word them as minutes.
	time: {
		options: [60, 120, 180],
		chosen: 120,
	},
	// The clock announces each warning once: ten seconds, thirty seconds and one minute left, with the figure each spoken word carries.
	signals: [
		{ signal: "10", at: 10, figure: 10, word: "timer.tenSecondsLeft" },
		{ signal: "30", at: 30, figure: 30, word: "timer.thirtySecondsLeft" },
		{ signal: "60", at: 60, figure: 1, word: "timer.oneMinuteLeft" },
	],
};
