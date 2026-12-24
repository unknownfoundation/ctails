// Hold the built register to the family source, control and reading contracts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import { readTextContent } from "../../../src/shared/build/html.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import {
	all,
	byId,
	page,
} from "../../fixtures/cloudsunset/adoption-fixture.mjs";
import { links } from "../../fixtures/cloudsunset/entry-link-fixture.mjs";
import { elementDescendants as elements } from "../../support/cloudsunset/element-descendants.mjs";
import { readSunsetFile as read } from "../../support/cloudsunset/read-sunset-file.mjs";

const NOTHING_HERE_YET_PATTERN = /Nothing here yet/;

const ENDS_BAR_GAP_VAR_PATTERN = /\.ends-bar\s*\{[^}]*gap:\s*var\(--list-gap\)/;

const NEXT_LIST_GAP_VAR_PATTERN =
	/\.next-list\s*\{[^}]*gap:\s*var\(--list-gap\)/;

const NEXT_LIST_GRID_TEMPLATE_PATTERN =
	/\.next-list\s*\{[^}]*grid-template-rows/;

const OL_UL_DL_DD_PATTERN = /p, ol, ul, dl, dd, figure\s*\{/;

const SHEET_SHADOW_COLOUR_PATTERN = /--sheet-shadow-colour/;

const NEXT_LIST_LI_DATA_PATTERN =
	/\.next-list\s*>\s*li\[data-end\]:not\(\[hidden\]\)\s*(?:,[^{}]*)?\{[^}]*display:\s*grid\s*(?:;|\})/;

const WHITESPACE_PATTERN = /\s+/;

const FIND_INPUT_BORDER_RADIUS_PATTERN =
	/\.find input\s*\{[^}]*border-radius:\s*var\(--radius-1\)/;

const css = read("../../dist/cloudsunset/cloudsunset.css");

it("names and describes the date range with the day and the move instructions", () => {
	const dial = byId("when");
	assert.equal(
		readTextContent(byId(dial.attributes["aria-labelledby"])),
		"Date",
	);
	assert.ok(dial.attributes["aria-valuetext"]);
	assert.equal(
		readTextContent(byId(dial.attributes["aria-describedby"])),
		"Drag the sun to another day. Arrow keys work too.",
	);
	assert.ok(readTextContent(page).includes("Day shown"));
	const caption = all.find((node) => node.attributes.class === "dial-label");
	assert.equal(caption?.name, "label");
	assert.equal(caption.attributes.for, dial.attributes.id);
	assert.ok(elements(caption).some((node) => node.name === "time"));
});

it("omits a duplicate empty message", () => {
	assert.doesNotMatch(readTextContent(page), NOTHING_HERE_YET_PATTERN);
});

it("draws the check-day and empty-finder actions with one family button face each", () => {
	for (const id of ["back", "find-empty"]) {
		assert.ok(
			elements(byId(id)).some(
				(node) =>
					node.name === "button" &&
					node.children.some((child) => child.name === "span"),
			),
		);
	}
});

it("uses the family wrapping and spacing roles for the finder and dated lists", () => {
	const classes = (name) =>
		all.filter((node) =>
			node.attributes.class?.split(WHITESPACE_PATTERN).includes(name),
		);
	assert.equal(classes("ends-bar").length, 1);
	assert.equal(classes("next-list").length, 1);
	assert.deepEqual(links(byId("finder")), []);
	assert.equal(byId("find-input").name, "input");
	assert.match(css, FIND_INPUT_BORDER_RADIUS_PATTERN);
	assert.match(css, ENDS_BAR_GAP_VAR_PATTERN);
	assert.match(css, NEXT_LIST_GAP_VAR_PATTERN);
	assert.doesNotMatch(css, NEXT_LIST_GRID_TEMPLATE_PATTERN);
});

it("takes shared colour and hidden text roles from the family", () => {
	const palette = readSourceRecord(read("styles/tokens.mjs"));
	const shared = new Set([
		"--ground",
		"--surface",
		"--ink",
		"--ink-soft",
		"--link",
		"--focus",
	]);
	const names = palette.items
		.flatMap(({ tokens }) => tokens ?? [])
		.map(({ name }) => name);
	assert.deepEqual(
		names.filter((name) => shared.has(name)),
		[],
	);
	assert.ok(
		all.some((node) => node.attributes.class === "visually-hidden copy-spaces"),
	);
	assert.equal(css.match(/[{},]\.visually-hidden(?=[{,])/g)?.length, 1);
	assert.doesNotMatch(css, OL_UL_DL_DD_PATTERN);
});

it("casts the shadow of a window in the palette’s shadow token, from the family, with no colour of its own", () => {
	const declared = [...css.matchAll(/--sheet-shadow:\s*([^;}]+)[;}]/g)].map(
		([, value]) => value.trim(),
	);
	assert.ok(declared.length > 0, "the stylesheet names the shadow of a window");
	assert.ok(
		declared.at(-1).endsWith("var(--shadow)"),
		"the last word on it is the palette’s shadow",
	);
	assert.doesNotMatch(css, SHEET_SHADOW_COLOUR_PATTERN);
});

it("publishes the three nearest deadlines", () => {
	const NEXT_DEADLINE_COUNT = 3;
	const checkedOn = JSON.parse(
		read("../../data/cloudsunset/register/index.json"),
	).checkedOn;
	const entries = JSON.parse(
		read("../../data/cloudsunset/register/entries.json"),
	);
	const expected = entries
		.filter(({ record }) => record.ends > checkedOn)
		.sort(
			(a, b) =>
				a.record.ends.localeCompare(b.record.ends) ||
				a.record.name.localeCompare(b.record.name),
		)
		.slice(0, NEXT_DEADLINE_COUNT)
		.map(({ id, record }) => [`#${id}`, record.name, record.ends]);
	assert.equal(expected.length, NEXT_DEADLINE_COUNT);
	const list = all.find((node) => node.attributes.class === "next-list");
	const shown = list.children.filter(
		(node) => node.name === "li" && !Object.hasOwn(node.attributes, "hidden"),
	);
	assert.equal(shown.length, expected.length);
	assert.deepEqual(
		shown.map((node) => {
			const [link] = links(node);
			const day = elements(node).find((child) => child.name === "time");
			return [
				link.attributes.href,
				readTextContent(link),
				day.attributes.datetime,
			];
		}),
		expected,
	);
	assert.match(css, NEXT_LIST_LI_DATA_PATTERN);
});

it("defines every stylesheet custom property read without a fallback", () => {
	const stylesheet = css.replace(/\/\*[\s\S]*?\*\//g, "");
	const script = readFileSync(
		findScriptAddress(resolveSourceUrl("dist/cloudsunset/sunset.js")),
		"utf8",
	);
	const definitions = new Set(
		[
			...stylesheet.matchAll(/(--[\w-]+)\s*:/g),
			...all.flatMap((node) => [
				...(node.attributes.style ?? "").matchAll(/(--[\w-]+)\s*:/g),
			]),
			...script.matchAll(/setProperty\(["'](--[\w-]+)/g),
		].map(([, name]) => name),
	);
	const unbound = [...stylesheet.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)]
		.map(([, name]) => name)
		.filter((name) => !definitions.has(name));
	assert.deepEqual([...new Set(unbound)], []);
});
