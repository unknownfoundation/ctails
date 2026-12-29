import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { tableWithSeats } from "../support/table-page.mjs";
import { startGame, waitForReadyTable } from "../support/live-table.mjs";

const checkOpenTableWithSeatsCaseFlashSeatsWidth = async ({
	open,
	caseFlash,
	seats,
	width,
	read,
	flashGrid,
	casePhone,
	near,
	caseDesktop,
	modelledLargeBoard,
	liveBindings,
}) => {
	await open(tableWithSeats(caseFlash, seats), width);
	const grid = await read(flashGrid);
	if (width === casePhone || seats === 3)
		assert.ok(near(grid.gap, 6), `${width} ${seats} gap ${grid.gap}`);
	assert.equal(grid.count, seats === 3 ? 30 : 20);
	assert.ok(grid.points && grid.sideways === 0, JSON.stringify(grid));
	if (width === caseDesktop && seats === 3) {
		const modelled = await modelledLargeBoard();
		assert.ok(
			modelled.wideColumnChoices.includes(grid.columns),
			`${grid.columns} columns`,
		);
		assert.equal(grid.columns, modelled.columns);
		assert.ok(
			near(grid.cardWidth, modelled.cardWidth) &&
				near(grid.width, modelled.boardWidth),
			JSON.stringify(grid),
		);
		assert.ok(
			grid.plateGaps.length === 3 &&
				grid.plateGaps.every((gap) => gap >= 16 - 1),
			JSON.stringify(grid),
		);
	} else if (width === casePhone) {
		assert.equal(grid.columns, 4);
		if (seats === 3)
			assert.ok(
				grid.lastCount === 2 && near(grid.lastCentre, grid.firstCentre),
			);
	}
	if (seats === 4) {
		assert.equal(
			await liveBindings.page.js(
				"document.querySelector('.card-figure').dataset.boardCount",
			),
			"2",
		);
		await open("?screen=table&game=flash&state=second-board&seats=4", width);
		assert.equal((await read(flashGrid)).count, 20);
	}
};

const prepareByKind = async ({
	open,
	width,
	read,
	physicalFaces,
	caseGameIconPattern,
	caseCourtPictures,
	caseRepeatingLinearGradientPattern,
	visible,
}) => {
	const byKind = new Map();
	for (const state of [
		"king-missed",
		"ace-answered",
		"your-turn",
		"queen-answered",
		"jack-answered",
		"king-answered",
		"suit-choice",
	]) {
		await open(`?screen=table&game=last-card&state=${state}`, width);
		const faces = await read(physicalFaces);
		for (const face of faces)
			if (face.kind !== "joker") byKind.set(face.kind, face);
	}
	const { centre } = byKind.get("king");
	assert.match(centre, caseGameIconPattern, `${width} king centre`);
	for (const kind of ["jack", "queen", "king", "ace"]) {
		const face = byKind.get(kind);
		assert.equal(face.centre, caseCourtPictures[kind]);
		assert.match(face.pattern, caseRepeatingLinearGradientPattern);
		assert.ok(face.accessibleName);
		assert.equal(face.corner, `#suit-${face.suit}`);
		assert.equal(face.seal, false);
	}
	const number = byKind.get("number");
	assert.equal(number.centre, `#suit-${number.suit}`);
	// The follow badge stands on the deck's top-right corner.
	assert.equal(await visible(".sp-suit"), 0);
	const playedRanks = new Set();
	return { playedRanks };
};

const checkSeedCaseLiveDealSeedsStartGameLiveBindingsPage = async ({
	caseLiveDealSeeds,
	liveBindings,
	width,
	read,
	physicalFaces,
	playedRanks,
	caseCourtPictures,
}) => {
	for (const seed of caseLiveDealSeeds) {
		await startGame(liveBindings.page, {
			game: "last-card",
			seats: 4,
			width,
			seed,
		});
		await waitForReadyTable(liveBindings.page);
		for (const face of await read(physicalFaces)) {
			playedRanks.add(face.kind);
			if (Object.hasOwn(caseCourtPictures, face.kind))
				assert.equal(face.centre, caseCourtPictures[face.kind], String(seed));
		}
	}
	assert.ok(
		Object.keys(caseCourtPictures).every((kind) => playedRanks.has(kind)),
		[...playedRanks].join(", "),
	);
};

