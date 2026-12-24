<!-- Written by scripts/generate/keyboard.mjs from src/shared/config/keyboard.mjs, the product keyboard map and page-registry.mjs; not edited by hand. -->

# Keyboard

A shared dispatcher runs the product’s mapped actions after the family’s keyboard actions.

## The Quiz

This page adds browser controls.

`cloudballoon/index.html`

| Keys | Where | Action | Source |
|---|---|---|---|
| `Enter` | the first link, “Skip to the quiz” | moves focus past the family bar to the main content | Browser |
| `Tab`, `Shift+Tab` | a dialog is open, with focus initially on its title | reaches the controls inside the dialog while the controls behind it are inert | Browser |
| `Left Arrow`, `Right Arrow`, `Up Arrow`, `Down Arrow` | a radio button under “Questions” or “Time” in “Set the quiz” | selects another available question count or time per question, skipping disabled counts | Browser |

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
