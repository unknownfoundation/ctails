export default {
	parameterRegistry: "parameters.mjs",
	pages: {
		"cloudsunset/index.html": {
			name: "The list",
			is: "The register lists AWS retirements, renames and version deadlines in five groups. At every width the reading order is Next to go, the date dial, the period tiles and their key, then search; only the slider moves, to stand before the date’s plate at 64rem and wider and after it on a phone.",
			hash: "an entry by its id: its row opens (and the year of what is gone it stands in), scrolled to",
		},
	},
	states: [
		{
			page: "cloudsunset/index.html",
			state: "",
			group: "main-page",
			choice: "overview",
			shows:
				"The register shows the next service to close, the date dial and the counts by period.",
		},
		{
			page: "cloudsunset/index.html",
			state: "?sound=off",
			shows: "the list with the bar's sound switch off",
		},
		{
			page: "cloudsunset/index.html",
			state: "?day=2027-03",
			group: "entries",
			choice: "another-day",
			shows:
				"The dial points to March 2027. Earlier deadlines appear under Ended by.",
			dateDial: "Ended view",
		},
		{
			page: "cloudsunset/index.html",
			state: "?day=2025-06",
			shows:
				"All version deadlines are ahead of the selected day. End date set includes entries that are still ahead then.",
			dateDial: "Past version-deadline view",
		},
		{
			page: "cloudsunset/index.html",
			state: "?day=2027-05",
			shows:
				"The first passed period’s tile retains its month range. The expired entries appear under Ended by.",
			dateDial: "Dimmed first period",
		},
		{
			page: "cloudsunset/index.html",
			state: "?search=glacier",
			group: "search",
			choice: "matches",
			shows: "Two entries match “glacier”. The count sits below the search.",
		},
		{
			page: "cloudsunset/index.html",
			state: "?search=zzzz",
			group: "search",
			choice: "nothing-found",
			shows: "A snail appears beside the button that clears the search.",
		},
		{
			page: "cloudsunset/index.html",
			state: "?dialog=about",
			group: "main-page",
			choice: "about",
			shows: "The About this page sheet sits over the dimmed register.",
		},
		{
			page: "cloudsunset/index.html",
			state: "#infrastructure-composer",
			shows:
				"the entry AWS Infrastructure Composer open on its card, scrolled to",
		},
		{
			page: "cloudsunset/index.html",
			state: "#snowball-edge",
			group: "entries",
			choice: "end-date-set",
			shows:
				"The Snowball Edge entry has a migration guide and further reading under End date set.",
		},
		{
			page: "cloudsunset/index.html",
			state: "#pinpoint",
			group: "entries",
			choice: "ended",
			shows: "Amazon Pinpoint opens in Ended with the day service ended.",
		},
		{
			page: "cloudsunset/index.html",
			state: "#managed-blockchain",
			shows:
				"Amazon Managed Blockchain open on its card, with a long replacement note to check wrapping",
		},
		{
			page: "cloudsunset/index.html",
			state: "#amazon-chime",
			shows:
				"the Amazon Chime retirement open on its end-of-support note for the service and Business Calling",
		},
		{
			page: "cloudsunset/index.html",
			state: "#qldb",
			shows:
				"The Amazon QLDB retirement open, with the name, end date and replacement for checking entry head spacing.",
		},
		{
			page: "cloudsunset/index.html",
			state: "#fsx-file-gateway",
			group: "entries",
			choice: "no-new-customers",
			shows: "The File Gateway entry is open under No new customers.",
		},
		{
			page: "cloudsunset/index.html",
			state: "#lambda-nodejs22-x",
			group: "entries",
			choice: "version-deadlines",
			shows:
				"Under Version deadlines, the runtime links to its support page and its schedule.",
		},
		{
			page: "cloudsunset/index.html",
			state: "#data-pipeline",
			shows:
				"the card of an entry that stands on an announcement, under No new customers. The AWS announcement link names the source, and the day a person read it stands under it.",
		},
		{
			page: "cloudsunset/index.html",
			state: "#aws-cli-v1",
			shows:
				"the version AWS CLI v1 open on its card, among the versions still ahead, scrolled to: its days, its note and the announcement it stands on",
		},
		{
			page: "cloudsunset/index.html",
			state: "#sdk-java-v1",
			shows:
				"the version AWS SDK for Java 1.x open on its card, in the versions that ended in its year, on the night's tone, scrolled to",
		},
		{
			page: "cloudsunset/index.html",
			state: "#chatbot-rename",
			group: "entries",
			choice: "renamed",
			shows: "The old and new names sit together under Renamed.",
		},
		{
			page: "cloudsunset/index.html",
			state: "#quicksight-rename",
			shows: "The Amazon QuickSight rename with the AWS source",
		},
		{
			page: "cloudsunset/index.html",
			state: "#sagemaker-ai-rename",
			shows:
				"the Amazon SageMaker rename. This address opens the sagemaker-rename row and scrolls to it",
		},
		{
			page: "cloudsunset/index.html",
			state: "?day-moves-to=2027-06",
			shows:
				"after the entrance, Ended by holds the seven entries that end between the register’s check day and the selected month",
		},
		{
			page: "cloudsunset/index.html",
			state: "?heron=pecks",
			shows: "the list at the day the register was checked, as with no address",
		},
	],
	animations: [
		{
			page: "cloudsunset/index.html",
			state: "",
			group: "main-page",
			choice: "page-opens",
			plays: "Both suns sink as the counts rise into place.",
		},
		{
			page: "cloudsunset/index.html",
			state: "",
			group: "main-page",
			choice: "sun-pressed",
			press: ".sun-disc",
			plays: "The sun sinks again.",
		},
		{
			page: "cloudsunset/index.html",
			state: "",
			group: "main-page",
			choice: "logo-pressed",
			press: ".masthead-logo",
			plays: "The sun in the logo sinks again.",
		},
		{
			page: "cloudsunset/index.html",
			state: "?day-moves-to=2027-06",
			group: "main-page",
			choice: "month-changes",
			plays:
				"The sun moves to June 2027. The counts change as services reach their closing dates.",
		},
		{
			page: "cloudsunset/index.html",
			state: "?heron=pecks",
			group: "main-page",
			choice: "heron-pecks",
			plays: "The heron dips its beak and lifts its head.",
		},
		{
			page: "cloudsunset/index.html",
			state: "",
			group: "main-page",
			choice: "heron-pressed",
			press: ".close-heron",
			plays: "The heron at the foot of the page flies off and returns.",
		},
		{
			page: "cloudsunset/index.html",
			state: "",
			group: "entries",
			choice: "entry-opens",
			press: ".row-knob",
			plays: "The top entry expands. Its note and links come into view.",
		},
		{
			page: "cloudsunset/index.html",
			state: "?search=glacier",
			group: "search",
			choice: "matches-appear",
			plays: "Matching rows slide into the search results.",
		},
		{
			page: "cloudsunset/index.html",
			state: "",
			group: "group-drawings",
			choice: "end-date-set",
			press: '[data-play="ends"]',
			plays: "The sun sinks towards the horizon and the sky changes colour.",
		},
		{
			page: "cloudsunset/index.html",
			state: "",
			group: "group-drawings",
			choice: "no-new-customers",
			press: '[data-play="no-new-customers"]',
			plays:
				"The drawing moves across the horizon until it settles beside the list.",
		},
		{
			page: "cloudsunset/index.html",
			state: "",
			group: "group-drawings",
			choice: "ended",
			press: '[data-play="gone"]',
			plays: "The sky darkens as the sun slips below the horizon.",
		},
		{
			page: "cloudsunset/index.html",
			state: "",
			group: "group-drawings",
			choice: "renamed",
			press: '[data-play="renamed"]',
			plays: "The old name gives way to the new one in the drawing.",
		},
		{
			page: "cloudsunset/index.html",
			state: "",
			group: "group-drawings",
			choice: "version-deadlines",
			press: '[data-play="versions"]',
			plays: "The calendar blocks settle one after another.",
		},
	],
};
