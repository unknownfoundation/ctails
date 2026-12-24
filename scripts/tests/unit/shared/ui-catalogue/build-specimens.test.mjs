import assert from "node:assert/strict";
import { it } from "node:test";
import { buildSourceFileReader } from "../../../../../src/shared/build/source-files.mjs";
import { buildSpecimens } from "../../../../shared/ui-catalogue/build-specimens.mjs";

const DIALOG_CLASS_SHEET_PATTERN = /<dialog class="dialog-sheet/;
const CLASS_PAGE_NOTICE_PATTERN = /class="page-notice/;
const DATA_ENTER_PATTERN = /data-enter/;
const DATA_LEAVE_PATTERN = /data-leave/;
const DATA_STATE_RIGHT_PATTERN = /data-state="right"/;
const CATALOGUE_FOCUS_PATTERN = /catalogue-focus/;
const BOUNDARY_HREF_HTTPS_PATTERN = /<a\b[^>]*href="https?:/;

it("draws the renderer's states and gives sample links inert addresses", () => {
	const sources = buildSourceFileReader();
	const rows = buildSpecimens({
		product: "cloudsoup",
		read: (path) => sources.read(path, "utf8"),
		embedAsset: () => "data:image/svg+xml;base64,AA==",
	});
	const choice = rows.find(({ name }) => name === "Choice");
	assert.match(
		choice.states.find(({ name }) => name === "Right").markup,
		DATA_STATE_RIGHT_PATTERN,
	);
	assert.match(
		choice.states.find(({ name }) => name === "Focus").markup,
		CATALOGUE_FOCUS_PATTERN,
	);
	const markup = rows
		.flatMap(({ states }) => states.map((state) => state.markup))
		.join("");
	assert.doesNotMatch(markup, BOUNDARY_HREF_HTTPS_PATTERN);
	assert.match(markup, DIALOG_CLASS_SHEET_PATTERN);
	assert.match(markup, CLASS_PAGE_NOTICE_PATTERN);
	const notice = rows.find(({ name }) => name === "Notice");
	assert.match(
		notice.states.find(({ name }) => name === "Entering").markup,
		DATA_ENTER_PATTERN,
	);
	assert.match(
		notice.states.find(({ name }) => name === "Leaving").markup,
		DATA_LEAVE_PATTERN,
	);
	const links = rows.find(({ name }) => name === "Source links");
	assert.equal(
		links.states.find(({ name }) => name === "Wrapped selection").behavior,
		"selection",
	);
});
