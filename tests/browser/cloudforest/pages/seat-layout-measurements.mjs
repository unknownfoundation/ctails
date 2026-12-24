import assert from "node:assert/strict";
import { openTable, tableWithSeats } from "../support/table-page.mjs";
import { calculateTableLayout } from "../../../fixtures/cloudforest/desktop-layout-fixture.mjs";

const prepareOpenTablePageLiveBindingsPageQuery = async ({
	liveBindings,
	targetAddress,
	seatCount,
	width,
	height,
	measureTable,
	tableConfig,
	game,
	sidePlate,
	near,
	rounding,
	plateLine,
}) => {
	await openTable({
		page: liveBindings.page,
		query: tableWithSeats(targetAddress, seatCount),
		width,
		height,
	});
	const currentTable = await liveBindings.page.js(`(${measureTable})()`);
	assert.equal(
		currentTable.seats.length,
		seatCount,
		"one seat for each player",
	);
	const turn = currentTable.seats.findIndex((seat) => seat.turn);
	const config = await liveBindings.page.js(
		"JSON.parse(document.querySelector('#game-data').textContent).layout",
	);
	assert.deepEqual(
		config,
		tableConfig,
		"the embedded layout matches the source config",
	);
	const layout = calculateTableLayout(tableConfig, {
		game,
		seatCount,
		box: currentTable.box,
		screenClass: currentTable.screenClass,
		turn,
		counts: currentTable.seats.map((seat) => seat.count),
		boardPlaces: currentTable.boardPlaces || undefined,
		hands: currentTable.seats.map((seat) => seat.ids),
		marks: currentTable.seats.map((seat) => seat.marks),
		plateHeights: currentTable.seats.map((seat) => seat.plate.height),
	});
	currentTable.seats.forEach((seat, index) => {
		const label = `${game} seat ${seat.id} (${seat.place})`;
		assert.equal(seat.place, layout.seats[index].at, `${label}: the place`);
		const placed = layout.seats[index].plate;
		const atBottom = sidePlate(seat.place);
		if (
			currentTable.screenClass === "small-desktop" &&
			seat.place !== "right"
		) {
			near({
				a: seat.plate.x + seat.plate.width,
				b: placed.x + placed.width,
				label: `${label} plate edge beside the hand`,
			});
			assert.ok(
				seat.plate.width >= placed.width - rounding,
				`${label} fits at least the model width`,
			);
		} else {
			near({
				a: seat.plate.x,
				b: placed.x,
				label: `${label} plate start`,
			});
			near({
				a: seat.plate.width,
				b: placed.width,
				label: `${label} plate width`,
			});
		}
		near({
			a: plateLine(seat.plate, atBottom),
			b: plateLine(placed, atBottom),
			label: `${label} plate baseline`,
		});
	});
	return { currentTable, turn, layout };
};

const checkLayoutCentreDeckPileLantern = async ({
	layout,
	tableConfig,
	currentTable,
	near,
	game,
	liveBindings,
}) => {
	if (layout.centre) {
		const { deck, pile, lantern, gap } = layout.centre;
		const cardHeight = deck.height - tableConfig.centre.labelHeight;
		for (const [name, model] of Object.entries({
			deck,
			pile,
			lantern,
		})) {
			const painted = currentTable.centre[name];
			near({ a: painted.x, b: model.x, label: `${name} x` });
			near({ a: painted.y, b: model.y, label: `${name} y` });
			near({ a: painted.width, b: model.width, label: `${name} width` });
			near({
				a: painted.height,
				b: name === "lantern" ? lantern.height : cardHeight,
				label: `${name} height`,
			});
		}
		const pool = currentTable.centre.pool;
		near({
			a: pool.y + pool.height / 2,
			b: deck.y + deck.height / 2,
			label: "lantern pool and deck at the same level",
		});
		near({
			a:
				currentTable.centre.pile.x -
				currentTable.centre.deck.x -
				currentTable.centre.deck.width,
			b: gap,
			label: "deck to pile air",
		});
		near({
			a:
				currentTable.centre.lantern.x -
				currentTable.centre.pile.x -
				currentTable.centre.pile.width,
			b: gap,
			label: "pile to lantern air",
		});
	}
	const creatures = layout.creatures;
	if (game === "ladder") {
		assert.ok(currentTable.creatures.owl, "OW.12 the Ladder owl is drawn");
		const placement = await liveBindings.page.js(`(() => {
          const speech = document.querySelector('.table-speech').getBoundingClientRect();
          const owl = document.querySelector('.creature-owl').getBoundingClientRect();
          const tools = document.querySelector('.tools').getBoundingClientRect();
          return { beside:speech.width>0 && speech.right<=owl.left && speech.bottom>owl.top && speech.top<owl.bottom,
            clearOfTools:speech.right<=tools.left || speech.left>=tools.right ||
              speech.bottom<=tools.top || speech.top>=tools.bottom };
        })()`);
		assert.deepEqual(
			placement,
			{ beside: true, clearOfTools: true },
			"OW.12 the speech stands at the owl’s left",
		);
	}
	for (const [name, place] of Object.entries(creatures).filter(
		([, targetPlace]) => targetPlace,
	)) {
		assert.ok(currentTable.creatures[name], `the ${name} is drawn`);
		near({
			a: currentTable.creatures[name].x,
			b: place.x,
			label: `the ${name} x`,
		});
		near({
			a: currentTable.creatures[name].y,
			b: place.y,
			label: `the ${name} y`,
		});
	}
	for (const name of Object.keys(currentTable.creatures))
		assert.ok(
			creatures[name],
			`the ${name} is drawn where the model leaves it out`,
		);
};

const checkGamesHandsIncludesGameAssert = ({
	gamesWithHands,
	game,
	currentTable,
	turn,
	layout,
	near,
	tiltLean,
}) => {
	if (gamesWithHands.includes(game)) {
		assert.ok(
			currentTable.seats[turn].cards.length > 1,
			"cards in the hand in turn",
		);
		for (const [index, seat] of currentTable.seats.entries()) {
			const plate = seat.plate,
				hand = seat.hand;
			if (!hand) continue;
			const { row } = layout.seats[index];
			near({
				a: hand.x,
				b: row.x,
				label: "the row starts at its model position",
			});
			near({
				a: hand.width,
				b: row.width,
				label: "the row is as wide as its model",
			});
			for (const [cardIndex, card] of seat.cards.entries()) {
				near({
					a: card.x + card.width / 2,
					b: row.x + row.cardWidth / 2 + cardIndex * row.step,
					label: "the card is centred on its step",
					tolerance: tiltLean,
				});
			}
			if (
				seat.place === "left" ||
				seat.place === "right" ||
				seat.place === "upperLeft" ||
				seat.place === "upperRight"
			)
				assert.ok(
					plate.y + plate.height <= hand.y + hand.height,
					`${seat.place}: the plate is not above its hand`,
				);
			else
				assert.ok(
					plate.x + plate.width <= hand.x + hand.width &&
						Math.min(plate.y + plate.height, hand.y + hand.height) >
							Math.max(plate.y, hand.y),
					`${seat.place}: the plate is not beside its hand`,
				);
		}
	}
};

export {
	prepareOpenTablePageLiveBindingsPageQuery,
	checkLayoutCentreDeckPileLantern,
	checkGamesHandsIncludesGameAssert,
};
