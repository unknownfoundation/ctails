// Scratch copies use the same local home in a checkout and a source archive.
import { GIT_MARKER } from "../../../src/shared/build/source-files.mjs";

export const REPOSITORY_SCRATCH = Object.freeze({
	folder: ".tmp",
	defaultDirectory: ".tmp/scratch",
	gitMarker: GIT_MARKER,
});
