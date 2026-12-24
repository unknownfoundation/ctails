// Opening questions have independent evidence regardless of the physical faces dealt.
import { independentQuestions } from "./evidence-supply.mjs";

export function prepareRankedGame({ questions, random, answered }) {
	return { questions: independentQuestions(questions, random, answered) };
}
