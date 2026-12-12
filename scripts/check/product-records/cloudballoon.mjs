// Reconcile quiz questions and artwork with the indexed area, thread and reference cards.
import { buildAddress } from "../../../src/shared/lib/addresses.mjs";
import { buildCardPagePath } from "../../../src/cloudsoup/pages/paths.mjs";
import { isObject } from "./relations.mjs";
import { serviceRef, termRef } from "./cloudsoup.mjs";
import { checkThread } from "./evidence.mjs";

const PRODUCT = "cloudballoon";
const LANDING = "cloudballoon/index.html";
const ICON_COUNT = 3;
const TERM_KEY_LENGTH = 3;

function checkCards(reader, soup) {
	const file = "cards/services.json";
	const rows = reader.record(PRODUCT, file);
	if (!rows) return new Map();
	const { expect, equal, index, icon } = reader.judge(PRODUCT, file);
	const cards = index(rows, (row) => row.key, "$", "key");
	if (soup.index) {
		const keys = [
			...soup.cards.keys(),
			...[...soup.terms.keys()].map((key) => "terms/" + key),
		];
		equal(
			[...cards.keys()].sort(),
			keys.sort(),
			"$",
			"card keys must cover Soup services and terms",
		);
	}
	for (const [i, row] of rows.entries()) {
		const path = "$[" + i + "]";
		const parts = row.key.split("/");
		const isTerm = parts.length === TERM_KEY_LENGTH && parts[0] === "terms";
		const [area, id] = isTerm ? parts.slice(1) : parts;
		const card = isTerm ? undefined : soup.card(area, id)?.card;
		const term = isTerm ? soup.terms.get(area + "/" + id) : undefined;
		if (soup.index)
			expect(
				card || term,
				path + ".key",
				"must name an actual Soup " + (isTerm ? "term" : "service"),
			);
		if (term || card) {
			const page = isTerm ? null : buildCardPagePath(area, id);
			const href =
				page && soup.pages && Object.hasOwn(soup.pages, page)
					? buildAddress({ page, from: LANDING })
					: null;
			equal(
				row.href,
				href,
				path + ".href",
				"must lead to the registered page of " + row.key,
			);
			equal(
				row.name,
				(term?.name ?? card?.shortName ?? card.name).text,
				path + ".name",
				"name must belong to " + row.key,
			);
			const ref = term
				? termRef(area, id) + ".name"
				: serviceRef(area, id) + (card.shortName ? ".short_name" : ".name");
			equal(row.field, ref, path + ".field", "field must belong to " + row.key);
			if (card) {
				if (row.reportField !== undefined)
					equal(
						row.reportName,
						card.name.text,
						path + ".reportName",
						"report name must belong to " + row.key,
					);
				equal(
					row.icon,
					card.icon,
					path + ".icon",
					"icon must be the artwork of " + row.key,
				);
			} else
				expect(
					!Object.hasOwn(row, "icon"),
					path + ".icon",
					"term variant has no service artwork fields",
				);
		}
		if (typeof row.icon === "string") icon(row.icon, path + ".icon");
	}
	return cards;
}

function checkQuestions(reader, soup, catalogue, services, groups) {
	const ids = new Set();
	const questionsByArea = new Map();
	const groupsUsed = new Set();
	const terms = new Set([...soup.terms.values()].map((term) => term.id));
	for (const area of new Set(catalogue.areas)) {
		const file = "areas/" + area + ".json";
		const part = reader.record(PRODUCT, file);
		if (!part) continue;
		const judge = reader.judge(PRODUCT, file);
		const { expect, equal, index } = judge;
		questionsByArea.set(area, part.questions);
		equal(part.id, area, "$.id", "area must name this indexed file");
		const soupArea = soup.areas.get(area);
		if (soupArea)
			equal(
				part.name,
				soupArea.name.text,
				"$.name",
				"area name must agree with Soup",
			);
		const positions = new Map();
		let previousGroupPosition = 0;
		for (const [i, question] of part.questions.entries()) {
			const path = "$.questions[" + i + "]";
			const isTerm = question.group === "terms/" + area + ".json";
			const group = groups.get(question.group);
			if (!isTerm) groupsUsed.add(question.group);
			expect(
				!ids.has(question.id),
				path + ".id",
				"duplicate question " + question.id,
			);
			ids.add(question.id);
			equal(
				question.area,
				area,
				path + ".area",
				"question must belong to " + area,
			);
			const source = isTerm
				? question.group
				: "groups/" + question.group + ".json";
			const position = positions.get(question.group) ?? 0;
			equal(
				question.field,
				PRODUCT + "/" + source + "#questions[" + position + "]",
				path + ".field",
				"question source must agree with its group position in " + source,
			);
			positions.set(question.group, position + 1);
			expect(
				question.groupPosition >= previousGroupPosition,
				path + ".groupPosition",
				"questions must stay in indexed group order",
			);
			previousGroupPosition = question.groupPosition;
			if (!isTerm)
				equal(
					group?.area,
					area,
					path + ".group",
					"group must be indexed for " + area,
				);
			index(question.choices, (row) => row.id, path + ".choices");
			const right = question.choices.filter((choice) => choice.is_right);
			expect(
				right.length === 1 || right.length === 2,
				path + ".choices",
				"question must have one or two right choices",
			);
			if (soup.index) {
				const expected = [
					...new Set(
						right
							.filter((choice) => !terms.has(choice.subject))
							.map((choice) => choice.subject.split("/")[0]),
					),
				].sort();
				equal(
					question.services,
					expected,
					path + ".services",
					"question services must match its right choices",
				);
			}
			index(question.services, (id) => id, path + ".services", "");
			for (const [j, service] of question.services.entries()) {
				expect(
					services.has(area + "/" + service),
					path + ".services[" + j + "]",
					service + " must name a service of " + area,
				);
			}
			checkThread(judge, soup, question, path);
			expect(
				question.thread.some((line) => line.pages.some(Boolean)),
				path + ".thread",
				"must supply an AWS page for the answer",
			);
		}
	}
	return { questionsByArea, groupsUsed };
}

