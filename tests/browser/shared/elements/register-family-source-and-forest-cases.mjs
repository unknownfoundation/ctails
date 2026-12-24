import assert from "node:assert/strict";
import { PHONE } from "../support/look/catalogue-page.mjs";
import { subsectionGaps } from "../support/look/read-subsection-gaps.mjs";

const registerRetirementAndSourceButtonCases = ({
	registerViewportCase,
	visit,
	s3,
	read,
	retirementRows,
	frame,
	caseRetirementColumns,
	caseTolerance,
	caseRetirements,
	caseSourcePages,
	linkPaint,
	caseCompactLinkMaxWidth,
	caseCompactLinkGap,
	caseLinkGap,
}) => {
	registerViewportCase(
		"retired-feature-columns",
		"retired features align four cells and stack them on a phone",
		async (view, id) => {
			await visit({ product: "cloudsoup", address: s3, view, id });
			const rows = await read(retirementRows);
			await frame({ id, view, name: "cloudsoup", selector: ".retire-parts" });
			assert.ok(
				rows.length === 2 &&
					rows.every(
						({ cells }) =>
							cells.length === caseRetirementColumns &&
							cells.every((cell, index) =>
								view.width === PHONE.width
									? Math.abs(cell.left - rows[0].cells[0].left) <=
											caseTolerance &&
										(!index ||
											cell.top >= cells[index - 1].bottom - caseTolerance)
									: Math.abs(cell.top - cells[0].top) <= caseTolerance &&
										Math.abs(cell.left - rows[0].cells[index].left) <=
											caseTolerance &&
										(!index ||
											cell.left >= cells[index - 1].right - caseTolerance),
							),
					),
				JSON.stringify(rows),
			);
			assert.deepEqual(
				rows.map((row) => row.href),
				caseRetirements.map((targetId) => `#${targetId}`),
			);
			assert.deepEqual(
				rows.map((row) => row.name),
				["Amazon S3 Object Lambda", "Amazon S3 Select"],
			);
			assert.ok(
				rows.every(
					(row) =>
						row.state === "No new customers" &&
						row.replacement.startsWith("Move to "),
				),
			);
		},
	);

	registerViewportCase(
		"source-link-insets",
		"fitted source buttons keep even insets and stretched source buttons centre the label and mark together",
		async (view, id) => {
			const samples = [];
			for (const [product, address, selector] of caseSourcePages) {
				await visit({ product, address, view, id });
				const links = await read(linkPaint);
				await frame({ id, view, name: product, selector });
				samples.push({
					product,
					count: links.length,
					stretched: links.filter((link) => link.stretched).length,
					off: links.filter(
						({
							start,
							end,
							centreOffset,
							padding,
							markGap,
							stretched,
							compact,
						}) => {
							const gap =
								compact && view.width <= caseCompactLinkMaxWidth
									? caseCompactLinkGap
									: caseLinkGap;
							if (markGap !== null && Math.abs(markGap - gap) > caseTolerance)
								return true;
							if (Math.abs(padding[0] - padding[1]) > caseTolerance)
								return true;
							return stretched
								? centreOffset > caseTolerance
								: Math.abs(start - end) > caseTolerance ||
										start < padding[0] - caseTolerance ||
										end < padding[1] - caseTolerance;
						},
					),
				});
			}
			assert.ok(
				samples.every(({ count, off }) => count > 0 && off.length === 0),
				JSON.stringify(samples),
			);
			assert.ok(
				samples.find((sample) => sample.product === "cloudsunset").stretched >
					0,
			);
		},
	);
};

const registerSpacingAndTableToolCases = ({
	registerViewportCase,
	visit,
	s3,
	read,
	frame,
	caseTolerance,
	caseTable,
	press,
	waitFor,
	casePlant,
}) => {
	registerViewportCase(
		"subsection-spacing",
		"space below subsection text fits within the space after Choosing",
		async (view, id) => {
			await visit({ product: "cloudsoup", address: s3, view, id });
			const gaps = await read(subsectionGaps);
			await frame({
				id,
				view,
				name: "cloudsoup",
				selector: "#amazon-s3--data-protection > .web-search-mark",
			});
			assert.ok(
				gaps.subsection > 0 && gaps.subsection <= gaps.choosing + caseTolerance,
				JSON.stringify(gaps),
			);
		},
	);

	registerViewportCase(
		"forest-end-actions",
		"Cloud Forest opens End game from the family link and ends directly from Pause",
		async (view, id) => {
			await visit({ product: "cloudforest", address: caseTable, view, id });
			await press(".fam-forest");
			await waitFor("#leave[open]");
			assert.equal(
				await read(() =>
					document.activeElement.matches("#leave [data-go=resume]"),
				),
				true,
			);
			await press("#leave [data-go=resume]");
			await waitFor('#table[data-cover=""]');
			await press("#pause");
			await waitFor('#table[data-cover="paused"] #cover');
			if (casePlant)
				await read(() => {
					document.querySelector(
						"#cover [data-paused-tool=end] .tool-word",
					).textContent = "Leave";
				});
			const words = await read(() =>
				[
					...document.querySelectorAll("#cover-heading, .pause-actions > *"),
				].map((element) => element.textContent.trim()),
			);
			await frame({ id, view, name: "cloudforest" });
			assert.deepEqual(words, ["Paused", "End game", "Rules", "Play on"]);
			assert.equal(
				await read(() => document.activeElement.id),
				"cover-heading",
			);
			await press("#cover [data-paused-tool=end]");
			await waitFor('main[data-screen="setup"] #setup-heading:focus');
			assert.equal(
				await read(() => document.activeElement.id),
				"setup-heading",
			);
		},
	);

	registerViewportCase(
		"table-tool-order",
		"table tools lead to Pause, Rules and End game in order",
		async (view, id) => {
			await visit({ product: "cloudforest", address: caseTable, view, id });
			const order = await read(() =>
				[...document.querySelectorAll(".tools > .tool")].map((control) => ({
					id: control.id,
					left: control.getBoundingClientRect().left,
					rules:
						control.id === "rules-open" ? control.getAttribute("href") : null,
				})),
			);
			await frame({ id, view, name: "cloudforest" });
			assert.deepEqual(
				order.map((control) => control.id),
				["pause", "rules-open", "over"],
			);
			assert.ok(
				order.every(
					(control, index) =>
						index === 0 || control.left > order[index - 1].left,
				),
			);
			assert.equal(order[1].rules, "rules-last-card.html");
		},
	);
};

