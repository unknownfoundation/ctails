import {
	observeKeyboardFocus,
	observeKeyboardInput,
} from "../../../shared/keyboard/keyboard.mjs";
import { connectComparisonLayout } from "./adapters/comparison-layout.mjs";
import { connectReadingLayout } from "./adapters/reading-layout.mjs";
import { createReferencePreparation } from "./engine/prepare-reference-page.mjs";
import { orderViews, resolveSteps } from "./engine/steps.mjs";
import { createComparisonFitting } from "./managers/fit-comparison-tables.mjs";
import { bindHistory } from "./managers/history.mjs";
import { createHeaderSizing } from "./managers/measure-header-sizes.mjs";
import { createRowDisclosure } from "./managers/open-rows.mjs";
import { bindPageClicks } from "./managers/page-clicks.mjs";
import { createPanelTabs } from "./managers/panel-tabs.mjs";
import { createOpeningLayout } from "./managers/reveal-current-area.mjs";
import { showView } from "./managers/show-view.mjs";
import { openFromAddress } from "./managers/start-from-address.mjs";
import { createBriefAndEmptyAreas } from "./views/brief-and-empty-areas.mjs";
import {
	connectComparisonFitView,
	createComparisonProbe,
} from "./views/comparison-fit-view.mjs";
import { createComparisonView } from "./views/comparison-table.mjs";
import { createNamedItems } from "./views/named-items.mjs";
import { createOverview } from "./views/overview.mjs";
import { createPanelView } from "./views/panel.mjs";
import { connectReadingView } from "./views/reading-view.mjs";
import { createServiceCard } from "./views/service-card.mjs";
import { createSideColumn } from "./views/side-column.mjs";
import { createSourceList } from "./views/source-list.mjs";
import { createStatementLines } from "./views/statement-lines.mjs";
import { renderStepsBar } from "./views/steps-bar.mjs";

export { orderViews, resolveSteps };

const pageKeyboard = {
	observeFocus: observeKeyboardFocus,
	observeInput: observeKeyboardInput,
};

export function bindReference(page, onLocalTarget, keyboard = pageKeyboard) {
	const layout = connectReadingLayout(page, keyboard);
	const view = connectReadingView(page);
	const { bindPanelTabs, updateCurrentPanel } = createPanelTabs(layout, view);
	const { bindComparisonTables, fitTables } = createComparisonFitting(
		connectComparisonLayout(page, createComparisonProbe),
		connectComparisonFitView(page),
		updateCurrentPanel,
	);
	const rows = createRowDisclosure(layout);
	const headers = createHeaderSizing(layout, view);
	const opening = createOpeningLayout(layout, fitTables);
	bindPageClicks(layout, rows.setRowOpen);
	bindPanelTabs();
	bindComparisonTables();
	bindHistory(
		layout,
		{
			rows,
			updateCurrentPanel,
			finishOpeningLayout: opening.finishOpeningLayout,
		},
		onLocalTarget,
	);
	return {
		openFromAddress: (intents) =>
			openFromAddress(
				layout,
				view,
				{
					showAddressedView: (target) =>
						showView(
							layout,
							view,
							{ fitTables, rows, updateCurrentPanel },
							target,
						),
					headers,
					opening,
					updateCurrentPanel,
				},
				intents,
			),
	};
}

export function createReferencePage(inputs, signs) {
	const presentation = { ...inputs, ...signs };
	const statements = createStatementLines(presentation);
	const details = { ...presentation, ...statements };
	const overview = createOverview(presentation);
	const prepared = createReferencePreparation(inputs);
	const comparison = createComparisonView(details);
	const panels = createPanelView({
		...details,
		...comparison,
		...createNamedItems(details),
	});
	const sources = createSourceList(presentation);
	const card = createServiceCard({
		...details,
		renderFormerNames: overview.renderFormerNames,
		...prepared,
		...panels,
		...sources,
	});
	const sideColumn = createSideColumn(presentation);
	return {
		renderOverview: overview.renderOverview,
		renderServiceRow: overview.renderServiceRow,
		...createBriefAndEmptyAreas(details),
		...sources,
		renderServiceCard: (service, area, path, group) =>
			card.renderServiceCard(
				service,
				area,
				path,
				prepared.prepareServiceArticle(service, area, group),
			),
		renderSideColumn: (page, masthead) =>
			sideColumn.renderSideColumn(
				page.at,
				prepared.prepareReferenceNavigation(page),
				masthead,
			),
		renderStepsBar: (page) => renderStepsBar(page, presentation),
	};
}
