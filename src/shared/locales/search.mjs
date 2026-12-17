export default {
	clear: "Clear",
	emptyHead: "Nothing here yet.",
	label: "Search",
	webSearch: {
		label: "Search the web",
		sectionName: "Search the web about {subHeading}",
		questionName: "Search the web about the question: {ask}",
		retirementName: "Search the web about {service}",
		answer: {
			template: "{context} {ask} Answer: {answer}.{picked} {phrase}",
			picked: " I picked {pick}.",
			phrases: {
				confirmed: "Which clue confirms this answer?",
				missedPick:
					"Why does the correct answer fit where my pick falls short?",
				late: "How can I work from the clues to each part of the revealed answer?",
				aloudRight: "Which clue supports the answer I gave aloud?",
				aloudMissed:
					"Which clue should I use to work out the answer aloud next time?",
				pairRight: "What does each correct choice contribute?",
				pairWrong:
					"What does each correct choice contribute, and which of my picks leave a requirement unmet?",
			},
			_rules: {
				pick: {
					single: {
						right: "confirmed",
						wrong: "missedPick",
						late: "late",
					},
					pair: { right: "pairRight", wrong: "pairWrong", late: "late" },
				},
				aloud: {
					single: {
						right: "aloudRight",
						wrong: "aloudMissed",
						late: "late",
						unmarked: "omitLink",
					},
				},
			},
		},
		section: {
			template: '{service}, "{subHeading}"{parent}{items}: {phrase}',
			phrases: {
				works: "How does this work?",
				requires: "What must be in place, and why?",
				access: "What needs access, and what governs it?",
				connectivity: "What connects, and what changes the path?",
				limits: "When do these limits apply?",
				practices: "What problem does this practice avoid?",
				parts: "What do these parts do, and how do they fit together?",
				settings:
					"What do these settings change, and when would I change them?",
				types: "Which requirements decide between the types shown here?",
				compare: "Which workload requirements decide between these services?",
				paidFor: "What usage is billed, and in what units?",
				billGrowth: "Which changes in usage make the bill grow?",
				neighbourCost:
					"What changes the cost trade-off between these services?",
			},
			_rules: {
				use: "omitLink",
				else: "omitLink",
				"how-it-works": "works",
				requirements: "requires",
				access: "access",
				connectivity: "connectivity",
				limits: "limits",
				"best-practices": "practices",
				comps: "parts",
				settings: "settings",
				types: "types",
				comparison: "compare",
				"what-is-paid-for": "paidFor",
				"what-makes-the-bill-grow": "billGrowth",
				"cost-against-a-neighbour": "neighbourCost",
			},
		},
		entry: {
			template: "{service} ({state}){destination}. {phrase}",
			phrases: {
				deadlineAhead: "How should customers prepare?",
				endedService: "What stopped working?",
				closedToNew: "Who can still use it?",
				versionAhead: "What support will this version lose?",
				versionEnded: "What support did this version lose?",
				renamed: "What changed with the rename?",
				noReplacement: "What does this status mean for customers?",
			},
			_rules: {
				entry: {
					"end-date-set": {
						named: "deadlineAhead",
						"none-named": "noReplacement",
						"not-recorded": "noReplacement",
					},
					"shut-down": {
						named: "endedService",
						"none-named": "noReplacement",
						"not-recorded": "noReplacement",
					},
					"no-new-customers": {
						named: "closedToNew",
						"none-named": "noReplacement",
						"not-recorded": "noReplacement",
					},
				},
				version: {
					"end-date-set": {
						named: "versionAhead",
						"none-named": "versionAhead",
						"not-recorded": "versionAhead",
					},
					"shut-down": {
						named: "versionEnded",
						"none-named": "versionEnded",
						"not-recorded": "versionEnded",
					},
					"no-new-customers": {
						named: "closedToNew",
						"none-named": "noReplacement",
						"not-recorded": "noReplacement",
					},
				},
				rename: { renamed: { renamed: "renamed" } },
			},
		},
	},
};
