// Setup choices and field actions stay with the controls the player uses.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	isBlockingDialogOpen,
	isSetupHidden,
	isSetupOpenerAvailable,
	readAssignedAnimal,
	readCheckedSetupValue,
	readGameCard,
	readNameOfField,
	readNameSuggestions,
	readOpenerPortrait,
	readSelectedGame,
	readSetupControls,
	readSetupDialogHeading,
	readSetupOpener,
	readSetupPage,
	readSetupPortraits,
	readSetupSeatCount,
	readSetupWays,
	readSuggestedNames,
	bindGameChoiceListener,
	bindPlayerNameListeners,
	bindPortraitChoiceListeners,
	bindSetupFieldListeners,
} from "../../../../../../src/cloudforest/features/setup/adapters/setup-controls.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

const setupPage = () =>
	builtDocument(`
		<html><body>
			<section id="setup">
				<button id="catalogue-caption">About the games</button>
				<article class="game" data-game="ladder">
					<button class="game-open" data-game="ladder"><span>Ladder</span></button>
				</article>
				<article class="game" data-game="flash">
					<button class="game-open" data-game="flash"><span>Flash</span></button>
				</article>
			</section>
			<dialog id="set" open data-game="flash" data-page="2" data-seats="2"
				data-ways="pick aloud" data-names="Ash||Birch|Cedar|">
				<h2 id="set-heading">Set the table</h2>
				<h3 id="page-2-heading">The players</h3>
				<input type="radio" name="seats" value="1">
				<input type="radio" name="seats" value="2" checked>
				<input type="radio" name="timer" value="30">
				<input type="radio" name="answers" value="pick">
				<input type="radio" name="captions" value="on">
				<li>
					<button class="draw-animal"><img data-animal="fox"></button>
					<span class="name-field">
						<textarea class="name-in" id="player-name-1"></textarea>
						<button class="draw-name">Draw another name</button>
					</span>
				</li>
				<li>
					<button class="draw-animal"><img data-animal="hare"></button>
					<textarea class="name-in" id="player-name-2"></textarea>
				</li>
				<button class="set-back"><span>Back</span></button>
				<button class="set-next"><span>Next</span></button>
			</dialog>
			<div id="portrait-choices">
				<button disabled class="portrait-option" data-portrait="hare"><span>Hare</span></button>
				<button class="portrait-option" data-portrait="owl"><span>Owl</span></button>
			</div>
		</body></html>
	`);

const select = (selector, scope) => scope.querySelector(selector);
const selectAll = (selector, scope) => scope.querySelectorAll(selector);

it("reads the mounted setup controls, selected settings and current heading", () => {
	const page = setupPage();
	const { dialog, portraits, options } = readSetupControls(page, selectAll);

	assert.equal(dialog.id, "set");
	assert.equal(portraits.id, "portrait-choices");
	assert.deepEqual(
		options.map((option) => option.dataset.portrait),
		["hare", "owl"],
	);
	assert.equal(
		readCheckedSetupValue((selector) => select(selector, dialog), "seats"),
		"2",
	);
	assert.equal(
		readCheckedSetupValue((selector) => select(selector, dialog), "timer"),
		"",
	);
	assert.equal(readSetupSeatCount(dialog), "2");
	assert.equal(readSetupWays(dialog), "pick aloud");
	assert.equal(readSelectedGame(dialog), "flash");
	assert.equal(readSetupPage(dialog), "2");
	assert.equal(readSetupDialogHeading(page).textContent, "Set the table");
	assert.equal(
		readSetupDialogHeading(page, "page-2").textContent,
		"The players",
	);
	assert.equal(isSetupHidden(dialog), false);
	assert.equal(isBlockingDialogOpen(dialog), true);
	dialog.open = false;
	dialog.hidden = true;
	assert.equal(isSetupHidden(dialog), true);
	assert.equal(isBlockingDialogOpen(dialog), false);
	portraits.remove();
	assert.deepEqual(readSetupControls(page, selectAll).options, []);
});

it("finds the requested game card and reads the connected opener's portrait", () => {
	const page = setupPage();
	const setup = page.getElementById("setup");
	const ladder = readGameCard(setup, select, "ladder");
	const portrait = page.querySelector(".draw-animal");

	assert.equal(ladder.textContent, "Ladder");
	portrait.focus();
	assert.equal(readSetupOpener(page), portrait);
	assert.equal(isSetupOpenerAvailable(page, portrait), true);
	assert.equal(isSetupOpenerAvailable(page, page.body), false);
	assert.equal(readAssignedAnimal(readOpenerPortrait(portrait, select)), "fox");
	assert.deepEqual(
		readSetupPortraits(page.getElementById("set"), selectAll).map(
			readAssignedAnimal,
		),
		["fox", "hare"],
	);
	portrait.remove();
	assert.equal(isSetupOpenerAvailable(page, portrait), false);
});

it("routes a game card's nested click to that game's opener", async () => {
	const page = setupPage();
	const setup = page.getElementById("setup");
	const choices = [];
	const flash = setup.querySelector('[data-game="flash"] .game-open');

	bindGameChoiceListener(setup, (game, opener) => choices.push([game, opener]));
	await page.getElementById("catalogue-caption").click();
	assert.deepEqual(choices, []);
	await flash.querySelector("span").click();

	assert.deepEqual(choices, [["flash", flash]]);
});

