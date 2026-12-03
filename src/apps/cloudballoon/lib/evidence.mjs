// Joins a verdict’s choice markings to their statements and differences.
export function evidence(question, pickedIds = null) {
  const choices = question.choices.map(choice => {
    const { id, text, facts, statement } = choice;
    if (pickedIds === null) return { id, text, facts };
    const picked = pickedIds.includes(id);
    const mark = choice.is_right ? (picked ? 'picked-right' : 'omitted-right') : (picked ? 'picked-wrong' : null);
    return { id, text, facts, mark, statement, difference: mark === 'picked-wrong' ? choice.difference : null };
  });
  return { choices };
}
