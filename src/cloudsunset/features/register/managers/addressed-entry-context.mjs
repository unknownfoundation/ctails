// The address strip follows an open entry through regrouping.
import {
	onEntryBack,
	readEntryContext,
	readEntrySection,
	showRegisterGroup,
} from "../adapters/addressed-entry.mjs";
import {
	paintEntryContextHidden,
	paintEntryParentsOpen,
	paintEntryContext,
	paintEntryContextPlacement,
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

export function showEntryParents(row) {
	paintEntryParentsOpen(row);
}

export function showEntryContext(row) {
	writeEntryContext(readEntrySection(row));
	paintEntryContextPlacement(entryContext, row);
}

export function hideEntryContext() {
	paintEntryContextHidden(entryContext);
}

export function bindEntryContext() {
	entryContext = readEntryContext();
	onEntryBack(entryContext, () => {
		hideEntryContext();
		showRegisterGroup(readContextGroup(entryContext));
	});
}
