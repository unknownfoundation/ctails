  // ---------- the entrance, on a plain visit only: two clouds part once the page has loaded, then the sun opens its rays once ----------
  // The entrance ends with its last cloud: on a desktop the second pair's.
  if (!frozen && !dialogAt) {
    world.classList.add('entering');
    const part = () => requestAnimationFrame(() => world.classList.add('parted'));
    if (document.readyState === 'complete') part(); else window.addEventListener('load', part, { once: true });
    const last = getComputedStyle($('.parting-b')).display === 'none' ? $('.part-r') : $('.part2-r');
    last.addEventListener('animationend', () => { world.classList.remove('entering', 'parted'); sunSays(true); }, { once: true });
  }
