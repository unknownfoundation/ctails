  // Opening a link in another tab keeps this sitting available in its own tab.
  const isPlaying = () => sitting?.phase === 'question' || sitting?.phase === 'verdict';
  let leaveLink = null;
  function openLeave(link) { leaveLink = link; openDialog('d-leave', link); }
  document.addEventListener('click', (event) => {
    const link = event.target.closest(A_HREF);
    if (!link || !isPlaying() || link.getAttribute('aria-current')) return;
    if (!link.closest('.mh-small') || link.target === '_blank' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault(); openLeave(link);
  }, true);
  $('[data-do="leave"]').addEventListener('click', () => {
    const link = leaveLink; closeDialog(false);
    if (link) dispatch({ type: 'leave', destination: link.href });
  });

