  // Measure only the following rows, then replay their displacement after the disclosure changes the layout.
  const FLIP_ROW_LIMIT = 16;

  function measureFollowingRows(row, isAnimated) {
    const item = row.parentElement;
    const siblings = isAnimated ? [...item.parentElement.children] : [];
    const firstFollowing = siblings.indexOf(item) + 1;
    const followingRows = siblings.slice(firstFollowing, firstFollowing + FLIP_ROW_LIMIT);
    return { followingRows, before: followingRows.map(item => item.getBoundingClientRect().top) };
  }

  function animateFollowingRows({ followingRows, before }) {
    if (!followingRows.length) return;
    followingRows.forEach((item, index) => {
      item.style.setProperty("--flip", `${before[index] - item.getBoundingClientRect().top}px`);
      item.classList.add("is-flip");
    });
    void document.body.offsetWidth;
    requestAnimationFrame(() => { for (const item of followingRows) item.classList.remove("is-flip"); });
  }
