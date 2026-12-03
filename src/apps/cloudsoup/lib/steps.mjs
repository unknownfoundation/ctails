// Previous and Next follow the order of the area index.
import { VIEW_AREA, VIEW_CARD, VIEW_TERMS } from '../consts/views.mjs';

// areas: the adapted areas, in the index's order, each with its services in the page's order
function orderViews(areas) {
  const views = [];
  for (const area of areas) {
    views.push(Object.freeze({ kind: VIEW_AREA, area }));
    for (const card of area.services) views.push(Object.freeze({ kind: VIEW_CARD, area, card }));
  }
  views.push(Object.freeze({ kind: VIEW_TERMS }));
  return Object.freeze(views);
}

// whether a view is the one a key names: { kind, id }, the id an area's or a card's, none for the terms
function isViewOf(view, { kind, id }) {
  if (view.kind !== kind) return false;
  if (kind === VIEW_TERMS) return true;
  return (kind === VIEW_AREA ? view.area.id : view.card.id) === id;
}

// Service reading order passes through consecutive cards without stopping on an overview.
function stepsOf(views, key) {
  const cards = views.filter(view => view.kind === VIEW_CARD);
  const at = cards.findIndex((view) => isViewOf(view, key));
  if (at < 0) throw new Error(`steps: the site's order holds no view ${key.kind} ${key.id ?? ''}`);
  return Object.freeze({ previous: cards[at - 1] ?? null, next: cards[at + 1] ?? null });
}

export { orderViews, stepsOf };
