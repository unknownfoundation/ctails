import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { pressNext } from "../support/live-table.mjs";

const registerPutsOnlyGoldOutlineActiveCases = ({
	caseWidths,
	caseFlash,
	open,
	read,
	inks,
	near,
	caseNextTurnPresses,
	liveBindings,
	visible,
}) => {
	test("puts the only gold outline on the active plate and draws every portrait alike", async () => {
		for (const width of caseWidths)
			for (const query of [
				"?screen=table&game=collect&state=your-turn",
				"?screen=table&game=ladder&state=your-turn",
				`${caseFlash}&seats=3`,
				"?screen=table&game=last-card&state=your-turn",
			]) {
				await open(query, width);
				const verifyRing = async () => {
					const marks = await read(inks);
					assert.deepEqual(
						marks.filter((mark) => mark.width > 0).map((mark) => mark.acting),
						[true],
						`${query} ${width}`,
					);
					const actor = marks.find((mark) => mark.acting);
					const gold = await read(() => {
						const probe = document.createElement("span");
						probe.style.color = "var(--gold)";
						document.querySelector("#table").append(probe);
						const color = getComputedStyle(probe).color;
						probe.remove();
						return color;
					});
					assert.ok(
						near(actor.width, 3) &&
							actor.color === gold &&
							marks.every(
								(mark) =>
									mark.centred && !mark.portraitRing && mark.opacity === "1",
							),
						JSON.stringify(marks),
					);
					return actor.seat;
				};
				const first = await verifyRing();
				let next = first;
				for (
					let press = 0;
					press < caseNextTurnPresses && next === first;
					press++
				) {
					assert.ok(
						await pressNext(liveBindings.page, { settled: true }),
						`${query} has a move to the next seat`,
					);
					next = await read(
						() =>
							document.querySelector('.seat[aria-current="true"]')?.dataset
								.seat,
					);
				}
				assert.ok(next && next !== first, `${query} passes the turn`);
				assert.equal(await verifyRing(), next);
			}
	});

	test("leaves the Ladder stock uncaptioned and Last card discard empty", async () => {
		for (const width of caseWidths) {
			await open("?screen=table&game=ladder&state=your-turn", width);
			assert.equal(await visible(".heap .deck-label"), 0);
			assert.equal(await visible(".deck .stack"), 1);
			await open("?screen=table&game=last-card&state=your-turn", width);
			assert.equal(await visible(".pile-stack .card, .pile-stack .under"), 0);
		}
	});
};

const registerUsesDrawnSetSignsEffectCases = ({
	caseWidths,
	open,
	read,
	openRules,
	casePhone,
	liveBindings,
	visible,
}) => {
	test("uses drawn Set A signs on effect corners and rule specimens", async () => {
		for (const width of caseWidths) {
			await open("?screen=table&game=last-card&state=ace-answered", width);
			const sign = await read(() =>
				document
					.querySelector('.last-card-face[data-kind="ace"] .effect-corner use')
					?.getAttribute("href"),
			);
			assert.equal(sign, "#effect-reverse");
			await openRules("last-card", width);
			const marks = await read(() => [
				...new Map(
					[...document.querySelectorAll(".game-cards .card [data-effect]")].map(
						(mark) => [
							mark.dataset.effect,
							[
								mark.dataset.effect,
								mark.querySelector("use")?.getAttribute("href") ??
									mark.textContent,
							],
						],
					),
				).values(),
			]);
			assert.deepEqual(marks, [
				["jack", "#effect-skip"],
				["queen", "−1"],
				["king", "+2"],
				["ace", "#effect-reverse"],
			]);
			const joker = await read(() => {
				const card = document.querySelector(
					'.game-cards .card[data-kind="joker"]',
				);
				return {
					stars: card.querySelector(".corner").textContent.trim(),
					effects: card.querySelectorAll("[data-effect], .corner .sign").length,
					art: card.querySelector(".field .art use").getAttribute("href"),
				};
			});
			assert.deepEqual(joker, {
				stars: "★",
				effects: 0,
				art: "#game-icon-moth",
			});
			await open(
				"?screen=table&game=last-card&state=ace-answered&seats=2",
				width,
			);
			assert.equal(
				await read(() =>
					document
						.querySelector(".pile .effect-sign use")
						?.getAttribute("href"),
				),
				"#effect-again",
			);
		}
	});

	test("gives the painted ladybird six legs and two feelers", async () => {
		for (const width of caseWidths) {
			await open("?screen=table&game=last-card&state=question", width);
			const limbs = await read(() =>
				["legs", "feelers"].map(
					(part) =>
						document.querySelectorAll(
							`#game-icon-ladybird [data-part="${part}"] path`,
						).length,
				),
			);
			assert.deepEqual(limbs, [6, 2]);
			if (width === casePhone) {
				assert.ok(
					await pressNext(liveBindings.page),
					"Advance the opening question",
				);
				await liveBindings.page.js(`(() => {
          const seat=[...document.querySelectorAll('.seat:not([hidden])')].find(el=>el.querySelector('.art[data-art="ladybird"]'));
          const toggle=seat?.querySelector('.hand-toggle');
          if (toggle?.checkVisibility() && toggle.getAttribute('aria-expanded')==='false') toggle.click();
        })()`);
			}
			assert.equal(
				await visible('.last-card-face .art[data-art="ladybird"]'),
				1,
			);
		}
	});
};

