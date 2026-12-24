// The address strip follows an open entry through regrouping.
import {
	bindEntryBack,
	readEntryContext,
	readEntrySection,
	scrollToRegisterGroup,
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

export function showUpdatedEntryContext(section) {
	const group = readSectionId(section);
	if (readContextGroup(entryContext) !== group)
		paintEntryContext(entryContext, readSectionContext(section, group));
}

export function showEntryParents(row) {
	paintEntryParentsOpen(row);
}

export function showEntryContext(row) {
	showUpdatedEntryContext(readEntrySection(row));
	paintEntryContextPlacement(entryContext, row);
}

export function hideEntryContext() {
	paintEntryContextHidden(entryContext);
}

export function bindEntryContext() {
	entryContext = readEntryContext();
	bindEntryBack(entryContext, () => {
		hideEntryContext();
		scrollToRegisterGroup(readContextGroup(entryContext));
	});
}
