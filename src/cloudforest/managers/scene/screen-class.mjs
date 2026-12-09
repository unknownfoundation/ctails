// Each upper bound is exclusive.

export function screenClassOf(width,classes) {
  let match=classes.desktop;
  for (const screen of Object.values(classes)) {
    if (width<screen.below && screen.below<(match.below??Infinity)) match=screen;
  }
  return match.name;
}

export function phoneDialogOf(width,{narrowBelow}) {
  if (width < narrowBelow) return 'narrow';
  return null;
}
