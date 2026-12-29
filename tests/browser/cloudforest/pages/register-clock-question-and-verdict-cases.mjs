import assert from "node:assert/strict";

const registerClearsThirtySecondWarningCases = ({
	testAtWidths,
	open,
	liveBindings,
	caseMatchTextPattern,
	caseLeftPattern,
	read,
	questionOrder,
	near,
	caseContentGap,
	caseActionGap,
	caseChoiceGap,
}) => {
	testAtWidths(
		"clears the thirty-second warning in the final ten seconds",
		async (width) => {
			await open(
				"?screen=table&game=last-card&state=question&seconds-left=10",
				width,
			);
			const final = await liveBindings.page.js(
				"document.querySelector('.timer-word').textContent",
			);
			assert.equal(final, "10 s left");
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('#question-window').dataset.signal",
				),
				"10",
			);
			assert.match(
				await liveBindings.page.js(
					"document.querySelector('.timer-figure').textContent",
				),
				caseMatchTextPattern,
			);
			await open(
				"?screen=table&game=last-card&state=question&seconds-left=30",
				width,
			);
			assert.match(
				await liveBindings.page.js(
					"document.querySelector('.timer-word').textContent",
				),
				caseLeftPattern,
			);
		},
	);

	testAtWidths(
		"puts the 44 px clock above the ask with measured spacing",
		async (width) => {
			let offset;
			for (const query of [
				"?screen=table&game=last-card&state=question",
				"?screen=table&game=last-card&state=question&example=long-answers",
				"?screen=table&game=last-card&state=question&example=figure-answers",
				"?screen=table&game=last-card&state=question&answers=aloud",
				"?screen=table&game=ladder&state=question",
				"?screen=table&game=collect&state=question",
				"?screen=table&game=flash&state=question",
			]) {
				await open(query, width);
				const geometry = await read(questionOrder);
				assert.ok(
					near(geometry.clock, 44) &&
						geometry.gaps.every((gap) => near(gap, caseContentGap)) &&
						near(geometry.actionGap, caseActionGap) &&
						geometry.choices.every((gap) => near(gap, caseChoiceGap)),
					JSON.stringify(geometry),
				);
				if (query.startsWith("?screen=table&game=last-card&state=question")) {
					offset ??= geometry.offset;
					assert.ok(
						near(geometry.offset, offset),
						`${query} ${JSON.stringify(geometry)}`,
					);
				}
			}
		},
	);
};

const registerKeepsActionsViewWhileQuestionCases = ({
	testAtWidths,
	open,
	read,
	near,
	liveBindings,
}) => {
	testAtWidths(
		"keeps the actions in view while the question reading scrolls",
		async (width) => {
			for (const query of [
				"?screen=table&game=last-card&state=question",
				"?screen=table&game=last-card&state=picked&example=long-answers",
				"?screen=table&game=last-card&state=answer-shown&answers=aloud",
				"?screen=table&game=last-card&state=wrong&example=longest-explanation",
				"?screen=table&game=last-card&state=time-up",
			]) {
				await open(query, width);
				const positions = await read(() => {
					const body = document.querySelector(".question-body"),
						button = document.querySelector(
							".question-actions button:last-child",
						);
					const footer = button.closest("footer");
					const before = button.getBoundingClientRect().toJSON();
					const content = document.querySelector(".question-content");
					const contentTop = content.getBoundingClientRect().top;
					const overflow = body.scrollHeight - body.clientHeight;
					body.scrollTop = body.scrollHeight;
					if (!button.disabled) button.focus();
					const clip = body.getBoundingClientRect(),
						face = button.getBoundingClientRect();
					return {
						separate: !body.contains(footer),
						before,
						after: face.toJSON(),
						overflow,
						distance: body.scrollTop,
						moved: contentTop - content.getBoundingClientRect().top,
						fits:
							body.scrollWidth <= body.clientWidth &&
							face.top >= clip.bottom - 1 &&
							face.bottom <= innerHeight + 1,
					};
				});
				assert.ok(
					positions.separate &&
						positions.fits &&
						near(positions.before.top, positions.after.top) &&
						near(positions.distance, positions.overflow) &&
						near(positions.moved, positions.distance),
					`${query} ${JSON.stringify(positions)}`,
				);
			}
		},
	);

	testAtWidths(
		"leaves the pile and owl instruction on the table",
		async (width) => {
			for (const query of [
				"?screen=table&game=last-card&state=question",
				"?screen=table&game=last-card&state=wrong&example=long-explanation",
			]) {
				await open(query, width);
				const counts =
					await liveBindings.page.js(`['#question-window .pile','#question-window .question-owl','#table .pile .card',
        '#table .owl-words svg[aria-label]','#question-window .question-portraits img'].map(selector=>document.querySelectorAll(selector).length)`);
				assert.deepEqual(
					counts,
					[
						0,
						0,
						1,
						query === "?screen=table&game=last-card&state=question" ? 0 : 1,
						1,
					],
					query,
				);
				const hasInstruction =
					await liveBindings.page.js(`[...document.querySelectorAll('#table .owl-words')].some(words=>
        words.checkVisibility() && words.textContent.trim().length>0)`);
				assert.ok(
					hasInstruction,
					`${query} has a painted owl instruction on the table`,
				);
				assert.equal(
					await liveBindings.page.js("document.activeElement.id"),
					"question-heading",
				);
			}
		},
	);
};