const registerPaintsSuitCourtBeastAceCases = ({
	caseWidths,
	open,
	read,
	physicalFaces,
	caseGameIconPattern,
	caseCourtPictures,
	caseRepeatingLinearGradientPattern,
	visible,
	caseLiveDealSeeds,
	liveBindings,
}) => {
	test("paints suit, court beast and ace tree on physical faces", async () => {
		for (const width of caseWidths) {
			const { playedRanks } = await prepareByKind({
				open,
				width,
				read,
				physicalFaces,
				caseGameIconPattern,
				caseCourtPictures,
				caseRepeatingLinearGradientPattern,
				visible,
			});
			await checkSeedCaseLiveDealSeedsStartGameLiveBindingsPage({
				caseLiveDealSeeds,
				liveBindings,
				width,
				read,
				physicalFaces,
				playedRanks,
				caseCourtPictures,
			});
		}
	});
};

const registerLaysWideCountColumnsDesktopCases = ({
	caseDesktop,
	casePhone,
	open,
	caseFlash,
	read,
	flashGrid,
	near,
	modelledLargeBoard,
	liveBindings,
}) => {
	test("lays a wide count of columns on the desktop and four phone columns on 6 px gaps", async () => {
		for (const width of [caseDesktop, casePhone])
			for (const seats of [3, 2, 4]) {
				await checkOpenTableWithSeatsCaseFlashSeatsWidth({
					open,
					caseFlash,
					seats,
					width,
					read,
					flashGrid,
					casePhone,
					near,
					caseDesktop,
					modelledLargeBoard,
					liveBindings,
				});
			}
	});
};

const registerKeepsWinnerCheerCases = ({
	caseEnd,
	open,
	caseDesktop,
	read,
	casePhone,
	liveBindings,
	visible,
	endSeats,
	near,
}) => {
	test("keeps the winner’s cheer and final beat at their places in the ceremony", async () => {
		const timings = [
			[caseEnd, [2800, 4200], 5000],
			[`${caseEnd}&seats=3`, [1400, 3200], 4400],
			[`${caseEnd}&seats=2`, [1400, 3200], 4400],
		];
		for (const [query, starts, finish] of timings) {
			await open(`${query}&awards=given`, caseDesktop);
			const score = await read(() => {
				const end = document.querySelector("#end");
				const animations = end.getAnimations({ subtree: true });
				const beats = animations.filter((animation) =>
					/^award-(leaf|cloud|card|cheer|all)$/.test(animation.animationName),
				);
				const start = beats
					.map((animation) => Math.round(animation.effect.getTiming().delay))
					.sort((a, b) => a - b);
				return {
					start,
					cheeringPlaces: beats
						.filter((animation) => animation.animationName === "award-cheer")
						.map((animation) =>
							Number(
								animation.effect.target.closest(".end-seat").dataset.place,
							),
						),
					finish: Math.round(
						Math.max(
							...animations.map(
								(animation) => animation.effect.getComputedTiming().endTime,
							),
						),
					),
				};
			});
			assert.deepEqual(
				[...new Set(score.start)],
				[...new Set(starts)],
				`${query} beat starts`,
			);
			assert.equal(score.finish, finish, query);
			assert.ok(
				score.cheeringPlaces.length > 0,
				"the ceremony includes a winner cheering",
			);
			assert.ok(
				score.cheeringPlaces.every((place) => place === 1),
				"only first-place seats cheer",
			);
		}
		await open(`${caseEnd}&awards=given`, casePhone);
		const phone = await read(
			() =>
				document
					.querySelector(".podium-animal")
					.getAnimations()
					.find((animation) => animation.animationName === "winner-hop")
					?.effect.getTiming().duration,
		);
		assert.ok(
			phone === 900 ||
				(await read(() =>
					[
						...document.querySelectorAll(
							'.end-seat[data-place="1"] .podium-animal',
						),
					].some((figure) =>
						figure
							.getAnimations()
							.some(
								(animation) =>
									animation.animationName === "winner-hop" &&
									animation.effect.getTiming().duration === 900,
							),
					),
				)),
		);
		await liveBindings.page.key(" ");
		assert.equal(
			await liveBindings.page.js(
				"document.querySelector('main').dataset.screen",
			),
			"end",
		);
		assert.equal(await visible(".end.end-animated"), 0);
		assert.equal(
			await visible('.end-seat[data-place="1"] .end-winner-ring'),
			0,
		);
	});

	test("places the winner between tied runners-up on desktop", async () => {
		for (const width of [caseDesktop, casePhone])
			for (const ceremony of ["", "&awards=given"]) {
				await open(`?screen=end&game=flash${ceremony}`, width);
				if (ceremony) await liveBindings.page.key(" ");
				const seats = await read(endSeats);
				const winner = seats.find((seat) => seat.place === 1);
				const others = seats.filter((seat) => seat.place === 2);
				if (width === caseDesktop) {
					assert.ok(
						others.some((seat) => seat.centre < winner.centre) &&
							others.some((seat) => seat.centre > winner.centre),
						JSON.stringify(seats),
					);
				} else assert.ok(near(winner.centre, 180), JSON.stringify(seats));
				assert.equal(others.length, 3);
				assert.ok(seats.every((seat) => seat.inside));
			}
	});
};

