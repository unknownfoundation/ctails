// The selected UTC day determines where dated records stand in the register.
const compareRegisterNames = (a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
const soonestRegisterEnd = (a, b) => a.end - b.end || compareRegisterNames(a, b);
const newestRegisterDate = (a, b) => {
  const dateOf = record => record.sortDay ?? record.end ?? -Infinity;
  return (dateOf(b) - dateOf(a)) || compareRegisterNames(a, b);
};

function addRegisterId(groups, group, id) {
  if (!groups.has(group)) groups.set(group, []);
  groups.get(group).push(id);
}

function isInRegisterPeriod(end, period, index) {
  return end <= period.last && (index === 0 || end >= period.first);
}

export function registerOnDay({ entries, versions, periods, checkedDay, day, nextLimit }) {
  const entriesByGroup = new Map(periods.map(period => [period.id, []]));
  entriesByGroup.set('gone-by', []);
  const dated = entries.filter(record => record.end !== null).sort(soonestRegisterEnd);
  const ahead = dated.filter(record => record.end > day);

  for (const record of ahead) {
    const period = periods.find((period, index) => isInRegisterPeriod(record.end, period, index));
    if (period) addRegisterId(entriesByGroup, period.id, record.id);
  }
  // A rewind uses the first quarter. Only entries already ended on the checked day have a year in Ended.
  for (const record of dated) {
    if (record.end > checkedDay && record.end <= day) addRegisterId(entriesByGroup, 'gone-by', record.id);
  }
  const historical = entries.filter(record => record.end === null || record.end <= checkedDay).sort(newestRegisterDate);
  for (const record of historical) {
    if (record.end === null) addRegisterId(entriesByGroup, `since-${record.closedYear ?? 'unknown'}`, record.id);
    else {
      const group = `gone-${record.endYear}`;
      if (!entriesByGroup.has(group)) entriesByGroup.set(group, []);
      if (record.end <= day) addRegisterId(entriesByGroup, group, record.id);
    }
  }

  const versionsByGroup = new Map([['versions-ahead', []], ['versions-undated', []]]);
  const versionDates = versions.filter(record => record.end !== null);
  for (const record of versionDates.filter(record => record.end > day).sort(soonestRegisterEnd)) {
    addRegisterId(versionsByGroup, 'versions-ahead', record.id);
  }
  for (const record of [...versions].sort(newestRegisterDate)) {
    if (record.end === null) addRegisterId(versionsByGroup, 'versions-undated', record.id);
    else {
      const group = `versions-gone-${record.endYear}`;
      if (!versionsByGroup.has(group)) versionsByGroup.set(group, []);
      if (record.end <= day) addRegisterId(versionsByGroup, group, record.id);
    }
  }

  const periodCounts = new Map(periods.map((period, index) => {
    // A passed period keeps its historical count. The first period's historical start is the checked day.
    const after = period.last <= day ? (index === 0 ? checkedDay : -1) : day;
    const count = dated.filter(record => record.end > after && isInRegisterPeriod(record.end, period, index)).length;
    return [period.id, count];
  }));
  return {
    entriesByGroup, versionsByGroup, periodCounts,
    datedIds: dated.map(record => record.id),
    nextIds: ahead.slice(0, nextLimit).map(record => record.id),
  };
}