const registerGivesOrdinaryMissExplanationCases = ({
	testAtWidths,
	verdict,
	open,
	liveBindings,
	read,
	recordedAnswer,
	showPairedVerdict,
}) => {
	testAtWidths("gives the ordinary miss to the explanation", async (width) => {
		for (const query of [
			verdict,
			"?screen=table&game=last-card&state=time-up",
		]) {
			await open(query, width);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelectorAll('.question-content .effect').length",
				),
				0,
				query,
			);
			assert.equal(
				await liveBindings.page.js(
					"!!document.querySelector('.question-content .why .from')",
				),
				true,
				query,
			);
		}
		await open(
			"?screen=table&game=last-card&state=answer-shown&answers=aloud",
			width,
		);
		assert.equal(
			await liveBindings.page.js(
				"document.querySelectorAll('#question-window [data-web-search]').length",
			),
			0,
		);
		await open("?screen=table&game=last-card&state=king-missed", width);
		assert.equal(
			await liveBindings.page.js(
				`!!document.querySelector('[data-label="verdict.specialMiss"]')`,
			),
			true,
		);
	});

	testAtWidths(
		"paints the recorded answer whole and smaller",
		async (width) => {
			await open(verdict, width);
			const answer = await read(recordedAnswer);
			assert.ok(
				answer.oneLine && answer.inside && answer.correct > answer.recorded,
				JSON.stringify(answer),
			);
			await open(
				"?screen=table&game=last-card&state=wrong&example=long-explanation",
				width,
			);
			assert.equal((await read(recordedAnswer)).inside, true);
			await open(
				"?screen=table&game=last-card&state=picked&example=long-answers",
				width,
			);
			await liveBindings.page.js(
				"document.querySelector('#question-window .confirm').click()",
			);
			const longest = await liveBindings.page.js(`new Promise(resolve=>{
      function check(remaining) {
        if (document.querySelector('#question-window .said')) resolve(true);
        else if (remaining) requestAnimationFrame(()=>check(remaining-1));
        else resolve(false);
      }
      check(120);
    })`);
			assert.equal(
				longest,
				true,
				"the selected long answer reaches its verdict",
			);
			assert.equal((await read(recordedAnswer)).inside, true);
			await showPairedVerdict();
			assert.equal((await read(recordedAnswer)).inside, true);
			const choices =
				await liveBindings.page.js(`[...document.querySelectorAll('.recorded-choice')].map(choice=>{
      const content=document.createRange();
      content.selectNodeContents(choice);
      return [choice.textContent,new Set([...content.getClientRects()].map(box=>box.top)).size];
    })`);
			assert.deepEqual(choices, [
				["Amazon Elastic Block Store", 1],
				["Amazon Elastic File System", 1],
			]);
		},
	);
};

export const registerClockQuestionAndVerdictCases = ({
	testAtWidths,
	open,
	matchTextPattern: caseMatchTextPattern,
	leftPattern: caseLeftPattern,
	read,
	questionOrder,
	near,
	contentGap: caseContentGap,
	actionGap: caseActionGap,
	choiceGap: caseChoiceGap,
	verdict,
	recordedAnswer,
	showPairedVerdict,
	rows,
	liveBindings,
}) => {
	registerClearsThirtySecondWarningCases({
		testAtWidths,
		open,
		liveBindings,
		caseMatchTextPattern,
		caseLeftPattern,
		read,
		questionOrder,
		near,
		caseContentGap,
		caseActionGap,
		caseChoiceGap,
	});

	registerKeepsActionsViewWhileQuestionCases({
		testAtWidths,
		open,
		read,
		near,
		liveBindings,
	});

	registerGivesOrdinaryMissExplanationCases({
		testAtWidths,
		verdict,
		open,
		liveBindings,
		read,
		recordedAnswer,
		showPairedVerdict,
	});

	testAtWidths(
		"gives the 44 px source chips their approved rows",
		async (width) => {
			for (const query of [
				verdict,
				"?screen=table&game=last-card&state=wrong&example=longest-explanation",
			]) {
				await open(query, width);
				const [soup, aws, ai] = await read(
					rows,
					"#question-window .source-links a",
				);
				assert.ok(
					soup &&
						aws &&
						ai &&
						near(aws.top, ai.top) &&
						(width === 360
							? soup.top < aws.top - 1
							: near(soup.top, aws.top)) &&
						[soup, aws, ai].every((chip) => near(chip.height, 44)) &&
						near(ai.left - aws.right, 8),
					JSON.stringify([soup, aws, ai]),
				);
			}
			await showPairedVerdict();
			const links =
				await liveBindings.page.js(`[...document.querySelectorAll('#question-window .source-links a')].map(link=>
      [link.textContent.trim(),link.target])`);
			assert.deepEqual(
				links,
				["Amazon S3", "Amazon EFS", "AWS page", "Search the web"].map(
					(label) => [label, "_blank"],
				),
			);
		},
	);
};
