  // ---------- leaving in the middle of a quiz by the quiz masthead: "Leave the quiz?" ----------
  // A link that opens a new tab asks nothing: the quiz stays here in its own tab.
  const playing = () => ['question', 'right', 'wrong'].includes(world.dataset.state);
  let leaveTo = null;
  function openLeave(a) { leaveTo = a; openDialog('d-leave', a); }
  document.addEventListener('click', (e) => {
    const a = e.target.closest(A_HREF);
    if (!a || !playing() || a.getAttribute('aria-current')) return;
    if (!a.closest('.mh-small') || a.target === '_blank' || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); openLeave(a);
  }, true);
  $('[data-do="leave"]').addEventListener('click', () => {
    const a = leaveTo; closeDialog(false);
    if (a) dispatch({ type: 'leave', destination: a.href });
  });

