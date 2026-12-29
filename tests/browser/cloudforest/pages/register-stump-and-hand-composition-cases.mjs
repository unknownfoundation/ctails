import { test } from "../../shared/support/register-case.mjs";
import assert from "node:assert/strict";
import { openTable } from "../support/table-page.mjs";

const registerFitsPaintedStumpModelBoxCases = ({ liveBindings, read }) => {
	test("fits the painted stump to the model box on each desktop", async () => {
		for (const [width, height] of [
			[1440, 847],
			[1288, 607],
			[1024, 768],
			[1100, 700],
		]) {
			await openTable({
				page: liveBindings.page,
				query: "?screen=table&game=last-card&state=your-turn",
				width,
				height: height + 53,
			});
			const measured = await read(() => {
				const table = document.querySelector("#table").getBoundingClientRect();
				const stump = document.querySelector(".stump").getBoundingClientRect();
				const root = getComputedStyle(document.documentElement);
				return [
					table.width,
					table.height,
					stump.x - table.x,
					stump.y - table.y,
					stump.width,
					stump.height,
					root.getPropertyValue("--stump-width").trim(),
					root.getPropertyValue("--gutter").trim(),
				];
			});
			assert.deepEqual(measured, [
				width,
				height,
				0,
				0,
				width,
				height,
				"100%",
				"1.5rem",
			]);
		}
	});
	test("keeps the suit keys at their reference spacing across phone widths", async () => {
		for (const [width, padding, gap] of [
			[320, 8, 8],
			[359, 8, 8],
			[360, 16, 12],
			[391, 16, 12],
			[392, 16, 12],
		]) {
			await openTable({
				page: liveBindings.page,
				query: "?screen=table&game=last-card&state=suit-choice",
				width,
			});
			const suit = await read(() => {
				const sheet = document.querySelector(".name-suit");
				return [
					sheet.checkVisibility(),
					parseFloat(getComputedStyle(sheet).paddingInlineStart),
					parseFloat(getComputedStyle(sheet.querySelector(".suits")).gap),
				];
			});
			assert.deepEqual(suit, [true, padding, gap], String(width));
		}
	});
	test("gives tablet hands the full stacked-table width at their approved face size", async () => {
		for (const [width, face] of [
			[767, 104],
			[768, 72.5],
			[900, 85],
			[999, 94.4],
			[1023, 96.6],
		]) {
			await openTable({
				page: liveBindings.page,
				query: "?screen=table&game=last-card&state=your-turn",
				width,
			});
			const measured = await read(() => {
				const seat = document.querySelector(".seat.is-turn");
				const hand = seat.querySelector(".hand");
				return {
					width: hand.getBoundingClientRect().width,
					face: parseFloat(getComputedStyle(hand.querySelector(".card")).width),
					display: getComputedStyle(hand).display,
				};
			});
			assert.ok(
				Math.abs(measured.face - face) <= 0.15,
				`${width} px viewport, ${measured.face} px face`,
			);
			assert.ok(measured.width >= width - 24, JSON.stringify(measured));
			assert.equal(measured.display, "flex");
		}
	});
};

export const registerStumpAndHandCompositionCases = ({
	read,
	liveBindings,
}) => {
	registerFitsPaintedStumpModelBoxCases({ liveBindings, read });
	const createKeepHandMarksPlateWordsUncoveredCase =
		({ width, height }) =>
		async () => {
			for (const address of [
				"?screen=table&game=last-card&state=your-turn",
				"?screen=table&game=ladder&state=your-turn",
				"?screen=table&game=collect&state=your-turn",
				"?screen=table&game=flash&state=your-turn&seats=4",
			]) {
				await openTable({
					page: liveBindings.page,
					query: address,
					width,
					height,
				});
				await liveBindings.page.settle();
				const marks = await read(async () => {
					await document.fonts.ready;
					const rows = [...document.querySelectorAll(".seat .hand")];
					const slides = rows
						.flatMap((row) => row.getAnimations({ subtree: true }))
						.filter((animation) =>
							Number.isFinite(animation.effect.getComputedTiming().endTime),
						);
					await Promise.all(
						slides.map((animation) =>
							animation.finished.catch((error) => {
								if (error.name !== "AbortError") throw error;
							}),
						),
					);
					const hits = (owner, box) =>
						[0.2, 0.5, 0.8].every((share) =>
							owner.contains(
								document.elementFromPoint(
									box.left + box.width * share,
									box.top + box.height / 2,
								),
							),
						);
					const failures = [];
					const plates = [
						...document.querySelectorAll(".seat:not([hidden]) .plate"),
					];
					const isPlateTextVisible = (node) => {
						if (
							!node.textContent.trim() ||
							node.parentElement.closest(".visually-hidden,[hidden]") ||
							!node.parentElement.checkVisibility()
						)
							return false;
						return true;
					};

					const checkPlateTextNode = ({ node, plate, outer }) => {
						if (!isPlateTextVisible(node)) return;
						const range = document.createRange();
						range.selectNodeContents(node);
						for (const box of range.getClientRects()) {
							if (
								box.left < outer.left - 1 ||
								box.right > outer.right + 1 ||
								!hits(plate, box)
							)
								failures.push(node.textContent);
						}
					};

					const checkPlateText = (plate) => {
						plate.scrollIntoView({ block: "center" });
						const outer = plate.getBoundingClientRect();
						const walker = document.createTreeWalker(
							plate,
							NodeFilter.SHOW_TEXT,
						);
						for (let node = walker.nextNode(); node; node = walker.nextNode()) {
							checkPlateTextNode({ node, plate, outer });
						}
					};

					for (const plate of plates) {
						checkPlateText(plate);
					}
					const hands = [
						...document.querySelectorAll(".seat:not([hidden]) .hand"),
					].filter((hand) => hand.checkVisibility());
					const corners = hands.flatMap((hand) => [
						...hand.querySelectorAll("li:not(.gone,.drawn) .corner"),
					]);
					const checkCornerMark = (corner) => {
						const owner = corner.closest("li");
						const rail = corner.closest(".hand");
						corner.scrollIntoView({
							block: "center",
							inline: "center",
							behavior: "instant",
						});
						if (rail.hasAttribute("data-hand-scroll")) {
							const mark = corner.getBoundingClientRect(),
								track = rail.getBoundingClientRect();
							rail.scrollLeft +=
								(mark.left + mark.right - track.left - track.right) / 2;
						}
						const bounds = corner.getBoundingClientRect();
						const comparable = owner.parentElement.querySelector(
							"li:not(.gone,.drawn):last-child .corner",
						);
						const sameSize =
							!comparable ||
							getComputedStyle(comparable).fontSize ===
								getComputedStyle(corner).fontSize;
						if (!(sameSize && hits(owner, bounds)))
							failures.push(corner.closest(".card").getAttribute("aria-label"));
					};

					for (const corner of corners) {
						checkCornerMark(corner);
					}
					return { plates: plates.length, corners: corners.length, failures };
				});
				assert.equal(marks.plates, 4, address);
				if (!address.includes("screen=table&game=flash&state=your-turn"))
					assert.ok(marks.corners > 1, address);
				assert.deepEqual(marks.failures, [], address);
			}
		};
	for (const [width, height] of [
		[360, 740],
		[767, 900],
		[768, 900],
		[999, 900],
		[1000, 900],
		[1024, 768],
		[1199, 800],
		[1200, 800],
		[1280, 800],
		[1440, 900],
		[1920, 1080],
	]) {
		test(
			`keep hand marks and plate words uncovered at ${width}×${height}`,
			createKeepHandMarksPlateWordsUncoveredCase({ width, height }),
		);
	}
};
