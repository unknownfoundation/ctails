<!-- Written by scripts/generate/keyboard.mjs from src/shared/config/keyboard.mjs, the product keyboard map and page-registry.mjs; not edited by hand. -->

# Keyboard

A shared dispatcher runs the product’s mapped actions after the family’s keyboard actions.

## The List

This page adds browser controls.

`cloudsunset/index.html`

| Keys | Where | Action | Source |
|---|---|---|---|
| `Left Arrow`, `Right Arrow`, `Home`, `End`, `Page Up`, `Page Down` | the date slider | moves the day, as the browser's own slider does | Browser |

## Every Page

The family keys work wherever their action is available.

| Keys | Where | Action | Source |
|---|---|---|---|
| `Escape` | a window or layer is open | closes the top window or layer and returns focus to its opener | Family |
| `Space` | an open window, the quiz or the game, outside a field or control | presses the main action. With no action on a reading page, scrolls the page | Family |

Native controls work on every page.

- `Tab` and `Shift+Tab` move from control to control in reading order. Keyboard navigation shows the focus ring.
- `Enter` follows a link or presses a button.
- `Space` presses a button or changes a switch.
