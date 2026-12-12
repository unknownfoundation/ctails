// Check converted evidence against its question and the reference card that owns it.
function evidenceFor(soup, line) {
	const { card, pointer } = line;
	const [service, section, ...remaining] = pointer.split("/");
	if (service === "terms" && !pointer.includes(":")) {
		const [, area, term] = pointer.split("/");
		const row = soup.terms.get(area + "/" + term);
		return {
			matchesCard:
				card.area === area && card.term === term && row !== undefined,
			exists: row !== undefined && pointer === "terms/" + area + "/" + term,
			text: row?.definition.text,
			subject: row?.id,
			pages: row?.quotes.map((quote) => quote.href),
		};
	}
	const entry = soup.card(card.area, card.service);
	const row = pointer.includes(":")
		? entry?.facts.get(pointer)
		: remaining.length === 0
			? entry?.lines.get(section)
			: undefined;
	return {
		matchesCard: card.service === service && entry !== undefined,
		exists: row !== undefined,
		text: (row?.claim ?? row?.value ?? row?.text)?.text,
		subject: row?.subject,
		pages: row ? (row.quotes ?? []).map((quote) => quote.href) : undefined,
	};
}

export function checkThread(
	judge,
	soup,
	{ thread, rests_on, choices = [] },
	path,
) {
	const { expect, equal, index } = judge;
	const pointers = index(
		thread,
		(row) => row.pointer,
		path + ".thread",
		"pointer",
	);
	const wanted = new Set();
	const evidence = new Map();
	for (const [i, line] of thread.entries()) {
		const at = path + ".thread[" + i + "]";
		if (soup.index) {
			const found = evidenceFor(soup, line);
			evidence.set(line.pointer, found);
			expect(
				found.matchesCard,
				at + ".card",
				"card must agree with pointer " + line.pointer,
			);
			if (found.matchesCard)
				expect(
					found.exists,
					at + ".pointer",
					"no evidence record for " + line.pointer,
				);
			if (found.pages) {
				index(line.pages, (page) => page, at + ".pages", "");
				for (const [position, page] of line.pages.entries()) {
					expect(
						found.pages.includes(page),
						at + ".pages[" + position + "]",
						"page must cite " + line.pointer,
					);
				}
			}
		}
	}
	function use(pointer, at) {
		wanted.add(pointer);
		expect(
			pointers.has(pointer),
			at,
			pointer + " has no entry in this record’s thread",
		);
	}
	rests_on.forEach((ref, i) => {
		use(ref, path + ".rests_on[" + i + "]");
	});
	for (const [i, choice] of choices.entries()) {
		for (const field of ["statement", "difference"]) {
			const line = choice[field];
			if (!line) continue;
			const at = path + ".choices[" + i + "]." + field;
			use(line.pointer, at + ".pointer");
			const found = evidence.get(line.pointer);
			if (found?.text !== undefined)
				equal(
					line.text,
					found.text,
					at + ".text",
					"choice text must match " + line.pointer,
				);
			if (field === "statement" && found?.exists && found.matchesCard) {
				equal(
					choice.subject,
					found.subject,
					path + ".choices[" + i + "].subject",
					"subject must own statement " + line.pointer,
				);
			}
		}
	}
	for (const [i, { pointer }] of thread.entries()) {
		expect(
			wanted.has(pointer),
			path + ".thread[" + i + "].pointer",
			pointer + " is unused by the record",
		);
	}
}
