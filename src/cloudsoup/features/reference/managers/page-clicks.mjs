// A row follows its name link or folds when a press does not select text.
export const bindPageClicks = (layout, applyRowOpen) => {
	layout.onClick(({ target }) => {
		const head = layout.readRowHead(target);
		if (head && !layout.isNativeLink(target) && !layout.hasSelection()) {
			const row = layout.readDisclosureRow(head);
			applyRowOpen(row, !layout.isRowOpen(row), true);
			return;
		}
		const serviceRow = layout.readServiceRow(target);
		if (serviceRow && !layout.isNativeControl(target) && !layout.hasSelection())
			layout.followServiceLink(serviceRow);
	});
};
