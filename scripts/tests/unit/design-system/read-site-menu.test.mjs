import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildSiteMenu,
	checkMenuLabels,
} from "../../../design-system/read-site-menu.mjs";
import { renderMenuPage } from "../../../design-system/render-menu-page.mjs";
import { builtDocument } from "../../../../tests/fixtures/shared/built-document.mjs";

const OUTSIDE_LOAD = /https?:|\bimport\s|@import|url\(/;

const shelf = "orchard/index.html";

const about = "orchard/about.html";

const orchard = { site: "orchard", name: "Orchard", soundParameter: "sound" };

const buildOrchardMenu = (declarations) =>
	buildSiteMenu(
		{
			pages: { [shelf]: { params: { sound: {} } }, [about]: {} },
			...declarations,
		},
		{ ...orchard, colourGroups: [] },
	);

const offeredState = (choice, state) => ({
	page: shelf,
	state,
	group: choice === "empty-search" ? "search" : "main-page",
	choice,
	shows: `The shelf holds ${choice}.`,
});

it("lists the titled states by group in the menu's order and leaves the others out", () => {
	const { pageGroups, soundAddress } = buildOrchardMenu({
		states: [
			{ page: shelf, state: "" },
			offeredState("overview", "?state=ripe"),
			offeredState("empty-search", "?state=bare"),
			offeredState("about", "?state=green"),
		],
	});

	assert.deepEqual(
		pageGroups.map(({ title, choices }) => [
			title,
			choices.map(({ choice }) => choice),
		]),
		[
			["Main page", ["overview", "about"]],
			["Search", ["empty-search"]],
		],
	);
	assert.equal(soundAddress, `${shelf}?state=ripe`);
});

it("opens a frame with the sound off where the page reads that parameter and keeps the registered address beside it", () => {
	const { pageGroups, animationGroups } = buildOrchardMenu({
		states: [
			offeredState("overview", "?state=ripe"),
			{ ...offeredState("empty-search", ""), page: about },
		],
		animations: [
			{
				group: "main-page",
				choice: "page-opens",
				page: shelf,
				state: "",
				press: ".apple",
				plays: "falls",
			},
		],
	});
	const [[ripe], [page]] = pageGroups.map(({ choices }) => choices);

	assert.equal(ripe.address, `${shelf}?state=ripe`);
	assert.equal(ripe.quietAddress, `${shelf}?state=ripe&sound=off`);
	assert.equal(page.quietAddress, about);
	assert.deepEqual(animationGroups[0].choices, [
		{
			group: "main-page",
			choice: "page-opens",
			title: "Page opens",
			device: undefined,
			address: shelf,
			quietAddress: `${shelf}?sound=off`,
			press: ".apple",
			description: "falls",
		},
	]);
});

it("keeps the open entry when silencing a frame", () => {
	const { pageGroups } = buildOrchardMenu({
		states: [
			offeredState("overview", "#apple"),
			offeredState("about", "?search=green#pear"),
		],
	});

	assert.deepEqual(
		pageGroups[0].choices.map(({ quietAddress }) => quietAddress),
		[`${shelf}?sound=off#apple`, `${shelf}?search=green&sound=off#pear`],
	);
});

it("draws no list for a section a site has nothing for and writes registry words as text", () => {
	const menu = buildOrchardMenu({
		states: [offeredState("overview", "?state=ripe&search=2")],
	});
	menu.pageGroups[0].choices[0].title = 'Ripe <b> & "red"';
	const document = builtDocument(renderMenuPage([menu]));

	assert.deepEqual(
		document.querySelectorAll(".panel").map(({ dataset }) => dataset.section),
		["pages"],
	);
	const [choice] = document.querySelectorAll('[data-part="choice"]');
	assert.equal(choice.textContent, 'Ripe <b> & "red"');
	assert.equal(choice.dataset.open, `${shelf}?state=ripe&search=2`);
	assert.deepEqual(
		document
			.querySelectorAll('[data-part="section"]')
			.map(({ dataset }) => dataset.value),
		["pages"],
	);
});

it("loads nothing from another host", () => {
	const html = renderMenuPage([
		buildOrchardMenu({ states: [offeredState("overview", "")] }),
	]);

	assert.doesNotMatch(html, OUTSIDE_LOAD);
});

const DUPLICATE_CHOICE = /Duplicate main-page\/overview on orchard/;
const LOST_PAGE = /main-page\/overview.*orchard.*lost\.html/;
const BLANK_LABEL = /main-page/;
const NO_GROUP = /missing.*overview/;
const NO_RECORD = /table.*overview/;

it("names an offered choice missing from its own group", () => {
	assert.throws(
		() =>
			buildOrchardMenu({
				states: [{ ...offeredState("overview", ""), group: "missing" }],
			}),
		NO_GROUP,
	);
});

it("reports an unused label even when its choice has a record in another group", () => {
	const labels = {
		main: { title: "Main", choices: { overview: "Overview" } },
		table: { title: "Table", choices: { overview: "Overview" } },
	};
	assert.throws(
		() => checkMenuLabels([{ group: "main", choice: "overview" }], labels),
		NO_RECORD,
	);
});

it("refuses twins within a group but offers the same choice in two groups", () => {
	const waiting = { ...offeredState("waiting", "?search"), group: "search" };
	const setup = { ...waiting, state: "?setup", group: "quiz-setup" };
	assert.deepEqual(
		buildOrchardMenu({ states: [waiting, setup] }).pageGroups.map(
			(row) => row.group,
		),
		["search", "quiz-setup"],
	);
	assert.throws(
		() =>
			buildOrchardMenu({
				states: [
					offeredState("overview", ""),
					offeredState("overview", "?search"),
				],
			}),
		DUPLICATE_CHOICE,
	);
});

it("names an unregistered page with its site and choice", () => {
	assert.throws(
		() =>
			buildOrchardMenu({
				states: [{ ...offeredState("overview", ""), page: "lost.html" }],
			}),
		LOST_PAGE,
	);
});

it("refuses an empty group and blank words", () => {
	const record = offeredState("overview", "");
	const main = { title: "Main", choices: { overview: "Overview" } };
	for (const group of [
		{ ...main, title: " " },
		{ ...main, choices: { overview: "" } },
		{ ...main, choices: {} },
	])
		assert.throws(
			() => checkMenuLabels([record], { "main-page": group }),
			BLANK_LABEL,
		);
});