const registerAlignsDesktopStumpsNameRowsCases = ({
	caseDesktop,
	casePhone,
	caseEnd,
	open,
	liveBindings,
	read,
	endSeats,
	near,
	caseWidths,
	caseEndings,
	visible,
}) => {
	test("aligns the desktop stumps and the name rows for a shared second", async () => {
		for (const width of [caseDesktop, casePhone])
			for (const query of [
				`${caseEnd}&seats=3`,
				caseEnd,
				`${caseEnd}&seats=2`,
			]) {
				await open(query, width);
				for (const long of [false, true]) {
					if (long)
						await liveBindings.page.js(
							"document.querySelector('.end-seat-name').textContent='AlexandertheForester'",
						);
					const seats = await read(endSeats);
					if (width === caseDesktop) {
						assert.ok(
							seats.every(
								(seat) =>
									near(seat.height, seats[0].height) &&
									near(seat.bottom, seats[0].bottom),
							),
							JSON.stringify(seats),
						);
					}
					assert.ok(seats.every((seat) => seat.inside));
				}
			}
	});

	test("begins phone runner-up rows with stumps and retains spoken places", async () => {
		for (const width of caseWidths)
			for (const query of caseEndings) {
				await open(query, width);
				const badges = await visible(
					'.end-place:not([data-place="1"]) :is(.end-place-badge,.end-tied-badge)',
				);
				const sharedGroups = await visible(
					".end-place[data-shared-second] .end-seat-list",
				);
				if (width === casePhone)
					assert.equal(
						badges,
						sharedGroups,
						`${query} one label for shared second`,
					);
				else assert.ok(badges > 0, `${query} visible runner-up badges`);
				if (width === casePhone)
					assert.ok(
						await read(() =>
							[
								...document.querySelectorAll(
									'.end-place:not([data-place="1"]) .end-seat',
								),
							].every((seat) => {
								const portrait = seat.querySelector(".end-figure");
								return (
									portrait.checkVisibility() &&
									Math.abs(
										portrait.getBoundingClientRect().left -
											seat.getBoundingClientRect().left,
									) < 1 &&
									seat.querySelector(".end-seat-details .visually-hidden")
										?.textContent.length
								);
							}),
						),
					);
			}
	});
};

export const registerCardAndCeremonyCases = ({
	widths: caseWidths,
	open,
	read,
	physicalFaces,
	gameIconPattern: caseGameIconPattern,
	courtPictures: caseCourtPictures,
	repeatingLinearGradientPattern: caseRepeatingLinearGradientPattern,
	visible,
	liveDealSeeds: caseLiveDealSeeds,
	desktop: caseDesktop,
	phone: casePhone,
	flash: caseFlash,
	flashGrid,
	near,
	modelledLargeBoard,
	end: caseEnd,
	endSeats,
	endings: caseEndings,
	liveBindings,
}) => {
	registerPaintsSuitCourtBeastAceCases({
		caseWidths,
		open,
		read,
		physicalFaces,
		caseGameIconPattern,
		caseCourtPictures,
		caseRepeatingLinearGradientPattern,
		visible,
		caseLiveDealSeeds,
		liveBindings,
	});

	registerLaysWideCountColumnsDesktopCases({
		caseDesktop,
		casePhone,
		open,
		caseFlash,
		read,
		flashGrid,
		near,
		modelledLargeBoard,
		liveBindings,
	});

	registerKeepsWinnerCheerCases({
		caseEnd,
		open,
		caseDesktop,
		read,
		casePhone,
		liveBindings,
		visible,
		endSeats,
		near,
	});

	registerAlignsDesktopStumpsNameRowsCases({
		caseDesktop,
		casePhone,
		caseEnd,
		open,
		liveBindings,
		read,
		endSeats,
		near,
		caseWidths,
		caseEndings,
		visible,
	});
};
