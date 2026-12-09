// The root screen class is available before the styles are applied.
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
