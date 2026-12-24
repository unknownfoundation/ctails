// Each captured page starts with reproducible time and entropy.
import { readFileSync } from "node:fs";
import {
	buildSourceFileReader,
	ROOT,
} from "../../../../src/shared/build/source-files.mjs";

const CLOCK_NOON = "T12:00:00Z";

const sources = buildSourceFileReader(ROOT);

const clockRecord = sources.resolvePhysicalFile(
	"data/cloudsunset/register/index.json",
);

const CLOCK_FROM = JSON.parse(readFileSync(clockRecord)).checkedOn + CLOCK_NOON;

const RANDOM_SEED = 20261121,
	RANDOM_MULTIPLIER = 1103515245,
	RANDOM_INCREMENT = 12345,
	RANDOM_MODULUS = 2147483648;

export const steadySource = (fixedClock) => `(() => {
	let seed = ${RANDOM_SEED};
	Math.random = () => {
		seed = (seed * ${RANDOM_MULTIPLIER} + ${RANDOM_INCREMENT}) % ${RANDOM_MODULUS};
		return seed / ${RANDOM_MODULUS};
	};
	// Forest's fresh deals read their input from crypto. Keep that input reproducible across captures.
	let entropySeed = ${RANDOM_SEED};
	const nativeValues = crypto.getRandomValues.bind(crypto);
	crypto.getRandomValues = (array) => {
		nativeValues(array);
		const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
		for (let index = 0; index < bytes.length; index++) {
			entropySeed = (entropySeed * ${RANDOM_MULTIPLIER} + ${RANDOM_INCREMENT}) % ${RANDOM_MODULUS};
			bytes[index] = Math.floor(entropySeed / ${RANDOM_MODULUS} * 256);
		}
		return array;
	};
	const RealDate = Date, start = RealDate.now(), from = ${JSON.stringify(Date.parse(CLOCK_FROM))};
	const now = () => from ${fixedClock ? "" : "+ (RealDate.now() - start)"};
	class SteadyDate extends RealDate {
		constructor(...args) { super(...(args.length ? args : [now()])); }
		static now() { return now(); }
	}
	window.Date = SteadyDate;
})();`;
