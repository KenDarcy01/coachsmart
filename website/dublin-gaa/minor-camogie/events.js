// Dublin minor camogie diary: a CoachSmart event as a diary item. Shared by the
// diary (diary.js) and the coaches' dashboard (dashboard/dash.js) so both count
// the same ticks. Events come live from the camogie-diary-events edge function;
// the tick id is cs:<event id>, so it stays with the event if it moves day.
window.CS_ITEM = function (e) {
  const kind = /match/i.test(e.type || '') ? 'match'
    : /s&c/i.test(e.code || '') ? (/gym/i.test(e.title) ? 'gym' : 'run')
    : 'pitch';
  const detail = [e.opposition && 'v ' + e.opposition, e.location, e.meet && 'Meet ' + e.meet].filter(Boolean).join(' · ');
  const item = { id: 'cs:' + e.id, cs: true, kind, t: e.start || 'Any time', title: e.title,
    detail: e.cancelled ? 'Cancelled in CoachSmart' : (detail || 'Venue TBC: check CoachSmart') };
  if (e.cancelled) { item.kind = 'rest'; item.title = 'Cancelled: ' + e.title; }
  else item.s = { name: e.title, sub: item.detail, mins: 0, track: null, blocks: [] };
  return item;
};
