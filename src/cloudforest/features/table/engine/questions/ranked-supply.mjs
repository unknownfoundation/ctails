// Opening questions have independent evidence regardless of the physical faces dealt.
import { selectIndependentQuestions } from "./evidence-supply.mjs";

export function buildRankedSupply({ questions, random, answered }) {
	return {
		questions: selectIndependentQuestions({ questions, random, answered }),
	};
}
