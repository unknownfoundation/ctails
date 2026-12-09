// The tick and the cross of the sprite, inside every mark: a verdict is told by a sign as well as by colour, and which one
// shows follows the row's state (question.css), the same size and place at every height of a row.
const VERDICT_SIGNS = '<svg class="choice-sign" viewBox="0 0 20 20" focusable="false"><use class="sign-right" href="#choice-right"/><use class="sign-wrong" href="#choice-wrong"/></svg>';

export function choiceFace({ text, icon = '', note = '' }) {
  return '<span class="choice-face"><span class="choice-mark" aria-hidden="true">' + VERDICT_SIGNS + '</span>' + icon +
    '<span class="choice-words"><span class="choice-text">' + text + '</span>' + note + '</span></span>';
}
