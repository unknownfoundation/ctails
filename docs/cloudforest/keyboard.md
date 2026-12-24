<!-- Written by scripts/generate/keyboard.mjs from src/shared/config/keyboard.mjs, the product keyboard map and page-registry.mjs; not edited by hand. -->

# Keyboard

A shared dispatcher runs the product’s mapped actions after the family’s keyboard actions.

## The Game

This page adds mapped actions.

`cloudforest/index.html`

| Keys | Where | Action | Source |
|---|---|---|---|
| `Enter` | a player's name field in "Set the table" | the next player's field, else the next control after the row | Product |
| `Enter` | the paused table, outside a focused control | wakes the owl without resuming play | Product |

## Last Card Rules

The browser’s common keys apply here.

`cloudforest/rules-last-card.html`

## Ladder Rules

The browser’s common keys apply here.

`cloudforest/rules-ladder.html`

## Collect Rules

The browser’s common keys apply here.

`cloudforest/rules-collect.html`

## Flash Cards Rules

The browser’s common keys apply here.

`cloudforest/rules-flash.html`

## Every Page

The family keys work wherever their action is available.

| Keys | Where | Action | Source |
|---|---|---|---|
| `Escape` | a window or layer is open | closes the top window or layer and returns focus to its opener | Family |
| `Space` | an open window, the quiz or the game, outside a field or control | presses the main action. With no action on a reading page, scrolls the page | Family |

On the table, Escape closes an open question or window first; with none open it pauses the game, and in the pause it plays on. Escape leaves the suit choice in place.

Native controls work on every page.

- `Tab` and `Shift+Tab` move from control to control in reading order. Keyboard navigation shows the focus ring.
- `Enter` follows a link or presses a button.
- `Space` presses a button or changes a switch.
