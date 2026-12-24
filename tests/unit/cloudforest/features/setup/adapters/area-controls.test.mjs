// The area controls read the offer and route settings by their source.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	isAreaPressed,
	readAreaChips,
	readAreaId,
	readOfferDialog,
	readPortraitOption,
	readPreferredSeats,
	readStartButton,
	bindAreaSettingListeners,
} from "../../../../../../src/cloudforest/features/setup/adapters/area-controls.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

const offerPage = () =>
	builtDocument(`
		<button class="chip" data-area="compute">Outside the offer</button>
		<dialog id="set" data-game="ladder" data-page="3">
			<div class="areas">
				<button class="chip" data-area="storage" aria-pressed="true">Storage</button>
				<button class="chip" data-area="databases" aria-pressed="false">Databases</button>
			</div>
			<input name="length" value="10">
			<input name="timer" value="30">
			<input type="radio" name="seats" value="2">
			<input type="radio" name="seats" value="4" checked>
			<input type="radio" name="captions" value="on" checked>
			<button id="start">Start</button>
			<button class="portrait-option" data-portrait="hare">Hare</button>
		</dialog>
	`);

const select = (selector, scope) => scope.querySelector(selector);
const selectAll = (selector, scope) => scope.querySelectorAll(selector);

it("reads area IDs and pressed states only from the offer's area box", () => {
	const page = offerPage();
	const dialog = page.getElementById("set");
	const { box, chips } = readAreaChips(dialog, select, selectAll);

	assert.equal(box, dialog.querySelector(".areas"));
	assert.deepEqual(chips.map(readAreaId), ["storage", "databases"]);
	assert.deepEqual(chips.map(isAreaPressed), [true, false]);
	assert.deepEqual(
		readAreaChips(page.createElement("section"), select, selectAll),
		{
			box: null,
			chips: [],
		},
	);
});

it("routes area clicks, length and timer changes, and the seat change to their respective intents", async () => {
	const page = offerPage();
	const dialog = page.getElementById("set");
	const calls = [];

	for (const input of dialog.querySelectorAll("input"))
		input.name = input.getAttribute("name");
	bindAreaSettingListeners({
		dialog,
		selectElements: selectAll,
		chips: dialog.querySelectorAll(".areas .chip"),
		seatsParameter: "seats",
		listeners: {
			onLength: (length) => calls.push(["length", length]),
			onOffer: () => calls.push(["offer"]),
			onArea: (id) => calls.push(["area", id]),
			onSeats: () => calls.push(["seats"]),
		},
	});
	await page.querySelector('[data-area="compute"]').click();
	await dialog.querySelector('[data-area="storage"]').click();
	await dialog.querySelector('[data-area="databases"]').click();
	await dialog.querySelector('[name="captions"]').fire("change");
	await dialog.querySelector('[name="length"]').fire("change");
	await dialog.querySelector('[name="timer"]').fire("change");
	await dialog.querySelector('[name="seats"]').fire("change");

	assert.deepEqual(calls, [
		["area", "storage"],
		["area", "databases"],
		["length", 10],
		["offer"],
		["seats"],
		["offer"],
	]);
});

it("uses the default seat selection even after the visible choice changes", async () => {
	const page = offerPage();
	const dialog = page.getElementById("set");

	for (const input of dialog.querySelectorAll('input[name="seats"]'))
		input.defaultChecked = input.checked;
	await dialog.querySelector('input[value="2"]').click();

	assert.equal(dialog.querySelector('input[name="seats"]:checked').value, "2");
	assert.equal(readPreferredSeats(dialog, selectAll, "seats"), "4");
	assert.equal(readPreferredSeats(dialog, selectAll, "timer"), undefined);
});

it("reads the offer's game, page, visibility, portrait and start control", () => {
	const page = offerPage();
	const dialog = page.getElementById("set");

	assert.deepEqual(readOfferDialog(dialog), {
		game: "ladder",
		showsOffer: true,
		page: "3",
	});
	dialog.hidden = true;
	assert.equal(readOfferDialog(dialog).showsOffer, false);
	assert.equal(
		readPortraitOption(dialog.querySelector(".portrait-option")),
		"hare",
	);
	assert.equal(readStartButton(page).textContent, "Start");
});
