// Reconcile quiz questions and artwork with the indexed area, thread and reference cards.
import { buildAddress } from "../../../src/shared/addresses/addresses.mjs";
import { buildCardPagePath } from "../../../src/cloudsoup/pages/paths.mjs";
import { isRecord } from "../../../src/shared/build/is-record.mjs";
import {
	resolveServiceFieldReference,
	resolveTermFieldReference,
} from "./check-cloudsoup.mjs";
import { checkThread } from "./check-thread.mjs";
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";

const ICON_COUNT = 3;
const TERM_KEY_LENGTH = 3;

const checkCardDisplay = (row, match, { path, context }) => {
	const { area, id, card, term, isTerm } = match;
	const { soup, reader, judge } = context;
	const { equal, expect } = judge;

	const page = isTerm ? null : buildCardPagePath(area, id);
	const href =
		page && soup.pages && Object.hasOwn(soup.pages, page)
			? buildAddress({ page, from: reader.settings.files.quizLanding })
			: null;

	equal(row.href, href, {
		path: path + ".href",
		meaning: "must lead to the registered page of " + row.key,
	});
	equal(row.name, (term?.name ?? card?.shortName ?? card.name).text, {
		path: path + ".name",
		meaning: "name must belong to " + row.key,
	});

	const reference = term
		? resolveTermFieldReference(soup.product, area, id) + ".name"
		: resolveServiceFieldReference(soup.product, area, id) +
			(card.shortName ? ".short_name" : ".name");

	equal(row.field, reference, {
		path: path + ".field",
		meaning: "field must belong to " + row.key,
	});
	if (card) {
		if (row.reportField !== undefined)
			equal(row.reportName, card.name.text, {
				path: path + ".reportName",
				meaning: "report name must belong to " + row.key,
			});
		equal(row.icon, card.icon, {
			path: path + ".icon",
			meaning: "icon must be the artwork of " + row.key,
		});
	} else
		expect(
			!Object.hasOwn(row, "icon"),
			path + ".icon",
			"term variant has no service artwork fields",
		);
};

const checkCardRow = (row, path, context) => {
	const { soup, judge } = context;
	const { expect, icon } = judge;

	const parts = row.key.split("/");
	const isTerm = parts.length === TERM_KEY_LENGTH && parts[0] === "terms";
	const [area, id] = isTerm ? parts.slice(1) : parts;
	const card = isTerm ? undefined : soup.readCard(area, id)?.card;
	const term = isTerm ? soup.terms.get(area + "/" + id) : undefined;

	if (soup.index)
		expect(
			card || term,
			path + ".key",
			"must name an actual Soup " + (isTerm ? "term" : "service"),
		);
	if (term || card) {
		checkCardDisplay(row, { area, id, card, term, isTerm }, { path, context });
	}
	if (typeof row.icon === "string") icon(row.icon, path + ".icon");
};

const checkCards = (reader, soup) => {
	const file = reader.settings.files.quizServices;
	const rows = reader.record(reader.settings.roles.quiz, file);

	if (!rows) return new Map();

	const judge = reader.judge(reader.settings.roles.quiz, file);
	const { equal, index } = judge;
	const cards = index(rows, (row) => row.key, { path: "$", field: "key" });

	if (soup.index) {
		const keys = [
			...soup.cards.keys(),
			...[...soup.terms.keys()].map((key) => "terms/" + key),
		];
		equal(
			[...cards.keys()].sort(calculateTextOrder),
			keys.sort(calculateTextOrder),
			{ path: "$", meaning: "card keys must cover Soup services and terms" },
		);
	}
	for (const [i, row] of rows.entries()) {
		checkCardRow(row, "$[" + i + "]", { soup, reader, judge });
	}

	return cards;
};

const checkQuestionServices = (question, path, context) => {
	const { area, soup, services, terms, judge } = context;
	const { equal, expect, index } = judge;

	const rightChoices = question.choices.filter((choice) => choice.is_right);

	expect(
		rightChoices.length === 1 || rightChoices.length === 2,
		path + ".choices",
		"question must have one or two right choices",
	);
	if (soup.index) {
		const expectedEvidence = [
			...new Set(
				rightChoices
					.filter((choice) => !terms.has(choice.subject))
					.map((choice) => choice.subject.split("/")[0]),
			),
		].sort(calculateTextOrder);
		equal(question.services, expectedEvidence, {
			path: path + ".services",
			meaning: "question services must match its right choices",
		});
	}
	index(question.services, (id) => id, { path: path + ".services", field: "" });
	for (const [j, service] of question.services.entries()) {
		expect(
			services.has(area + "/" + service),
			path + ".services[" + j + "]",
			service + " must name a service of " + area,
		);
	}
};

