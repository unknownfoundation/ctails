// reaches the ending draw only after the accepted table has a report.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/ending/managers/ending.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("reaches the ending draw only after the accepted table has a report", () => {
	const calls = [];
	const screen = { dataset: {}, classList: { remove: () => undefined } };
	const render = runForestModules(
		["features/ending/managers/ending.mjs"],
		"showPlayReport",
		{
			end: screen,
			main: { dataset: {} },
			pageDocument: {},
			findElement: () => undefined,
			formatWord: () => "",
			formatGameName: () => "",
			hasWord: () => false,
			readEnding: (table) => table.report,
			readPlayName: (id) => id,
			paintEndReport: (_end, table) => {
				calls.push(["draw", table.game]);
				return null;
			},
			writeEndingActionListeners: () => undefined,
			paintEndingVisibility: () => undefined,
			paintEndingScreen: () => undefined,
			stopEndCeremonyTimers: () => undefined,
			scrollToPageTop: () => calls.push("scroll"),
			readEndingHeading: () => "heading",
			focusPlay: (heading) => calls.push(["focus", heading]),
		},
	);
	const table = { game: "flash", seats: [{ id: "p1" }] };
	return render(table)
		.then(() => {
			assert.deepEqual(calls, []);
			return render({ ...table, report: { groups: [], winners: [] } }, false);
		})
		.then(() => {
			assert.deepEqual(calls, [
				["draw", "flash"],
				"scroll",
				["focus", "heading"],
			]);
		});
});
