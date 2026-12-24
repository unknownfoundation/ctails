// The one line a screen reader hears when the turn moves on, a question opens or a verdict is given; the script writes
// it.
import { ANNOUNCER_ID } from "../consts/table-markup.mjs";

export const renderAnnouncer =
	() => `  <p class="visually-hidden" role="status" id="${ANNOUNCER_ID}"></p>

`;