const registerLadderSpeechAndRuleCardCases = ({
	registerViewportCase,
	visit,
	caseLadder,
	read,
	owlPlacement,
	frame,
	caseGames,
	press,
	waitFor,
	casePlant,
	caseFaults,
	rulePaint,
}) => {
	registerViewportCase(
		"ladder-speech-left",
		"Ladder speech stands at its owl\u2019s left at both widths",
		async (view, id) => {
			await visit({ product: "cloudforest", address: caseLadder, view, id });
			const geometry = await read(owlPlacement);
			await frame({ id, view, name: "ladder" });
			const atLeft =
				geometry &&
				geometry.speech.right <= geometry.owl.left &&
				geometry.speech.height > 0;
			assert.ok(atLeft && !geometry.overTools, JSON.stringify(geometry));
		},
	);

	registerViewportCase(
		"rule-card-icon-paint",
		"every card icon in every rules reading has no background plate or shadow",
		async (view, id, context) => {
			const readings = [];
			for (const [game, address] of caseGames) {
				for (const from of ["setup", "play"]) {
					await visit({
						product: "cloudforest",
						address: from === "setup" ? "" : address,
						view,
						id,
					});
					await press(
						from === "play" ? "#rules-open" : `a[href="rules-${game}.html"]`,
					);
					await waitFor(`main[data-game="${game}"] .rules-page`);
					if (casePlant)
						await read((css) => {
							const style = document.createElement("style");
							style.textContent = css;
							document.head.append(style);
						}, caseFaults[id]);
					readings.push({ game, from, ...(await read(rulePaint)) });
					await frame({
						id,
						view,
						name: `${game}-${from}`,
						selector: "main .rules-page",
					});
					await frame({
						id,
						view,
						name: `${game}-${from}-scrolled`,
						selector: "main .rule-picture",
					});
				}
			}
			assert.deepEqual(
				readings.map((row) => [row.game, row.from, row.painted]),
				readings.map((row) => [row.game, row.from, []]),
			);
			assert.ok(
				readings.every((row) => row.cards > 0 && row.pieces >= row.cards),
			);
			const cards = readings.reduce((total, row) => total + row.cards, 0);
			const pieces = readings.reduce((total, row) => total + row.pieces, 0);
			context.diagnostic(
				`${readings.length} readings, ${cards} card icons, ${pieces} elements inspected`,
			);
		},
	);
};

export const registerFamilySourceAndForestCases = ({
	registerViewportCase,
	visit,
	s3: S3,
	read,
	retirementRows,
	frame,
	retirementColumns: caseRetirementColumns,
	tolerance: caseTolerance,
	retirements: caseRetirements,
	sourcePages: caseSourcePages,
	linkPaint,
	compactLinkMaxWidth: caseCompactLinkMaxWidth,
	compactLinkGap: caseCompactLinkGap,
	linkGap: caseLinkGap,
	table: caseTable,
	press,
	waitFor,
	plant: casePlant,
	ladder: caseLadder,
	owlPlacement,
	games: caseGames,
	faults: caseFaults,
	rulePaint,
}) => {
	registerRetirementAndSourceButtonCases({
		registerViewportCase,
		visit,
		s3: S3,
		read,
		retirementRows,
		frame,
		caseRetirementColumns,
		caseTolerance,
		caseRetirements,
		caseSourcePages,
		linkPaint,
		caseCompactLinkMaxWidth,
		caseCompactLinkGap,
		caseLinkGap,
	});

	registerSpacingAndTableToolCases({
		registerViewportCase,
		visit,
		s3: S3,
		read,
		frame,
		caseTolerance,
		caseTable,
		press,
		waitFor,
		casePlant,
	});

	registerLadderSpeechAndRuleCardCases({
		registerViewportCase,
		visit,
		caseLadder,
		read,
		owlPlacement,
		frame,
		caseGames,
		press,
		waitFor,
		casePlant,
		caseFaults,
		rulePaint,
	});
};
