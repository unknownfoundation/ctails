import assert from "node:assert/strict";
import { it } from "node:test";
import { buildSiteMenu } from "../../../design-system/read-site-menu.mjs";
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
			choices.map(({ key }) => key),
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
			key: "page-opens",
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
			offeredState("about", "?q=green#pear"),
		],
	});

	assert.deepEqual(
		pageGroups[0].choices.map(({ quietAddress }) => quietAddress),
		[`${shelf}?sound=off#apple`, `${shelf}?q=green&sound=off#pear`],
	);
});

it("draws no list for a section a site has nothing for and writes registry words as text", () => {
	const menu = buildOrchardMenu({
		states: [offeredState("overview", "?state=ripe&q=2")],
	});
	menu.pageGroups[0].choices[0].title = 'Ripe <b> & "red"';
	const document = builtDocument(renderMenuPage([menu]));

	assert.deepEqual(
		document.querySelectorAll(".panel").map(({ dataset }) => dataset.section),
		["pages"],
	);
	const [choice] = document.querySelectorAll('[data-part="choice"]');
	assert.equal(choice.textContent, 'Ripe <b> & "red"');
	assert.equal(choice.dataset.open, `${shelf}?state=ripe&q=2`);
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
