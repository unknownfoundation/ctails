// The address strip follows an open entry through regrouping.
import {
	bindEntryBack,
	readContextGroup,
	readEntryContext,
	readEntrySection,
	readSectionContext,
	readSectionId,
	scrollToRegisterGroup,
} from "../adapters/addressed-entry.mjs";
import {
	paintEntryContext,
	paintEntryContextHidden,
	paintEntryContextPlacement,
} from "../views/entry-context.mjs";

let entryContext;

export const readBoundEntryContext = () => entryContext;

export const showUpdatedEntryContext = (section) => {
	const group = readSectionId(section);
	if (readContextGroup(entryContext) !== group)
		paintEntryContext(entryContext, readSectionContext(section, group));
};

export const showEntryContext = (row) => {
	showUpdatedEntryContext(readEntrySection(row));
	paintEntryContextPlacement(entryContext, row);
};

export const hideEntryContext = () => {
	paintEntryContextHidden(entryContext);
};

export const bindEntryContext = () => {
	entryContext = readEntryContext();
	bindEntryBack(entryContext, () => {
		hideEntryContext();
		scrollToRegisterGroup(readContextGroup(entryContext));
	});
};
