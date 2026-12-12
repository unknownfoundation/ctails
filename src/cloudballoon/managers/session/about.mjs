// About has one body in the document and uses the family binder when scripts are ready.
import { $ } from "../../adapters/core.mjs";
import { bindReadingSheet } from "../../../shared/interaction/reading-sheet.mjs";
import { dialogState } from "./dialog-state.mjs";
import { syncClock } from "./answer-timer.mjs";
import { returnFromDialog } from "./dialogs.mjs";
let about;
let aboutOpen;
export let openAbout;

export function bindQuizAbout() {
  about = $('#d-about');
  aboutOpen = $('.about-open');
  openAbout = bindReadingSheet({
    dialog: about, trigger: aboutOpen,
    onOpen() {
      dialogState.dialog = about;
      dialogState.dialogFrom = aboutOpen;
      syncClock();
    },
    onClose() {
      if (dialogState.dialog !== about) return;
      dialogState.dialog = null;
      syncClock();
    },
    restoreFocus() {
      if (!dialogState.dialog) returnFromDialog(dialogState.dialogFrom);
    },
  });
  document.documentElement.classList.add('controls-ready');
}
