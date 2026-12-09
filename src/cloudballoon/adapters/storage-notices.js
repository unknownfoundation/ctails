  // Saving problems leave the quiz and its timer live.
  function showNotice() {
    familyNotices.show({ owner: showNotice, words: say('notice.lost'), label: 'notice.lost' });
  }
  function showStorageUnavailable() {
    familyNotices.show({ owner: showStorageUnavailable, words: say('notice.unavailable'), label: 'notice.unavailable' });
  }
  if (params.get(PARAM.notice) === '1') showNotice();
  if (params.get(PARAM.notice) === 'unavailable') showStorageUnavailable();