const registerNamesOpensWarningSecondsGameCases = ({
	caseWidths,
	open,
	read,
	caseDesktop,
	casePhone,
	caseFlash,
	near,
	modelledLargeBoard,
}) => {
	test("names and opens the warning at 30 seconds in each game", async () => {
		for (const width of caseWidths)
			for (const game of ["collect", "ladder", "flash", "last-card"]) {
				const query = `?screen=table&game=${game}&state=question&seconds-left=30`;
				await open(query, width);
				assert.equal(
					await read(() =>
						document
							.querySelector("#question-window .timer-word")
							?.textContent.trim(),
					),
					"30 s left",
					query,
				);
			}
	});

	test("fits the entire desktop Management word inside the Flash band", async () => {
		for (const width of [caseDesktop, casePhone]) {
			await open(`${caseFlash}&seats=3`, width);
			const sizing = await read(() => {
				const text = [
					...document.querySelectorAll(".flash-board .caption-text"),
				].find((label) => label.textContent.trim() === "Management");
				const range = document.createRange(),
					band = text.closest(".caption"),
					card = band.closest(".card");
				range.selectNodeContents(text);
				return {
					width: card.offsetWidth,
					band: band.offsetWidth,
					content: text.getBoundingClientRect().width,
					ink: range.getBoundingClientRect().width,
				};
			});
			assert.ok(
				sizing.ink <= sizing.content + 0.1 && sizing.band === sizing.width,
				JSON.stringify(sizing),
			);
			if (width === caseDesktop)
				assert.ok(near(sizing.width, (await modelledLargeBoard()).cardWidth));
		}
	});
};

export const registerPlateStockAndClockCases = ({
	widths: caseWidths,
	flash: caseFlash,
	open,
	read,
	inks,
	near,
	nextTurnPresses: caseNextTurnPresses,
	visible,
	openRules,
	phone: casePhone,
	desktop: caseDesktop,
	modelledLargeBoard,
	liveBindings,
}) => {
	registerPutsOnlyGoldOutlineActiveCases({
		caseWidths,
		caseFlash,
		open,
		read,
		inks,
		near,
		caseNextTurnPresses,
		liveBindings,
		visible,
	});

	registerUsesDrawnSetSignsEffectCases({
		caseWidths,
		open,
		read,
		openRules,
		casePhone,
		liveBindings,
		visible,
	});

	registerNamesOpensWarningSecondsGameCases({
		caseWidths,
		open,
		read,
		caseDesktop,
		casePhone,
		caseFlash,
		near,
		modelledLargeBoard,
	});
};
