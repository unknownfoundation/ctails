// Opening questions have independent evidence regardless of the physical faces dealt.
import { independentStock } from './evidence-supply.mjs';

export function independentQuestions(questions,random,answered,preferred) {
  return independentStock(questions.toSorted((first,second)=>first.id.localeCompare(second.id)),random,{answered,preferred});
}

export function prepareRankedGame({questions,random,answered}) {
  return {questions:independentQuestions(questions,random,answered)};
}
