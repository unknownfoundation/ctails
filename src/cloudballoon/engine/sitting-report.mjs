// A retry replaces the latest result of each answered question before the sitting is tallied.
export function report(state) {
  const missed = [], timed = [], services = new Map();
  let right = 0;
  for (const question of state.questions) {
    const result = Object.hasOwn(state.results, question.id) ? state.results[question.id] : undefined;
    const correct = result?.outcome === 'right';
    if (correct) right++;
    else if (result) {
      missed.push({ id: question.id, ...result });
      if (result.outcome === 'late') timed.push(question.id);
    }
    for (const id of new Set(question.services)) {
      const row = services.get(id) ?? { right: 0, n: 0 };
      row.n++;
      if (correct) row.right++;
      services.set(id, row);
    }
  }
  const total = state.questions.length;
  return { right, n: total, missed, timed, byService: Object.fromEntries(services), height: state.height, summit: right === total };
}
