// Each upper bound is exclusive.

export function screenClassOf(width,classes) {
  let match=classes.desktop;
  for (const screen of Object.values(classes)) {
    if (width<screen.below && screen.below<(match.below??Infinity)) match=screen;
  }
  return match.name;
}

export function phoneDialogOf(width,{narrowBelow,compactBelow}) {
  if (width < narrowBelow) return 'narrow';
  if (width < compactBelow) return 'compact';
  return null;
}

export function installScreenClass(classes,classOf,dialogOf) {
  const {dialogs} = classes.phone;
  const update = () => {
    const width = innerWidth;
    const {dataset} = document.documentElement;
    dataset.screenClass = classOf(width,classes);
    const dialog = dialogOf(width,dialogs);
    if (dialog) dataset.phoneDialog = dialog;
    else delete dataset.phoneDialog;
  };
  update();
  addEventListener('resize',update);
}