const checkQuestionPosition = (question, path, context) => {
	const {
		area,
		groups,
		groupsUsed,
		ids,
		positions,
		judge,
		previousGroupPosition,
		product,
	} = context;
	const { equal, expect } = judge;

	const isTerm = question.group === "terms/" + area + ".json";
	const group = groups.get(question.group);

	if (!isTerm) groupsUsed.add(question.group);
	expect(
		!ids.has(question.id),
		path + ".id",
		"duplicate question " + question.id,
	);
	ids.add(question.id);
	equal(question.area, area, {
		path: path + ".area",
		meaning: "question must belong to " + area,
	});

	const source = isTerm ? question.group : "groups/" + question.group + ".json";
	const position = positions.get(question.group) ?? 0;

	equal(
		question.field,
		product + "/" + source + "#questions[" + position + "]",
		{
			path: path + ".field",
			meaning:
				"question source must agree with its group position in " + source,
		},
	);
	positions.set(question.group, position + 1);
	expect(
		question.groupPosition >= previousGroupPosition,
		path + ".groupPosition",
		"questions must stay in indexed group order",
	);
	if (!isTerm)
		equal(group?.area, area, {
			path: path + ".group",
			meaning: "group must be indexed for " + area,
		});
};

const checkQuestions = (reader, soup, { catalogue, services, groups }) => {
	const ids = new Set();
	const questionsByArea = new Map();
	const groupsUsed = new Set();
	const terms = new Set([...soup.terms.values()].map((term) => term.id));

	for (const area of new Set(catalogue.areas)) {
		const file = "areas/" + area + ".json";
		const part = reader.record(reader.settings.roles.quiz, file);
		if (!part) continue;
		const judge = reader.judge(reader.settings.roles.quiz, file);
		const { expect, equal, index } = judge;
		questionsByArea.set(area, part.questions);
		equal(part.id, area, {
			path: "$.id",
			meaning: "area must name this indexed file",
		});
		const soupArea = soup.areas.get(area);
		if (soupArea)
			equal(part.name, soupArea.name.text, {
				path: "$.name",
				meaning: "area name must agree with Soup",
			});
		const positions = new Map();
		let previousGroupPosition = 0;
		for (const [i, question] of part.questions.entries()) {
			const path = "$.questions[" + i + "]";
			checkQuestionPosition(question, path, {
				product: reader.settings.roles.quiz,
				area,
				groups,
				groupsUsed,
				ids,
				positions,
				judge,
				previousGroupPosition,
			});
			previousGroupPosition = question.groupPosition;
			index(question.choices, (row) => row.id, { path: path + ".choices" });
			checkQuestionServices(question, path, {
				area,
				soup,
				services,
				terms,
				judge,
			});
			checkThread(judge, soup, { relationship: question, path });
			expect(
				question.thread.some((line) => line.pages.some(Boolean)),
				path + ".thread",
				"must supply an AWS page for the answer",
			);
		}
	}

	return { questionsByArea, groupsUsed };
};

const checkQuizIconSetting = (siteSettings, { expect }, activeRows) => {
	const mapping = siteSettings?.quizIcons;
	const isMapping = isRecord(mapping);

	expect(isMapping, "$.quizIcons", "must be an object");
	if (!isMapping) return false;

	const validRows = Object.entries(mapping).map(([area, ids]) => {
		const path = "$.quizIcons." + area;
		const isKnownArea = activeRows.includes(area);
		const isList =
			Array.isArray(ids) &&
			ids.every((id) => typeof id === "string" && id.length > 0);

		expect(isKnownArea, path, "must name an active quiz row");
		expect(isList, path, "must list service IDs");

		return isKnownArea && isList;
	});

	return validRows.every(Boolean);
};

