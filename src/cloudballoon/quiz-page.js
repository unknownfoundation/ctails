  // Retry re-enters startup with a freshly checked catalogue.
  async function startVisit({ retry = false } = {}) {
    if (retry) showLoadState('loading');
    let loaded;
    try {
      loaded = await readCatalogue(rows.map(button => button.dataset.area));
    } catch (error) {
      if (retry) {
        if (dialog === set) showLoadState('failed');
        throw error;
      }
      console.error(error);
      selectSetRow(row);
      if (dialog !== set) openDialog('d-set', row);
      showLoadState('failed');
      showQuestionLoadFailure(startVisit, () => startVisit({ retry: true }));
      for (const button of rows) button.disabled = false;
      return;
    }
    if (dialog === set) closeDialog(false);
    initializeQuizVisit(loaded, frozen === 'setup' ? Number(params.get(PARAM.length)) : undefined);
    if (RULES.time.choices.includes(requestedSeconds)) preference.selectTime(requestedSeconds);
    if (REVIEW_STATES.includes(frozen) || Object.hasOwn(catalogue.reviewCases, frozen)) {
      const example = catalogue.reviewCases[frozen];
      return openSet(example && (!params.has(PARAM.area) || !catalogue.areas[row.dataset.area]?.includes(example.id)) ? findQuizRow(example.area) : row, { onReady: openReview });
    }
    world.dataset.state = 'home';
    if (dialogAt === 'about') return openAbout();
    if (frozen === 'setup') {
      const sizeAt = Number(params.get(PARAM.steps));
      const poolSize = Number.isInteger(sizeAt) && sizeAt >= 2 && sizeAt < RULES.length[0] && row.dataset.area !== 'all' ?
        Math.min(sizeAt, poolSizeFor(row)) : null;
      return openSet(row, { poolSize, preview: ['loading', 'failed'].includes(params.get(PARAM.load)) ? params.get(PARAM.load) : null });
    }
  }
  await startVisit();
  requestAnimationFrame(() => requestAnimationFrame(() => world.classList.add('settled')));
