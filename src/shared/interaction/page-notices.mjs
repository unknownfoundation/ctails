// Keep one presentation and one queue for this page.
import { bindNotices } from "./present-notices.mjs";

export let pageNotices;

export function bindPageNotices() {
  pageNotices = bindNotices(document);
}