const checkQuizzes = (
	reader,
	catalogue,
	{ soup, services, questionsByArea },
) => {
	if (questionsByArea.size !== new Set(catalogue.areas).size) return;

	const { equal, expect, index } = reader.judge(
		reader.settings.roles.quiz,
		reader.settings.files.quizCatalogue,
	);
	const activeAreas = [...questionsByArea].filter(
		([, questions]) => questions.length > 0,
	);
	const rows = activeAreas.map(([id]) => id);

	if (rows.length > 1) rows.unshift("all");
	index(catalogue.quizzes, (row) => row.id, { path: "$.quizzes" });
	equal(
		catalogue.quizzes.map((row) => row.id),
		rows,
		{
			path: "$.quizzes",
			meaning:
				"quiz rows must list the nonempty areas in catalogue order, with all only for several areas",
		},
	);
	if (soup.index)
		equal(catalogue.areas, soup.areaIds, {
			path: "$.areas",
			meaning: "area order and membership must agree with Soup",
		});

	const siteSettings = reader.config(
		reader.settings.roles.quiz,
		reader.settings.files.siteSettings,
		(value, judge) => checkQuizIconSetting(value, judge, rows),
	);

	if (!siteSettings) return;

	const configuredIcons = new Map(Object.entries(siteSettings.quizIcons));
	const quizIcons = new Map(
		activeAreas.map(([area, questions]) => {
			const counts = new Map();

			for (const question of questions)
				for (const service of question.services)
					counts.set(service, (counts.get(service) ?? 0) + 1);

			const ids =
				configuredIcons.get(area) ??
				[...counts.keys()]
					.sort(
						(firstArea, secondArea) =>
							counts.get(secondArea) - counts.get(firstArea) ||
							firstArea.localeCompare(secondArea),
					)
					.slice(0, ICON_COUNT);

			return [area, ids.map((id) => area + "/" + id)];
		}),
	);
	const largestAreas = activeAreas
		.toSorted(
			([, firstQuestions], [, secondQuestions]) =>
				secondQuestions.length - firstQuestions.length,
		)
		.slice(0, ICON_COUNT);
	const all =
		configuredIcons.get("all")?.map((service) => {
			const area = catalogue.areas.find((id) =>
				services.has(id + "/" + service),
			);

			return area + "/" + service;
		}) ??
		activeAreas
			.filter((row) => largestAreas.includes(row))
			.map(([area]) => quizIcons.get(area)[0]);

	quizIcons.set("all", all);
	for (const [i, row] of catalogue.quizzes.entries()) {
		const path = "$.quizzes[" + i + "].icons";
		equal(row.icons, quizIcons.get(row.id), {
			path,
			meaning:
				"quiz artwork must match the configured services or the question count of " +
				row.id,
		});
		for (const [position, key] of row.icons.entries())
			expect(
				services.has(key),
				path + "[" + position + "]",
				"no service card for quiz icon " + key,
			);
	}
};

export const checkBalloon = (reader, soup) => {
	const services = checkCards(reader, soup);
	const catalogue = reader.record(
		reader.settings.roles.quiz,
		reader.settings.files.quizCatalogue,
	);

	if (!catalogue) return;

	const { equal, index } = reader.judge(
		reader.settings.roles.quiz,
		reader.settings.files.quizCatalogue,
	);
	const groups = index(catalogue.groups, (row) => row.id, { path: "$.groups" });
	const soupGroups = new Map(
		[...soup.areas].flatMap(([area, record]) =>
			record.groups.map((group) => [group.id, { area, name: group.name.text }]),
		),
	);

	index(catalogue.labels, (row) => row.key, { path: "$.labels", field: "key" });
	for (const [i, group] of catalogue.groups.entries()) {
		const path = "$.groups[" + i + "]";
		equal(
			group.field,
			reader.settings.roles.quiz +
				// biome-ignore lint/security/noSecrets: Public diagnostic address for a group name.
				"/index.json#groups[id=" +
				group.id +
				"].name",
			{
				path: path + ".field",
				meaning: "group field must refer to its own indexed ID",
			},
		);
		if (soup.index) {
			const source = soupGroups.get(group.id);
			equal(group.area, source?.area, {
				path: path + ".area",
				meaning: "group must belong to its Soup group area",
			});
			if (source)
				equal(group.name, source.name, {
					path: path + ".name",
					meaning: "group name must match its Soup group",
				});
		}
	}

	const { questionsByArea, groupsUsed } = checkQuestions(reader, soup, {
		catalogue,
		services,
		groups,
	});

	if (questionsByArea.size === new Set(catalogue.areas).size) {
		equal(
			[...groups.keys()].sort(calculateTextOrder),
			[...groupsUsed].sort(calculateTextOrder),
			{
				path: "$.groups",
				meaning: "catalogue groups must have their own questions",
			},
		);
	}
	checkQuizzes(reader, catalogue, { soup, services, questionsByArea });
};
