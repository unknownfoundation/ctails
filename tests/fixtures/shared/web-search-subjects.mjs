const answer = {
	type: "answer",
	mode: "pick",
	moment: "right",
	ask: "Which fits?",
	answer: ["One"],
	pick: ["One"],
};

const section = {
	type: "section",
	kind: "comps",
	service: "Example",
	subHeading: "Storage",
	items: ["Volume"],
};

const entry = {
	type: "entry",
	kind: "rename",
	moment: "renamed",
	service: "Old name",
	state: "Renamed",
	replacement: "renamed",
	destination: "→ New name",
};

export { answer, entry, section };
