// A shared announcement and closure date is spoken once. Distinct entries need distinct link names.
const selectNoteDates = (note) => {
	return [
		["service.announced", note.announced],
		[
			"service.closedToNew",
			note.closedToNew?.day === note.announced?.day ? null : note.closedToNew,
		],
		["service.ends", note.ends],
	].filter(([, day]) => day);
};

export const buildRetirementNotes = (card) => {
	const entryCount = new Set(
		[...card.notes, ...card.partNotes]
			.map((note) => note.entry)
			.filter(Boolean),
	).size;
	return card.notes.map((note) => {
		const dates = selectNoteDates(note);
		return {
			note,
			name: note.name.text !== card.name.text ? note.name : null,
			dates,
			dateSeparator: dates.length > 1 ? "page.separator" : null,
			source: note.entry
				? {
						address: note.entry,
						name: note.name,
						isNamedByField: entryCount > 1,
					}
				: null,
		};
	});
};
