// The address strip follows an open entry through regrouping.
import {
	onEntryBack,
	readEntryContext,
	readEntrySection,
	returnToRegisterGroup,
} from "../adapters/addressed-entry.mjs";
import {
	closeEntryContext,
	openEntryParents,
	paintEntryContext,
	placeEntryContext,
	readContextGroup,
	readSectionContext,
	readSectionId,
} from "../views/addressed-context.mjs";

let entryContext;
export const readBoundEntryContext = () => entryContext;

export function writeEntryContext(section) {
	const group = readSectionId(section);
	if (readContextGroup(entryContext) !== group)
		paintEntryContext(entryContext, readSectionContext(section, group));
}

export function revealEntryParents(row) {
	openEntryParents(row);
}

export function showEntryContext(row) {
	writeEntryContext(readEntrySection(row));
	placeEntryContext(entryContext, row);
}

export function hideEntryContext() {
	closeEntryContext(entryContext);
}

export function bindEntryContext() {
	entryContext = readEntryContext();
	onEntryBack(entryContext, () => {
		hideEntryContext();
		returnToRegisterGroup(readContextGroup(entryContext));
	});
}
