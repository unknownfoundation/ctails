// Closed specimens can report zero height before they enter layout.
for (const frame of document.querySelectorAll('.button-family iframe')) {
  function observeGalleryHeight() {
    const gallery = frame.contentDocument?.querySelector('.specimen-gallery');
    if (!gallery) return;
    const updateFrameHeight = () => {
      const height = Math.ceil(gallery.getBoundingClientRect().height);
      if (height > 0) frame.height = String(height);
    };
    updateFrameHeight();
    new ResizeObserver(updateFrameHeight).observe(gallery);
  }
  frame.addEventListener('load', observeGalleryHeight);
  observeGalleryHeight();
}
