// The names and groups a packed quiz must supply before setup can offer Start.
const namedQuizEntry = entry => typeof entry?.name === 'string' && typeof entry?.field === 'string';

export function checkQuizArea(part,id) {
  const groups = part?.groups;
  if (part?.id !== id || !namedQuizEntry(part.areaName) || !groups || typeof groups !== 'object' || Array.isArray(groups) ||
      !Object.values(groups).every(group => group?.area === id && namedQuizEntry(group))) {
    throw new Error('Invalid quiz area ' + id);
  }
}

export function copyQuizName(target,source) {
  target.textContent = source.textContent;
  for (const mark of ['data-field','data-label']) {
    const value = source.getAttribute(mark);
    if (value === null) target.removeAttribute(mark);
    else target.setAttribute(mark,value);
  }
}
