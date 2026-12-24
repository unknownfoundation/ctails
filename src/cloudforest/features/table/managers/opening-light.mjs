import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { play, soundOn } from "../../../adapters/sound-cues.mjs";
import {
	clearOpeningLight,
	readOpeningLightAnimations,
	showOpeningLight,
	showTableLit,
} from "../views/opening-light.mjs";

export async function lightUp(table, trackMotion, trackTableAnimation) {
	showOpeningLight(table);
	try {
		await trackMotion(table, [], { duration: readMilliseconds("--lit-at") })
			.finished;
		showTableLit(table);
		if (soundOn) play("lantern");
		await Promise.all(
			readOpeningLightAnimations(table).map(
				(animation) => trackTableAnimation(animation).finished,
			),
		);
	} finally {
		clearOpeningLight(table);
	}
}
