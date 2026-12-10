// Dublin minor camogie diary: a CoachSmart event as a diary item. Shared by the
// diary (diary.js) and the coaches' dashboard (dashboard/dash.js) so both count
// the same ticks. Events come live from the camogie-diary-events edge function;
// the tick id is cs:<event id>, so it stays with the event if it moves day.
// add = extra Where / Details / Link for this event from the coaches' simple sheet.
window.CS_ITEM = function (e, add) {
  add = add || {};
  const kind = /match/i.test(e.type || '') ? 'match'
    : /s&c/i.test(e.code || '') ? (/gym/i.test(e.title) ? 'gym' : 'run')
    : 'pitch';
  const detail = [e.opposition && 'v ' + e.opposition, e.location || add.where, e.meet && 'Meet ' + e.meet, add.detail].filter(Boolean).join(' · ');
  const item = { id: 'cs:' + e.id, cs: true, kind, t: e.start || 'Any time', title: e.title,
    detail: e.cancelled ? 'Cancelled in CoachSmart' : (detail || 'Venue TBC: check CoachSmart') };
  if (add.link) item.link = add.link;
  if (e.cancelled) { item.kind = 'rest'; item.title = 'Cancelled: ' + e.title; }
  else item.s = { name: e.title, sub: item.detail, mins: 0, track: null, blocks: [] };
  return item;
};

// The two sources joined (Ken, 2026-12-09: the sheet also lists the CoachSmart events).
// A sheet Schedule row with a CoachSmart ID is that event: the diary shows it once, live
// from CoachSmart (date, time, venue, cancelled), with the row's session from the sheet
// as its "what to do". So the sheet's date or time for that row is ignored; change those
// in CoachSmart. Rows without an ID are extra sessions and show as they are.
// Returns { cs: date -> items, keep: slot -> false for rows that are a known event }.
// With no events loaded (offline, first visit) every sheet row shows as written.
window.CS_BUILD = function (events, pub) {
  const byId = {}, cs = {}, extra = {};
  (events || []).forEach(e => { byId[e.id] = e; });
  const sessions = (pub && pub.sessions) || {};
  Object.values((pub && pub.days) || {}).forEach(list => (list || []).forEach(x => {
    if (x.cs && byId[x.cs] && x.code && sessions[x.code]) extra[x.cs] = sessions[x.code];
  }));
  (events || []).forEach(e => {
    const it = window.CS_ITEM(e, ((pub && pub.cslinks) || {})[e.id]), s = extra[e.id];
    if (s && it.s) it.s = { ...it.s, blocks: s.blocks || [], mins: s.mins || 0, track: s.track || null };
    (cs[e.date] = cs[e.date] || []).push(it);
  });
  return { cs, keep: x => !(x && x.cs && byId[x.cs]) };
};
