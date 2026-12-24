// Opening questions have independent evidence regardless of the physical faces dealt.
import { selectIndependentQuestions } from "./evidence-supply.mjs";

export const buildRankedSupply = ({ questions, random, answered }) => {
	return {
		questions: selectIndependentQuestions({ questions, random, answered }),
	};
};
