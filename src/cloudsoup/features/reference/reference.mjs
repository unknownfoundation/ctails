import {
	bindKeyboardFocus,
	bindKeyboardInput,
} from "../../../shared/keyboard/keyboard.mjs";
import { buildComparisonControls } from "./adapters/comparison-layout.mjs";
import {
	buildDrawerSideControls,
	buildReadingControls,
} from "./adapters/reading-layout.mjs";
import { buildReferencePreparation } from "./engine/build-reference-preparation.mjs";
import {
	listOrderedReferencePages,
	resolveAdjacentCards,
} from "./engine/steps.mjs";
import { buildComparisonFitting } from "./managers/fit-comparison-tables.mjs";
import { bindHistory } from "./managers/history.mjs";
import { buildHeaderSizing } from "./managers/measure-header-sizes.mjs";
import { buildRowDisclosure } from "./managers/build-row-disclosure.mjs";
import { bindPageClicks } from "./managers/page-clicks.mjs";
import { buildPanelTabs } from "./managers/panel-tabs.mjs";
import { buildOpeningAreaControls } from "./managers/reveal-current-area.mjs";
import { showView } from "./managers/show-view.mjs";
import { showFromAddress } from "./managers/start-from-address.mjs";
import { buildBriefAndEmptyAreas } from "./views/brief-and-empty-areas.mjs";
import {
	buildComparisonFitView,
	buildComparisonProbe,
} from "./views/comparison-fit-view.mjs";
import { buildComparisonView } from "./views/comparison-table.mjs";
import { buildNamedItems } from "./views/named-items.mjs";
import { buildOverview } from "./views/overview.mjs";
import { buildPanelView } from "./views/panel.mjs";
import { buildReadingView } from "./views/reading-view.mjs";
import { buildServiceCard } from "./views/service-card.mjs";
import { buildSideColumn } from "./views/side-column.mjs";
import { buildSourceListView } from "./views/source-list.mjs";
import { buildStatementLines } from "./views/statement-lines.mjs";
import { renderCardNavigationBar } from "./views/steps-bar.mjs";

export {
	buildDrawerSideControls,
	listOrderedReferencePages,
	resolveAdjacentCards,
};

const pageKeyboard = {
	observeFocus: bindKeyboardFocus,
	observeInput: bindKeyboardInput,
};

export function bindReference({
	page,
	onLocalTarget,
	keyboard = pageKeyboard,
	onAddressChange = () => undefined,
}) {
	const readingControls = buildReadingControls(page, keyboard);
	const readingView = buildReadingView(page);
	const { bindPanelTabs, applyCurrentPanel } = buildPanelTabs(
		readingControls,
		readingView,
	);
	const { bindComparisonTables, applyTableFits } = buildComparisonFitting(
		buildComparisonControls(page, buildComparisonProbe),
		buildComparisonFitView(page),
		applyCurrentPanel,
	);
	const rows = buildRowDisclosure(readingControls);
	const headers = buildHeaderSizing(readingControls, readingView);
	const opening = buildOpeningAreaControls(readingControls, applyTableFits);
	bindPageClicks(readingControls, rows.applyRowOpen);
	bindPanelTabs();
	bindComparisonTables();
	bindHistory({
		layout: readingControls,
		presentation: {
			rows,
			applyCurrentPanel,
			stopOpeningLayout: opening.stopOpeningLayout,
		},
		onLocalTarget,
		onAddressChange,
	});
	return {
		showFromAddress: (intents) =>
			showFromAddress({
				layout: readingControls,
				view: readingView,
				presentation: {
					showAddressedView: (target) =>
						showView({
							layout: readingControls,
							view: readingView,
							presentation: { applyTableFits, rows, applyCurrentPanel },
							target,
						}),
					headers,
					opening,
					applyCurrentPanel,
				},
				openingActions: intents,
			}),
	};
}

export function buildReferencePage(inputs, signs) {
	const presentation = { ...inputs, ...signs };
	const statements = buildStatementLines(presentation);
	const details = { ...presentation, ...statements };
	const overview = buildOverview(presentation);
	const prepared = buildReferencePreparation(inputs);
	const comparison = buildComparisonView(details);
	const panels = buildPanelView({
		...details,
		...comparison,
		...buildNamedItems(details),
	});
	const sources = buildSourceListView(presentation);
	const card = buildServiceCard({
		...details,
		renderFormerNames: overview.renderFormerNames,
		...prepared,
		...panels,
		...sources,
	});
	const sideColumn = buildSideColumn(presentation);
	return {
		renderOverview: overview.renderOverview,
		renderServiceRow: overview.renderServiceRow,
		...buildBriefAndEmptyAreas(details),
		...sources,
		renderServiceCard: ({ service, area, path, group }) =>
			card.renderServiceCard({
				card: service,
				area,
				pagePath: path,
				article: prepared.buildServiceArticle(service, area, group),
			}),
		renderSideColumn: (page, masthead) =>
			sideColumn.renderSideColumn(
				page.at,
				prepared.buildReferenceNavigation(page),
				masthead,
			),
		renderCardNavigationBar: (page) =>
			renderCardNavigationBar(page, presentation),
	};
}
