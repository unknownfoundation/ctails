// Check converted evidence against its question and the reference card that owns it.
const readEvidenceForLine = (soup, line) => {
	const { card, pointer } = line;
	const [service, section, ...remaining] = pointer.split("/");

	if (service === "terms" && !pointer.includes(":")) {
		const [, area, term] = pointer.split("/");
		const row = soup.terms.get(`${area}/${term}`);

		return {
			matchesCard:
				card.area === area && card.term === term && row !== undefined,
			exists: row !== undefined && pointer === `terms/${area}/${term}`,
			text: row?.definition.text,
			subject: row?.id,
			pages: row?.quotes.map((quote) => quote.href),
		};
	}

	const entry = soup.readCard(card.area, card.service);
	let row;
	if (pointer.includes(":")) {
		row = entry?.facts.get(pointer);
	} else {
		if (remaining.length === 0) {
			row = entry?.lines.get(section);
		} else {
			row = undefined;
		}
	}

	return {
		matchesCard: card.service === service && entry !== undefined,
		exists: row !== undefined,
		text: (row?.claim ?? row?.value ?? row?.text)?.text,
		subject: row?.subject,
		pages: row ? (row.quotes ?? []).map((quote) => quote.href) : undefined,
	};
};

const checkLineEvidence = (line, at, { soup, judge, evidenceByTerm }) => {
	const { expect, index } = judge;
	const found = readEvidenceForLine(soup, line);

	evidenceByTerm.set(line.pointer, found);
	expect(
		found.matchesCard,
		`${at}.card`,
		`card must agree with pointer ${line.pointer}`,
	);
	if (found.matchesCard)
		expect(
			found.exists,
			`${at}.pointer`,
			`no evidence record for ${line.pointer}`,
		);
	if (found.pages) {
		index(line.pages, (page) => page, { path: `${at}.pages`, field: "" });
		for (const [position, page] of line.pages.entries()) {
			expect(
				found.pages.includes(page),
				`${at}.pages[${position}]`,
				`page must cite ${line.pointer}`,
			);
		}
	}
};

export const checkThread = (
	judge,
	soup,
	{ relationship: { thread, rests_on, choices = [] }, path },
) => {
	const { expect, equal, index } = judge;
	const pointers = index(thread, (row) => row.pointer, {
		path: `${path}.thread`,
		field: "pointer",
	});
	const wantedTerms = new Set();
	const evidenceByTerm = new Map();

	for (const [i, line] of thread.entries()) {
		const at = `${path}.thread[${i}]`;
		if (soup.index) {
			checkLineEvidence(line, at, { soup, judge, evidenceByTerm });
		}
	}

	const checkUsedPointer = (pointer, at) => {
		wantedTerms.add(pointer);
		expect(
			pointers.has(pointer),
			at,
			`${pointer} has no entry in this record’s thread`,
		);
	};

	for (const [i, reference] of rests_on.entries())
		checkUsedPointer(reference, `${path}.rests_on[${i}]`);
	for (const [i, choice] of choices.entries()) {
		for (const field of ["statement", "difference"]) {
			const line = choice[field];
			if (!line) continue;
			const at = `${path}.choices[${i}].${field}`;
			checkUsedPointer(line.pointer, `${at}.pointer`);
			const found = evidenceByTerm.get(line.pointer);
			if (found?.text !== undefined)
				equal(line.text, found.text, {
					path: `${at}.text`,
					meaning: `choice text must match ${line.pointer}`,
				});
			if (field === "statement" && found?.exists && found.matchesCard) {
				equal(choice.subject, found.subject, {
					path: `${path}.choices[${i}].subject`,
					meaning: `subject must own statement ${line.pointer}`,
				});
			}
		}
	}
	for (const [i, { pointer }] of thread.entries()) {
		expect(
			wantedTerms.has(pointer),
			`${path}.thread[${i}].pointer`,
			`${pointer} is unused by the record`,
		);
	}
};
