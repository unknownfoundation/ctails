// Frames reserve room for each specimen while the reader changes width.
export const DEFAULT_FRAME_HEIGHT = 112;

export const PRODUCT_SPECIMEN_INPUTS = Object.freeze({
	frameHeight: 480,
	serviceCount: 2,
	balloonOptions: [
		{ value: "10", label: "10 questions", checked: true },
		{ value: "20", label: "20 questions" },
		{ value: "30", label: "30 questions", disabled: true },
	],
	balloonReport: { right: 10, missed: "", missedCount: 0, total: 10 },
});

// Each stylesheet's own shapes are read from source. These names locate the
// composite specimen where the authored selectors can be inspected.
export const PRODUCT_SHAPE_SPECIMENS = Object.freeze({
	cloudsoup: {
		"features/foot/foot.css": "Footer",
		"features/masthead/masthead.css": "Masthead",
		"features/reference/views/brief-and-empty-areas.css": "Disclosure row",
		"features/reference/views/comparison-table.css":
			"Service card and comparison",
		"features/reference/views/overview.css": "Area overview",
		"features/reference/views/panel.css": "Service card and comparison",
		"features/reference/views/service-card.css": "Service card and comparison",
		"features/reference/views/side-column.css": "Reference side column",
		"features/reference/views/source-list.css": "Service card and comparison",
		"features/search/views/search-field.css": "Reference search",
		"features/search/views/search.css": "Reference search",
		"shared/cycle-mark.css": "Reference side column",
		"shared/empty-state.css": "Reference search",
		"styles/controls.css": "Main button",
		"styles/layout.css": "Main button",
	},
	cloudballoon: {
		"features/flight/views/flag.css": "Flight flag and aerostat",
		"features/foot/foot.css": "Footer",
		"features/quiz/views/card.css": "Summit card",
		"features/quiz/views/dialogs.css": "Quiz length options",
		"features/quiz/views/end-report.css": "Summit card",
		"features/quiz/views/timer-bar.css": "Quiz question and timer",
		"styles/page-controls.css": "Main button",
	},
	cloudforest: {
		"features/ending/views/ending-missed.css":
			"Runtime only · ending-report.mjs:231",
		"features/ending/views/ending.css": "Runtime only · ending-report.mjs:192",
		"features/rules/views/rules.css": "Rules card pictures",
		"features/setup/views/chip.css": "Table setup",
		"features/setup/views/game-card.css": "Game cards",
		"features/setup/views/game-choice.css": "Game cards",
		"features/setup/views/table-setup-choice-face.css": "Table setup",
		"features/setup/views/table-setup-frame.css": "Table setup",
		"features/setup/views/table-setup.css": "Table setup",
		"features/table/views/card.css": "Table and seats",
		"features/table/views/collect.css": "Table and seats",
		"features/table/views/critters.css": "Table and seats",
		"features/table/views/ladder.css": "Table and seats",
		"features/table/views/pause.css": "Pause and leave",
		"features/table/views/pile.css": "Table and seats",
		"features/table/views/question.css": "Table question",
		"features/table/views/seat.css": "Table and seats",
		"features/table/views/suit-window.css": "Suit window",
		"features/table/views/table.css": "Table and seats",
		"features/table/views/verdict.css": null,
		"styles/badge.css": null,
		"styles/jump-links.css": null,
		"styles/links.css": null,
		"styles/miniature-page.css": null,
		"styles/page-controls.css": "Table setup",
		"styles/page.css": "Card and panel surface",
		"styles/quotation.css": null,
		"styles/reading-sheet-plank.css": "Rules card pictures",
	},
	cloudsunset: {
		"features/foot/foot.css": "Footer",
		"features/register/views/date-dial.css": "Date dial and time ruler",
		"features/register/views/entry-card.css": "Register groups and rows",
		"features/register/views/entry-groups.css": "Register groups and rows",
		"features/register/views/entry-row.css": "Register groups and rows",
		"features/register/views/group-controls.css": "Register groups and rows",
		"features/register/views/next-to-go.css": "Next to go",
		"features/register/views/period-tiles.css": "Period tiles",
		"features/register/views/search.css": "Register search",
		"features/register/views/shut-down-line.css": "Register groups and rows",
		"features/register/views/time-ruler.css": "Date dial and time ruler",
		"features/scene/views/sky.css": "Date dial and time ruler",
		"styles/forced-colours.css": "Date dial and time ruler",
		"styles/page.css": "Main button",
	},
});

// Selector-specific targets distinguish live drawings from stylesheet rules
// whose runtime painter is absent from the static design system.
export const PRODUCT_SHAPE_SELECTORS = Object.freeze({
	cloudsoup: {
		".result-count": { name: "Runtime only · search-result-group.mjs:18" },
	},
	cloudforest: {
		".icon-backing": { name: "Rules card pictures", state: "Collect card" },
		".follow-mark": {
			name: "Rules card pictures",
			state: "Rule illustrations",
		},
		".rule-rungs": { name: "Rules card pictures", state: "Rule illustrations" },
		".rule-rungs > span": {
			name: "Rules card pictures",
			state: "Rule illustrations",
		},
		".plank": { name: "Rules card pictures", state: "Card rows" },
		':is(.table, .sheet)[data-game="collect"] .card .caption .icon-backing': {
			name: "Rules card pictures",
			state: "Collect card",
		},
		".verdict": { name: "Table question", state: "Verdict" },
		".panel": { name: "Card and panel surface", state: "Panel" },
		".warning": { name: null },
		".double-badge": { name: null },
		".toggle": { name: null },
		".effect": { name: "Runtime only · flash-board.mjs:51" },
		".question-window h2.ask": {
			name: "Runtime only · build-board-question-view.mjs:98",
		},
		".end-time": { name: "Runtime only · ending-report.mjs:316" },
	},
});

// These controls use a product stylesheet in place of the family stylesheet.
export const LOCAL_COMPONENT_STYLES = {
	cloudsoup: {
		"controls/letter-tile.css": "shared/service-icon.css",
	},
};

export const ROW_FRAMES = Object.freeze([
	{ name: "Disclosure row", height: 200 },
	{ name: "Kind signs", height: 160 },
	{ name: "Reading window", height: 480, behavior: "modal" },
	{ name: "Confirmation window", height: 480, behavior: "modal" },
	{ name: "Setup window actions", height: 480, behavior: "modal" },
	{ name: "Notice", height: 240, behavior: "notice" },
	{ name: "Credits", height: 160 },
	{ name: "Site bar", height: DEFAULT_FRAME_HEIGHT, edge: true },
	{ name: "Masthead", height: 160 },
	{ name: "Footer", height: 320, edge: true },
]);
