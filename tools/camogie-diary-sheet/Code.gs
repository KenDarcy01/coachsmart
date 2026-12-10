/**
 * Dublin minor camogie diary: the simple events sheet (Ken, 2026-12-10).
 * One tab, Events. Changes go to coachsmart.app/dublin-gaa/minor-camogie/ by themselves
 * every few minutes (Diary > Turn on automatic updates, once), or straight away with
 * Diary > Publish now. Cell A2 says when it last updated, or what needs fixing.
 *
 * Set-up, once:
 *   1. Extensions > Apps Script: replace Code.gs with this file and save.
 *   2. Project Settings (cog) > Script properties: add DIARY_SECRET with the same value
 *      as the CAMOGIE_DIARY_SECRET edge function secret in Supabase.
 *   3. Reload the sheet, then Diary > Turn on automatic updates (Google asks you to allow it).
 *
 *   Events   Date | Time | Type | Title | Where | Details | Link | CoachSmart ID | Coach notes
 *   - No CoachSmart ID: an event of its own in the diary. Training, Gym, Runs and Game get
 *     a tick box; Meeting, Social and Other are just shown.
 *   - With a CoachSmart ID: adds Where, Details and Link to that CoachSmart event. Its date,
 *     time and venue still come from CoachSmart, and it shows once.
 *   - Coach notes are never shown to players.
 * Nothing is saved if a row has a mistake; A2 names the row.
 */
var URL_ = 'https://gyfporsbdftvtakdvukt.supabase.co/functions/v1/camogie-diary-publish';
// Public anon key (the same one the diary page uses). It only gets the call past
// Supabase's gateway; the DIARY_SECRET script property is what allows a publish.
var ANON_ = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4';
var TAB_ = 'Events';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Diary')
    .addItem('Publish now', 'publishNow')
    .addSeparator()
    .addItem('Turn on automatic updates', 'turnOnAuto')
    .addItem('Turn off automatic updates', 'turnOffAuto')
    .addToUi();
}

function turnOnAuto() {
  turnOffAuto_();
  ScriptApp.newTrigger('autoPublish').timeBased().everyMinutes(5).create();
  var r = publish_(true);
  SpreadsheetApp.getUi().alert('Automatic updates are on',
    'The diary now updates by itself within about 5 minutes of a change.\n\n' + r.text, SpreadsheetApp.getUi().ButtonSet.OK);
}
function turnOffAuto() {
  turnOffAuto_();
  status_('Automatic updates are off. Use Diary > Publish now.', false);
  SpreadsheetApp.getUi().alert('Automatic updates are off. Use Diary > Publish now after changes.');
}
function turnOffAuto_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'autoPublish') ScriptApp.deleteTrigger(t); });
}

// Every 5 minutes: publish only if the Events tab changed since the last good publish.
function autoPublish() { publish_(false); }

function publishNow() {
  var r = publish_(true);
  SpreadsheetApp.getUi().alert(r.ok ? 'Published' : 'Not published', r.text, SpreadsheetApp.getUi().ButtonSet.OK);
}

function publish_(force) {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('DIARY_SECRET');
  if (!secret) { status_('Not set up: add the DIARY_SECRET script property (Extensions > Apps Script > Project Settings).', true); return { ok: false, text: 'Add the DIARY_SECRET script property first.' }; }

  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(TAB_);
  if (!sh) return { ok: false, text: 'There is no Events tab.' };
  var tz = ss.getSpreadsheetTimeZone();
  var range = sh.getDataRange(), shown = range.getDisplayValues();
  var rows = range.getValues().map(function (row, i) {
    if (i === 1) return row.map(function () { return ''; });   // A2 is the status line
    return row.map(function (v, j) {
      if (!(v instanceof Date)) return String(v);
      // A time-only cell (e.g. 19:30) comes back as a date in 1899: send it as shown.
      return v.getFullYear() < 1901 ? shown[i][j] : Utilities.formatDate(v, tz, 'yyyy-MM-dd');
    });
  });
  var hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(rows)));
  if (!force && hash === props.getProperty('LAST_HASH')) return { ok: true, text: 'No changes.' };

  var res = UrlFetchApp.fetch(URL_, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ANON_, apikey: ANON_, 'x-diary-secret': secret },
    payload: JSON.stringify({ simple: true, by: Session.getEffectiveUser().getEmail() || 'sheet', tabs: { Events: rows } })
  });
  var out;
  try { out = JSON.parse(res.getContentText()); } catch (e) { out = { error: res.getContentText() }; }
  var warn = (out.warnings || []).length ? ' Worth a look: ' + out.warnings.join('; ') : '';
  if (out.ok) {
    props.setProperty('LAST_HASH', hash);
    status_('Diary updated ' + Utilities.formatDate(new Date(), tz, 'EEE d MMM, HH:mm') + ': ' + out.summary + '.' + warn, false);
    return { ok: true, text: out.summary + warn };
  }
  var why = out.errors ? out.errors.join('; ') : (out.error || ('Error ' + res.getResponseCode()));
  status_('NOT UPDATED, players still see the last version. Fix: ' + why, true);
  return { ok: false, text: 'Nothing changed for players. Fix this and it will try again:\n\n' + why };
}

function status_(text, bad) {
  var sh = SpreadsheetApp.getActive().getSheetByName(TAB_);
  if (!sh) return;
  sh.getRange('A2').setValue(text).setFontColor(bad ? '#C6101F' : '#2F855A').setFontStyle('italic').setFontWeight(bad ? 'bold' : 'normal');
}
