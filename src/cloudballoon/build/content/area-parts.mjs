// The generated payload retains the field order used for the published part checksums.
import { FAMILY_SOURCE_PATH } from "../../../shared/build/places.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { formatPartRegistration } from "../../../shared/build/packed-parts.mjs";
import { listQuestionCardKeys } from "../../features/quiz/quiz.mjs";
import {
	areaNamesById,
	serviceGroupsById,
	servicesByCardKey,
} from "./read-catalogue.mjs";
import { SOURCE_ROOT } from "../paths.mjs";

function buildAreaPartQuestion({
	id,
	family,
	choice_kind,
	difficulty,
	band,
	situation,
	ask,
	rests_on,
	services,
	choices,
	thread,
	field,
	area,
	group,
	groupPosition,
	kind,
}) {
	return {
		id,
		family,
		choice_kind,
		difficulty,
		band,
		situation,
		ask,
		rests_on,
		services,
		choices: choices.map(
			({
				id: choiceId,
				subject,
				is_right,
				text,
				statement,
				difference,
				facts,
			}) => ({
				id: choiceId,
				subject,
				is_right,
				text,
				statement,
				difference,
				facts,
			}),
		),
		thread: thread.map(({ pointer, card, pages, checked_on }) => ({
			pointer,
			card,
			pages,
			checked_on,
		})),
		field,
		area,
		group,
		groupPosition,
		kind,
	};
}

export function formatAreaPart(id, questions) {
	const serviceIds = new Set(questions.flatMap(listQuestionCardKeys));
	const services = Object.fromEntries(
		[...serviceIds].map((key) => {
			const {
				name,
				field,
				href: linkAddress,
				icon,
				reportName,
				reportField,
			} = servicesByCardKey[key];
			if (icon === undefined)
				return [key, { name, field, href: linkAddress, iconSrc: null }];
			const image =
				icon &&
				buildSourceFileReader(SOURCE_ROOT).read(
					join(FAMILY_SOURCE_PATH, "assets/icons/aws", icon),
				);
			const iconSource = image
				? `data:image/svg+xml;base64,${image.toString("base64")}`
				: null;
			return [
				key,
				{
					name,
					field,
					icon,
					iconSrc: iconSource,
					href: linkAddress,
					reportName,
					reportField,
				},
			];
		}),
	);
	const groups = Object.fromEntries(
		Object.entries(serviceGroupsById).filter(([, group]) => group.area === id),
	);
	const bytes = gzipSync(
		JSON.stringify({
			id,
			areaName: areaNamesById[id],
			groups,
			questions: questions.map(buildAreaPartQuestion),
			services,
		}),
	);
	return formatPartRegistration(id, bytes.toString("base64"));
}
