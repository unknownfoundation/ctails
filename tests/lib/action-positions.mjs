// Measure the fitted actions and their position in a built window.
import assert from 'node:assert/strict';

const RENDERING_TOLERANCE = 1;
const MIN_TEXT_INSET = [8, 16, 8, 16];
const PHONE_ACTION_ROW_WIDTH = 360;

export function readActionPositions(container) {
  const panel = document.querySelector(container);
  const row = panel?.querySelector('.family-sheet-actions');
  if (!row) return null;
  const panelBox = panel.getBoundingClientRect();
  const panelStyle = getComputedStyle(panel);
  const left = panelBox.left + parseFloat(panelStyle.borderLeftWidth) + parseFloat(panelStyle.paddingLeft);
  const right = panelBox.right - parseFloat(panelStyle.borderRightWidth) - parseFloat(panelStyle.paddingRight);
  const buttons = [...row.children].filter(button => button.matches('.btn') && button.getClientRects().length);
  const boxes = buttons.map(button => button.getBoundingClientRect());
  const [, middle, third] = boxes;
  const style = getComputedStyle(row);
  const insets = buttons.map(button => {
    const face = getComputedStyle(button.firstElementChild);
    return [face.paddingTop, face.paddingRight, face.paddingBottom, face.paddingLeft].map(parseFloat);
  });
  return {
    labels: buttons.map(button => button.textContent.trim()),
    viewportWidth: innerWidth, contentWidth: right - left, gap: parseFloat(style.columnGap), rowGap: parseFloat(style.rowGap), insets,
    heights: boxes.map(box => box.height), widths: boxes.map(box => box.width),
    middleInset: third ? right - middle.right : null,
    leftInset: boxes.length > 1 ? boxes[0].left - left : 0,
    rightInset: boxes.length ? right - boxes.at(-1).right : null,
    gaps: boxes.slice(1).map((box, index) => box.left - boxes[index].right),
    topOffsets: boxes.map(box => box.top - boxes[0].top),
    widthOffsets: buttons.map((button, index) => {
      const style = button.getAttribute('style');
      button.style.cssText = 'position:fixed;inline-size:max-content;max-inline-size:none;visibility:hidden';
      const width = button.getBoundingClientRect().width;
      if (style === null) button.removeAttribute('style');
      else button.setAttribute('style', style);
      return boxes[index].width - width;
    }),
  };
}

export function assertActionPositions(geometry, state, labels) {
  const nearZero = value => value !== null && Math.abs(value) <= RENDERING_TOLERANCE;
  const leave = new URL(state, 'file:///').searchParams.get('state') === 'abandon' &&
    geometry?.labels.length === labels.length;
  const wraps = leave && geometry.viewportWidth < PHONE_ACTION_ROW_WIDTH &&
    geometry.widths.reduce((sum, width) => sum + width, 2 * geometry.gap) > geometry.contentWidth;
  const rowsHold = wraps
    ? nearZero(geometry.topOffsets[1]) && nearZero(geometry.middleInset) &&
      nearZero(geometry.topOffsets[2] - Math.max(...geometry.heights.slice(0, 2)) - geometry.rowGap) &&
      geometry.gaps[0] >= geometry.gap - RENDERING_TOLERANCE
    : geometry?.topOffsets.every(nearZero) && geometry.gaps.every(gap => gap >= (leave ? geometry.gap : 0) - RENDERING_TOLERANCE && nearZero(gap - geometry.gaps[0]));
  assert.ok(geometry && geometry.labels.join() === labels.join() &&
    nearZero(geometry.leftInset) && nearZero(geometry.rightInset) &&
    rowsHold && geometry.widthOffsets.every(nearZero) &&
    (!leave || geometry.insets.every(insets => insets.every((inset, index) => inset >= MIN_TEXT_INSET[index]))),
  state + ' actions fit their labels at the content edges with equal gaps: ' + JSON.stringify(geometry));
}

