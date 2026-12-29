import assert from "node:assert/strict";

const prepareResting = async ({
	read,
	rows,
	neighbours,
	near,
	before,
	liveBindings,
	selector,
	query,
	collect,
	caseShadow7Px0PxPattern,
	box,
}) => {
	const resting = await read(rows, neighbours);
	assert.equal(
		resting.filter(
			(face, index) =>
				!(
					near(face.top, before[index].top) &&
					near(face.left, before[index].left)
				),
		).length,
		1,
	);
	const style = await liveBindings.page.js(`(() => {
        const face=document.querySelector(${JSON.stringify(selector)}),style=getComputedStyle(face);
        const edge=document.createElement('span');
        edge.style.outline='var(--edge-play) solid var(--gold)';
        face.append(edge);
        const playableEdge=getComputedStyle(edge).outlineWidth;
        edge.remove();
        return [style.outlineWidth,style.boxShadow,style.outlineStyle,playableEdge];
      })()`);
	// a Collect card keeps the playable edge while it rises; Flash's board carries none
	if (query === collect)
		assert.deepEqual([style[2], style[0]], ["solid", style[3]]);
	else assert.equal(style[2], "none");
	assert.match(style[1], caseShadow7Px0PxPattern);
	await liveBindings.page.send("Input.dispatchMouseEvent", {
		type: "mouseMoved",
		x: 1,
		y: 1,
	});
	await liveBindings.page.settle();
	const [returned] = await read(rows, selector);
	assert.ok(
		near(returned.top, box.top) && near(returned.left, box.left),
		query,
	);
	const disabled = selector.replace(".pick:enabled", ".pick:disabled");
	const [unavailable] = await read(rows, disabled);
	return { disabled, unavailable };
};

const checkUnavailableWidthLiveBindingsPageSend = async ({
	unavailable,
	liveBindings,
	read,
	rows,
	disabled,
	near,
	selector,
	query,
}) => {
	if (unavailable?.width) {
		await liveBindings.page.send("Input.dispatchMouseEvent", {
			type: "mouseMoved",
			x: unavailable.left + 12,
			y: unavailable.top + 16,
		});
		await liveBindings.page.settle();
		const [after] = await read(rows, disabled);
		assert.ok(
			near(after.top, unavailable.top) && near(after.left, unavailable.left),
		);
	}
	await liveBindings.page.key("Tab");
	const reached = await liveBindings.page.js(`(() => {
        const button=document.querySelector(${JSON.stringify(selector)}).parentElement;
        button.focus();
        return button===document.activeElement;
      })()`);
	assert.ok(reached, `${query} has the same card available to the keyboard`);
};

export const registerPlateAndHoverCases = ({
	testAtWidths,
	table,
	open,
	near,
	desktop: caseDesktop,
	collect,
	read,
	rows,
	shadow7Px0PxPattern: caseShadow7Px0PxPattern,
	liveBindings,
}) => {
	testAtWidths("aligns the axis plates and hands", async (width) => {
		for (const query of [
			table,
			"?screen=table&game=last-card&state=your-turn&turn=2",
			"?screen=table&game=last-card&state=your-turn&seats=2",
			"?screen=table&game=last-card&state=your-turn&seats=3",
		]) {
			await open(query, width);
			const seats =
				await liveBindings.page.js(`[...document.querySelectorAll('.seat:not([hidden])')].map(seat=>{
        const plate=seat.querySelector('.plate').getBoundingClientRect(),hand=seat.querySelector('.hand').getBoundingClientRect();
        const first=seat.querySelector('.hand .card').getBoundingClientRect();
        return {at:seat.dataset.place,top:plate.top,first:first.top,last:first.bottom,hand:hand.top,bottom:plate.bottom,left:[plate.left,hand.left],right:[plate.right,hand.right]};
      })`);
			assert.ok(
				seats.every((seat) => {
					if (width === 360) {
						return !seat.hand || seat.hand >= seat.bottom - 1;
					}
					if (seat.at === "foot") {
						return near(seat.bottom, seat.last);
					}
					return seat.at !== "top" || near(seat.top, seat.first);
				}),
				JSON.stringify(seats),
			);
			if (width === caseDesktop && seats.length === 4) {
				assert.ok(near(...seats.find((seat) => seat.at === "left").left));
				assert.ok(near(...seats.find((seat) => seat.at === "right").right));
			}
		}
	});

	testAtWidths(
		"lifts a reachable Collect and Flash card on desktop hover",
		async (width) => {
			const createTestAtWidthsCallback = () => () =>
				liveBindings.page.js(`(() => {
          const table=document.querySelector('#table');
          return [table.dataset.gameState,table.dataset.questionFace,Boolean(table.querySelector('li.picked'))];
        })()`);
			const createTestAtWidthsCallback2 =
				({ selector, query }) =>
				async () => {
					const point = await liveBindings.page.js(`(() => {
            const face=document.querySelector(${JSON.stringify(selector)});
            face.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
            const {left,top}=face.getBoundingClientRect();
            const x=left+12,y=top+16;
            return face.parentElement.contains(document.elementFromPoint(x,y)) ? {x,y} : null;
          })()`);
					assert.ok(point, `${query} has a reachable touch target`);
					await liveBindings.page.send("Input.dispatchTouchEvent", {
						type: "touchStart",
						touchPoints: [point],
					});
					await liveBindings.page.send("Input.dispatchTouchEvent", {
						type: "touchEnd",
						touchPoints: [],
					});
				};
			for (const query of [
				collect,
				"?screen=table&game=flash&state=your-turn&seats=3",
			]) {
				await open(query, width);
				const selector =
					query === collect
						? ".seat .hand li .pick:enabled > .card"
						: ".flash-board .pick:enabled > .card";
				const [box] = await read(rows, selector);
				if (width === 360) {
					const state = createTestAtWidthsCallback();
					const tapFace = createTestAtWidthsCallback2({ selector, query });
					const before = await state();
					await tapFace();
					await liveBindings.page.settle();
					assert.deepEqual(
						await state(),
						[...before.slice(0, 2), true],
						`${query} reveals the card on the first tap`,
					);
					await tapFace();
					for (let frame = 0; frame < 3; frame++)
						await liveBindings.page.settle();
					const played = await state();
					assert.ok(
						!played[2] && (played[0] !== before[0] || played[1] !== before[1]),
						`${query} plays the revealed card on the second tap`,
					);
					continue;
				}
				assert.ok(box?.width > 0, `${query} offers an enabled card`);
				const neighbours = selector.replace(
					" .pick:enabled > .card",
					" .pick > .card",
				);
				const before = await read(rows, neighbours);
				await liveBindings.page.send("Input.dispatchMouseEvent", {
					type: "mouseMoved",
					x: box.left + 12,
					y: box.top + 16,
				});
				await liveBindings.page.settle();
				const [hovered] = await read(rows, selector);
				assert.ok(
					near(box.top - hovered.top, 10, 2) &&
						near(box.left - hovered.left, 0),
					JSON.stringify({ box, hovered }),
				);
				const { disabled, unavailable } = await prepareResting({
					read,
					rows,
					neighbours,
					near,
					before,
					liveBindings,
					selector,
					query,
					collect,
					caseShadow7Px0PxPattern,
					box,
				});
				await checkUnavailableWidthLiveBindingsPageSend({
					unavailable,
					liveBindings,
					read,
					rows,
					disabled,
					near,
					selector,
					query,
				});
			}
		},
	);
};
