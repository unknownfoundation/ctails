// Shared selectors within the register.
import {
	ENDED_BY_GROUP,
	SECTION_VERSIONS,
} from "../../../consts/register-vocabulary.mjs";

export const ROW_CLASS = "row";

export const DAYS_LEFT_CLASS = "days-left";

export const ROW = `.${ROW_CLASS}`;

export const ROW_NAME_CLASS = "row-name";

export const ROW_NAME = `.${ROW_NAME_CLASS}`;

export const ROW_KNOB_CLASS = "row-knob";

export const ROW_KNOB = `.${ROW_KNOB_CLASS}`;

export const NEXT_NAME_CLASS = "next-name";

export const NEXT_NAME = `.${NEXT_NAME_CLASS}`;

export const ROW_WHEN_CLASS = "row-when";

export const ROW_WHEN = `.${ROW_WHEN_CLASS}`;

export const DATE_LABEL_CLASS = "date-label";

export const DATE_LABEL = `.${DATE_LABEL_CLASS}`;

export const ROWS_CLASS = "rows";

export const ROWS = `.${ROWS_CLASS}`;

export const ROW_ITEMS = `${ROWS} > li`;

export const ROWS_SHOWN = `${ROW_ITEMS}:not([hidden])`;

export const SECTION_CLASS = "section";

export const SECTION = `.${SECTION_CLASS}`;

export const ENTRY_GROUP_CLASS = "entry-group";

export const ENTRY_GROUP = `.${ENTRY_GROUP_CLASS}`;

export const ENTRY_GROUP_WHEN_CLASS = "entry-group-when";

export const ENTRY_GROUP_WHEN = `.${ENTRY_GROUP_WHEN_CLASS}`;

export const MAIN_ENTRY_GROUPS = `main ${ENTRY_GROUP}`;

export const GONE_BY = `.${ENDED_BY_GROUP}`;

export const VERSION_SECTION = `#${SECTION_VERSIONS}`;

export const REGISTER_WORDS_ID = "sunset-words";

export const DIAL_INPUT_ID = "when";

export const DIAL_BACK_ID = "back";

export const ENTRY_CONTEXT_ID = "entry-context";

export const SEARCH_CONTAINER_ID = "finder";

export const FIND_INPUT_ID = "find-input";

export const FIND_EMPTY_ID = "find-empty";

export const NO_TIME_ATTRIBUTE = "data-no-time";

export const NOW_ATTRIBUTE = "data-now";

export const NOW_SELECTOR = `[${NOW_ATTRIBUTE}]`;

export const TILE_BY_WORD = "tile.by";

export const DAY_ANNOUNCEMENT_ID = "day-announcement";