function checkQuizIconSetting(site, { expect }, activeRows) {
	const mapping = site?.quizIcons;
	const isMapping = isObject(mapping);
	expect(isMapping, "$.quizIcons", "must be an object");
	if (!isMapping) return false;
	const validRows = Object.entries(mapping).map(([area, ids]) => {
		const path = "$.quizIcons." + area;
		const known = activeRows.includes(area);
		const isList =
			Array.isArray(ids) &&
			ids.every((id) => typeof id === "string" && id.length > 0);
		expect(known, path, "must name an active quiz row");
		expect(isList, path, "must list service IDs");
		return known && isList;
	});
	return validRows.every(Boolean);
}

function checkQuizzes(reader, catalogue, soup, services, questionsByArea) {
	if (questionsByArea.size !== new Set(catalogue.areas).size) return;
	const { equal, expect, index } = reader.judge(PRODUCT, "catalogue.json");
	const active = [...questionsByArea].filter(
		([, questions]) => questions.length > 0,
	);
	const rows = active.map(([id]) => id);
	if (rows.length > 1) rows.unshift("all");
	index(catalogue.quizzes, (row) => row.id, "$.quizzes");
	equal(
		catalogue.quizzes.map((row) => row.id),
		rows,
		"$.quizzes",
		"quiz rows must list the nonempty areas in catalogue order, with all only for several areas",
	);
	if (soup.index)
		equal(
			catalogue.areas,
			soup.areaIds,
			"$.areas",
			"area order and membership must agree with Soup",
		);
	const site = reader.config(PRODUCT, "config/site.json", (value, judge) =>
		checkQuizIconSetting(value, judge, rows),
	);
	if (!site) return;
	const configured = new Map(Object.entries(site.quizIcons));
	const quizIcons = new Map(
		active.map(([area, questions]) => {
			const counts = new Map();
			for (const question of questions)
				for (const service of question.services)
					counts.set(service, (counts.get(service) ?? 0) + 1);
			const ids =
				configured.get(area) ??
				[...counts.keys()]
					.sort((a, b) => counts.get(b) - counts.get(a) || a.localeCompare(b))
					.slice(0, ICON_COUNT);
			return [area, ids.map((id) => area + "/" + id)];
		}),
	);
	const largest = active
		.toSorted(([, a], [, b]) => b.length - a.length)
		.slice(0, ICON_COUNT);
	const all =
		configured.get("all")?.map((service) => {
			const area = catalogue.areas.find((id) =>
				services.has(id + "/" + service),
			);
			return area + "/" + service;
		}) ??
		active
			.filter((row) => largest.includes(row))
			.map(([area]) => quizIcons.get(area)[0]);
	quizIcons.set("all", all);
	for (const [i, row] of catalogue.quizzes.entries()) {
		const path = "$.quizzes[" + i + "].icons";
		equal(
			row.icons,
			quizIcons.get(row.id),
			path,
			"quiz artwork must match the configured services or the question count of " +
				row.id,
		);
		for (const [position, key] of row.icons.entries())
			expect(
				services.has(key),
				path + "[" + position + "]",
				"no service card for quiz icon " + key,
			);
	}
}

export function checkBalloon(reader, soup) {
	const services = checkCards(reader, soup);
	const catalogue = reader.record(PRODUCT, "catalogue.json");
	if (!catalogue) return;
	const { equal, index } = reader.judge(PRODUCT, "catalogue.json");
	const groups = index(catalogue.groups, (row) => row.id, "$.groups");
	const soupGroups = new Map(
		[...soup.areas].flatMap(([area, record]) =>
			record.groups.map((group) => [group.id, { area, name: group.name.text }]),
		),
	);
	index(catalogue.labels, (row) => row.key, "$.labels", "key");
	for (const [i, group] of catalogue.groups.entries()) {
		const path = "$.groups[" + i + "]";
		equal(
			group.field,
			"cloudballoon/index.json#groups[id=" + group.id + "].name",
			path + ".field",
			"group field must refer to its own indexed ID",
		);
		if (soup.index) {
			const source = soupGroups.get(group.id);
			equal(
				group.area,
				source?.area,
				path + ".area",
				"group must belong to its Soup group area",
			);
			if (source)
				equal(
					group.name,
					source.name,
					path + ".name",
					"group name must match its Soup group",
				);
		}
	}
	const { questionsByArea, groupsUsed } = checkQuestions(
		reader,
		soup,
		catalogue,
		services,
		groups,
	);
	if (questionsByArea.size === new Set(catalogue.areas).size) {
		equal(
			[...groups.keys()].sort(),
			[...groupsUsed].sort(),
			"$.groups",
			"catalogue groups must have their own questions",
		);
	}
	checkQuizzes(reader, catalogue, soup, services, questionsByArea);
}
