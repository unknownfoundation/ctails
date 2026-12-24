import { SHEET_ACTION_ATTRIBUTE } from "../../../../shared/consts/window-state.mjs";

export const CATALOGUE_ID = "catalogue";

export const QUIZ_ROW_CLASS = "quiz-row";

export const END_ID = "end";

export const LENGTH_OPTIONS = ".length-choices:not(.time-choices)";

export const TIME_OPTIONS = ".time-choices";

export const STEM = ".stem";

export const ANSWER = ".answer";

export const CHOICES = ".choices";

export const TIMER = ".timer";

export const CHOICE = ".choice";

export const CONFIRM_TWO = ".confirm-two";

export const NEXT = ".next";

export const NEXT_WORD = ".next > span";

export const SIGNAL_LOG = ".signal-log";

export const QUIZ_ICONS = ".quiz-icons";

export const LINK_WITH_ADDRESS = "a[href]";

export const SETUP_DIALOG_ID = "dialog-set";

export const SETUP_DIALOG = `#${SETUP_DIALOG_ID}`;

export const LEAVE_DIALOG_ID = "dialog-leave";

export const LEAVE_DIALOG = `#${LEAVE_DIALOG_ID}`;

export const AWAY_DIALOG_ID = "dialog-away";

export const AWAY_DIALOG = `#${AWAY_DIALOG_ID}`;

export const ABOUT_DIALOG_ID = "dialog-about";

export const ABOUT_DIALOG = `#${ABOUT_DIALOG_ID}`;

export const BACK_ACTION = "back";

export const BACK_CONTROL = `[${SHEET_ACTION_ATTRIBUTE}="${BACK_ACTION}"]`;

export const START_ACTION = "start";

export const START_CONTROL = `[${SHEET_ACTION_ATTRIBUTE}="${START_ACTION}"]`;

export const RESUME_ACTION = "resume";

export const RESUME_CONTROL = `[${SHEET_ACTION_ATTRIBUTE}="${RESUME_ACTION}"]`;

export const STAY_ACTION = "stay";

export const STAY_CONTROL = `[${SHEET_ACTION_ATTRIBUTE}="${STAY_ACTION}"]`;

export const LEAVE_ACTION = "leave";

export const LEAVE_CONTROL = `[${SHEET_ACTION_ATTRIBUTE}="${LEAVE_ACTION}"]`;
