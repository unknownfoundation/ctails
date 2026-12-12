// Focus moved by the script draws no ring: a ring is the keyboard's alone (the family's focus ring). Focus goes back to
// the dialog's button by script after its title held it by script, so the browser would ring the button even when the
// dialog was shut by a pointer; the button keeps the focus, without its ring, until it loses it, unless the last thing
// used was a key. A pointer's press on the search field gives it the caret without a ring; the keyboard's focus keeps
// the ring.
import { q } from "./search.mjs";
import { byKey } from "../../../shared/interaction/focus-ring.mjs";

export function bindRegisterFocus() {
  q.addEventListener("focus", () => {
    q.toggleAttribute("data-quiet-focus", !byKey);
    q.scrollIntoView({ block: "nearest" });
  });
  q.addEventListener("blur", () => q.removeAttribute("data-quiet-focus"));
}
