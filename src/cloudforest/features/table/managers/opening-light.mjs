import { writeSoundCue } from "../../../adapters/sound-cues.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { readOpeningLightAnimations } from "../adapters/light-boxes.mjs";
import {
	paintOpeningLightEnd,
	paintOpeningLightStart,
	paintTableLit,
} from "../views/opening-light.mjs";

export const startOpeningLight = async (
	table,
	startTrackedMotion,
	bindTableAnimation,
) => {
	paintOpeningLightStart(table);
	try {
		await startTrackedMotion(table, [], {
			duration: readMilliseconds("--lit-at"),
		}).finished;
		paintTableLit(table);
		writeSoundCue("lantern");
		await Promise.all(
			readOpeningLightAnimations(table).map(
				(animation) => bindTableAnimation(animation).finished,
			),
		);
	} finally {
		paintOpeningLightEnd(table);
	}
};
