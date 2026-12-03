// Closed specimens can report zero height before they enter layout.
for (const frame of document.querySelectorAll('.button-family iframe')) {
  function measure() {
    const gallery = frame.contentDocument?.querySelector('.specimen-gallery');
    if (!gallery) return;
    const size = () => {
      const height = Math.ceil(gallery.getBoundingClientRect().height);
      if (height > 0) frame.height = String(height);
    };
    size();
    new ResizeObserver(size).observe(gallery);
  }
  frame.addEventListener('load', measure);
  measure();
}
