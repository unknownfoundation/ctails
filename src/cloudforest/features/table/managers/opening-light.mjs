import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { play, soundOn } from "../../../adapters/sound-cues.mjs";
import {
	paintOpeningLightEnd,
	readOpeningLightAnimations,
	paintOpeningLightStart,
	paintTableLit,
} from "../views/opening-light.mjs";

export async function startOpeningLight(
	table,
	startTrackedMotion,
	bindTableAnimation,
) {
	paintOpeningLightStart(table);
	try {
		await startTrackedMotion(table, [], {
			duration: readMilliseconds("--lit-at"),
		}).finished;
		paintTableLit(table);
		if (soundOn) play("lantern");
		await Promise.all(
			readOpeningLightAnimations(table).map(
				(animation) => bindTableAnimation(animation).finished,
			),
		);
	} finally {
		paintOpeningLightEnd(table);
	}
}
