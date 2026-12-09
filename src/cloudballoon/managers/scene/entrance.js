  // The last visible cloud ends the entrance, including the second pair on desktop.
  if (!frozen && !dialogAt) {
    world.classList.add('entering');
    const partClouds = () => requestAnimationFrame(() => world.classList.add('parted'));
    if (document.readyState === 'complete') partClouds(); else window.addEventListener('load', partClouds, { once: true });
    const lastCloud = getComputedStyle($('.parting-desktop')).display === 'none' ? $('.parting-cloud-right') : $('.desktop-parting-cloud-tall');
    lastCloud.addEventListener('animationend', () => { world.classList.remove('entering', 'parted'); animateSunVerdict(true); }, { once: true });
  }