it("routes field changes to the draft, player names and seat settings", async () => {
	const page = setupPage();
	const dialog = page.getElementById("set");
	const calls = [];

	page.getElementById("player-name-1").value = "Avery";
	page.getElementById("player-name-2").value = "River";
	bindSetupFieldListeners({
		dialog,
		selectElements: selectAll,
		seatsParameter: "seats",
		listeners: {
			onChange: () => calls.push(["change"]),
			onNames: (names) => calls.push(["names", names]),
			onSeats: () => calls.push(["seat settings"]),
		},
	});
	assert.deepEqual(
		dialog
			.querySelectorAll(".draw-animal img")
			.map((image) => image.dataset.defaultAnimal),
		["fox", "hare"],
	);

	await page.getElementById("player-name-2").fire("change");
	await dialog.querySelector('[name="captions"]').fire("change");
	for (const name of ["seats", "timer", "answers"])
		await dialog.querySelector(`[name="${name}"]`).fire("change");

	assert.deepEqual(calls, [
		["change"],
		["names", ["Avery", "River"]],
		["change"],
		["seat settings"],
		["change"],
		["seat settings"],
		["change"],
		["seat settings"],
		["change"],
	]);
});

it("carries back and next pointer intents from their nested controls", async () => {
	const dialog = setupPage().getElementById("set");
	const controls = [];

	bindSetupFieldListeners({
		dialog,
		selectElements: selectAll,
		seatsParameter: "seats",
		listeners: {
			onPointer: (event, back, next) =>
				controls.push([
					event.target.textContent,
					back()?.className ?? null,
					next()?.className ?? null,
				]),
		},
	});
	await dialog.querySelector(".set-back span").click();
	await dialog.querySelector(".set-next span").click();

	assert.deepEqual(controls, [
		["Back", "set-back", null],
		["Next", null, "set-next"],
	]);
});

it("prevents default dialog cancellation before dispatching its intent", () => {
	const dialog = new EventTarget();
	const event = new Event("cancel", { cancelable: true });
	const cancellations = [];

	bindSetupFieldListeners({
		dialog,
		selectElements: () => [],
		seatsParameter: "seats",
		listeners: {
			onCancel: () => cancellations.push(event.defaultPrevented),
		},
	});
	dialog.dispatchEvent(event);

	assert.deepEqual(cancellations, [true]);
});

it("opens the selected seat's portrait choices and refuses a held portrait", async () => {
	const page = setupPage();
	const dialog = page.getElementById("set");
	const choices = page.getElementById("portrait-choices");
	const secondSeat = dialog.querySelectorAll(".draw-animal")[1];
	const opened = [];
	const selected = [];

	bindPortraitChoiceListeners({
		dialog,
		choices,
		selectElements: selectAll,
		onOpen: (opener) => opened.push(opener),
		onSelect: (portrait) => selected.push(portrait),
	});
	await secondSeat.click();
	await choices.querySelector('[data-portrait="hare"] span').fire("click");
	assert.deepEqual(selected, []);
	await choices.querySelector('[data-portrait="owl"] span').click();

	assert.deepEqual(opened, [secondSeat]);
	assert.deepEqual(selected, ["owl"]);
});

it("uses typed names or placeholders and excludes the current field from taken suggestions", () => {
	const page = setupPage();
	const dialog = page.getElementById("set");
	const first = page.getElementById("player-name-1");
	const second = page.getElementById("player-name-2");

	first.placeholder = "Ash";
	first.value = " \t";
	second.placeholder = "Birch";
	second.value = " River ";

	assert.deepEqual(readSuggestedNames(dialog), ["Ash", "Birch", "Cedar"]);
	assert.equal(readNameOfField(first), "Ash");
	assert.equal(readNameOfField(second), "River");
	assert.deepEqual(readNameSuggestions(dialog, selectAll, first), {
		placeholder: "Ash",
		taken: ["River"],
	});
});

it("normalizes typed names, caps them on blur and clears the typed value after a draw", async () => {
	const page = setupPage();
	const dialog = page.getElementById("set");
	const first = page.getElementById("player-name-1");
	const calls = [];

	bindPlayerNameListeners({
		dialog,
		findElement: select,
		selectElements: selectAll,
		listeners: {
			onName: (field) => calls.push(["name", field.id, field.value]),
			onDraw: (field) => calls.push(["draw", field.id, field.value]),
			onDrawn: () => calls.push(["drawn"]),
			cappedName: (name) => name.slice(0, 4),
		},
	});
	first.value = "Ash\r\nTree";
	await first.fire("input");
	await first.fire("blur");
	await dialog.querySelector(".draw-name").click();

	assert.deepEqual(calls, [
		["name", "player-name-1", "Ash Tree"],
		["name", "player-name-1", "Ash "],
		["draw", "player-name-1", "Ash "],
		["name", "player-name-1", ""],
		["drawn"],
	]);
	assert.equal(first.value, "");
});
