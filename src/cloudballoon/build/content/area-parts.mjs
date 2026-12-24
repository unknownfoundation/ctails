// The generated payload retains the field order used for the published part checksums.

import { join } from "node:path";
import { constants } from "node:zlib";
import {
	formatPackedJson,
	formatPartRegistration,
} from "../../../shared/build/packed-parts.mjs";
import { AWS_ICON_ASSET_DIRECTORY } from "../../../shared/consts/icon-paths.mjs";
import { readFamilySourcePath } from "../../../shared/build/places.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { listQuestionCardKeys } from "../../features/quiz/quiz.mjs";
import { SOURCE_ROOT } from "../paths.mjs";
import { areaNamesById } from "./read-catalogue.mjs";
import { serviceGroupsById, servicesByCardKey } from "./read-quiz-data.mjs";

const buildAreaPartQuestion = ({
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
}) => {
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
};

export const formatAreaPart = (id, questions) => {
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
			const iconSource = icon
				? `data:image/svg+xml;base64,${buildSourceFileReader(SOURCE_ROOT)
						.read(join(readFamilySourcePath(), AWS_ICON_ASSET_DIRECTORY, icon))
						.toString("base64")}`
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
	const packed = formatPackedJson(
		{
			id,
			areaName: areaNamesById[id],
			groups,
			questions: questions.map(buildAreaPartQuestion),
			services,
		},
		{ level: constants.Z_DEFAULT_COMPRESSION },
	);
	return formatPartRegistration(id, packed);
};
