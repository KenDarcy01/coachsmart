/**
 * Club training diary: import this sheet into the diary admin webpage
 * (coachsmart.app/clontarf-gaa/diary/admin/).
 *
 * Since 15 Dec 2026 the admin webpage is the one place to edit and publish the plan.
 * This sheet is import only: Import puts each Live team's block on the webpage as a
 * draft. Players see nothing new until it is previewed and published there.
 *
 * Paste into the club sheet: Extensions > Apps Script, replace Code.gs with this
 * file, save. Then Project Settings (cog) > Script properties > add DIARY_SECRET
 * (the same value as the DIARY_SHEET_SECRET secret in Supabase). Reload the sheet:
 * a "Diary" menu appears.
 *
 * Anyone who can edit the sheet can import. Nothing is imported if the sheet has a
 * mistake: problems are listed by tab and row.
 *
 * Tabs: Read me, Teams, Exercises, Sessions, then one tab per team named as in the
 * Teams tab's Team column. Only teams with Status Live on the Teams tab publish,
 * and the team (by its unique CoachSmart team code) must have the diary switched on (Ken does that).
 *
 * Fitness testing (only for teams whose Testing column is Live): tests are rows on
 * the Exercises tab with Type "Test"; a test session is a Sessions row with Kind
 * "Test" listing its tests; each team tab's "4 · Test days" gives the dates. The
 * same Publish sends it. Diary > Set up testing adds these columns and sections to
 * an existing sheet (it changes nothing that is already there).
 */
var URL_ = 'https://gyfporsbdftvtakdvukt.supabase.co/functions/v1/diary-sheet-publish';
// Public anon key (the same one the diary page uses). It only gets the call past
// Supabase's gateway; the DIARY_SECRET script property is what allows a publish.
var ANON_ = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4';
var SHARED_ = ['Teams', 'Exercises', 'Sessions'];
var NAVY_ = '#1B3A6B', PAPER_ = '#F5F6FB', GREY_ = '#6B7280';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Diary')
    .addItem('Team setup wizard', 'openWizard')
    .addItem('Library wizard (exercises, tests, sessions)', 'openLibrary')
    .addSeparator()
    .addItem('Import this team into the admin webpage', 'publishThisTeam')
    .addItem('Import all Live teams into the admin webpage', 'publishAll')
    .addItem('Check for problems (imports nothing)', 'checkAll')
    .addSeparator()
    .addItem('Add a team', 'addTeam')
    .addItem('Repair dropdowns', 'repairDropdowns')
    .addItem('Set up testing', 'setUpTesting')
    .addToUi();
}

function publishThisTeam() {
  var name = SpreadsheetApp.getActiveSheet().getName();
  if (SHARED_.indexOf(name) >= 0 || name === 'Read me') {
    SpreadsheetApp.getUi().alert('Open a team tab first', 'Go to the team’s own tab (e.g. Senior Football), then choose Diary > Import this team.', SpreadsheetApp.getUi().ButtonSet.OK);
    return;
  }
  send_({ team: name }, 'Imported ' + name);
}
function publishAll() { send_({}, 'Imported'); }
function checkAll() { send_({ dryRun: true }, 'No problems found'); }

// Every tab's cells, dates as yyyy-mm-dd and times as shown (19:30).
function tabs_() {
  var ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone(), out = {};
  ss.getSheets().forEach(function (sh) {
    if (sh.getName() === 'Read me') return;
    var range = sh.getDataRange(), shown = range.getDisplayValues();
    out[sh.getName()] = range.getValues().map(function (row, i) {
      return row.map(function (v, j) {
        if (!(v instanceof Date)) return String(v);
        return v.getFullYear() < 1901 ? shown[i][j] : Utilities.formatDate(v, tz, 'yyyy-MM-dd');
      });
    });
  });
  return out;
}

// Sends the sheet to the diary. Returns the server's answer ({ ok, summary, warnings } or { errors }).
function post_(extra) {
  var secret = PropertiesService.getScriptProperties().getProperty('DIARY_SECRET');
  if (!secret) return { ok: false, errors: ['Not set up yet: add the DIARY_SECRET script property first (Extensions > Apps Script > Project Settings).'] };
  var body = { by: Session.getActiveUser().getEmail(), tabs: tabs_() };
  Object.keys(extra).forEach(function (k) { body[k] = extra[k]; });
  var res = UrlFetchApp.fetch(URL_, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ANON_, apikey: ANON_, 'x-diary-secret': secret },
    payload: JSON.stringify(body)
  });
  var out;
  try { out = JSON.parse(res.getContentText()); } catch (e) { out = { error: res.getContentText() }; }
  if (!out.ok && !out.errors) out.errors = [out.error || ('Error ' + res.getResponseCode())];
  return out;
}

function send_(extra, okTitle) {
  var ui = SpreadsheetApp.getUi();
  var out = post_(extra);
  var warn = (out.warnings || []).length ? '\n\nWorth a look:\n• ' + out.warnings.join('\n• ') : '';
  if (out.ok) {
    ui.alert(okTitle, (out.imported ? '' : 'Nothing was imported. ') + out.summary + warn, ui.ButtonSet.OK);
  } else {
    var why = '• ' + out.errors.join('\n• ');
    ui.alert(extra.dryRun ? 'Problems found' : 'Not imported', 'Nothing was imported. Fix these and try again:\n\n' + why + warn, ui.ButtonSet.OK);
  }
}

/* ---------------------------------------------------------------- Add a team */
function addTeam() {
  var ui = SpreadsheetApp.getUi(), ss = SpreadsheetApp.getActive();
  var r = ui.prompt('Add a team', 'Name for the team’s tab (e.g. U16 Football):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var name = r.getResponseText().trim();
  if (!name) return;
  if (ss.getSheetByName(name)) { ui.alert('There is already a tab called ' + name); return; }
  var c = ui.prompt('Add a team', 'The team’s unique code in CoachSmart (e.g. TMAAN74):', ui.ButtonSet.OK_CANCEL);
  if (c.getSelectedButton() !== ui.Button.OK) return;

  teamTab_(ss, name);
  var teams = ss.getSheetByName('Teams');
  var row = Math.max(teams.getLastRow() + 1, 6);
  teams.getRange(row, 1, 1, 8).setValues([[name, c.getResponseText().trim().toUpperCase(), '', '', '', '', 'Draft', '']]);
  if (headCol_(teams, 'Testing') > 0) teams.getRange(row, headCol_(teams, 'Testing')).setValue('Off');
  teams.getRange(row, 6).setFormula('=IF(D' + row + '="","",TEXT(D' + row + '+E' + row + '*7-1,"yyyy-mm-dd"))');
  ss.setActiveSheet(teams);
  teams.setActiveRange(teams.getRange(row, 3));
  ui.alert('Team added', 'Fill in Programme, Start (a Monday) and Weeks on the Teams tab, then the weekly pattern on the ' + name + ' tab. It stays Draft until you set Status to Live.\n\nPlayers only see it once Ken has switched the diary on for that CoachSmart team.', ui.ButtonSet.OK);
}

function teamTab_(ss, name) {
  var sh = ss.insertSheet(name);
  sh.setTabColor('#ED1B2E');
  sh.setHiddenGridlines(true);
  [14, 12, 24, 44, 12, 18, 10].forEach(function (w, i) { sh.setColumnWidth(i + 1, Math.round(w * 7.5)); });
  sh.getRange(1, 1).setValue(name).setFontSize(16).setFontWeight('bold').setFontColor(NAVY_);
  sh.getRange(2, 1).setValue('Programme, start date and weeks come from the Teams tab.').setFontSize(10).setFontColor(GREY_);
  section_(sh, 4, '1 · Weekly pattern', 'Repeats every week of the programme. Session is a dropdown from the Sessions tab; leave blank for a day off.',
    ['Day', 'Time', 'Session', 'Note'], ['', 'Optional', 'Pick, or blank = Off', 'Shown with the session']);
  sh.getRange(8, 1, 7, 1).setValues([['Monday'], ['Tuesday'], ['Wednesday'], ['Thursday'], ['Friday'], ['Saturday'], ['Sunday']]).setFontWeight('bold');
  section_(sh, 17, '2 · Changes to the pattern', 'One-off swaps for a single date. Session "Off" cancels the day. These replace the weekly pattern on that date only.',
    ['Date', 'Time', 'Session', 'Note'], ['yyyy-mm-dd', 'Optional', 'Pick, or Off', 'Shown with it']);
  section_(sh, 43, '3 · Notes and events', 'Note = a message in the "From your coach" box on those days. Event = something to know about on a date (no tick box). Only Live rows are published.',
    ['Type', 'From', 'To', 'Message or event', 'Time', 'Where', 'Status'], ['Note or Event', 'yyyy-mm-dd', 'Blank = one day', '', 'Events only', 'Events only', 'Draft or Live']);
  if (headCol_(ss.getSheetByName('Exercises'), 'Unit') > 0) testDays_(sh);
  sessionLists_(sh);
  return sh;
}

function section_(sh, row, title, note, heads, hints) {
  sh.getRange(row, 1).setValue(title).setFontSize(12).setFontWeight('bold').setFontColor(NAVY_);
  sh.getRange(row + 1, 1).setValue(note).setFontSize(10).setFontColor(GREY_);
  sh.getRange(row + 2, 1, 1, heads.length).setValues([heads]).setFontWeight('bold').setFontColor('#FFFFFF').setBackground(NAVY_);
  sh.getRange(row + 3, 1, 1, hints.length).setValues([hints]).setFontSize(9).setFontStyle('italic').setFontColor(GREY_).setBackground(PAPER_);
}

// Dropdowns refuse anything not on the list (Ken: no room for typing mistakes).
// suggest = true only where other values are fine too (Exercises Type).
function list_(range, values, suggest) {
  range.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(values, true)
    .setAllowInvalid(!!suggest).setHelpText(suggest ? '' : 'Pick from the list').build());
}
function dateOnly_(range) {
  range.setNumberFormat('yyyy-mm-dd');
  range.setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).setHelpText('A date, e.g. 2027-01-09').build());
}
function numberOnly_(range, min, max, help) {
  range.setDataValidation(SpreadsheetApp.newDataValidation().requireNumberBetween(min, max).setAllowInvalid(false).setHelpText(help).build());
}
function timeOnly_(range) {
  var x = range.getCell(1, 1).getA1Notation();
  range.setNumberFormat('HH:mm');
  range.setDataValidation(SpreadsheetApp.newDataValidation()
    .requireFormulaSatisfied('=OR(' + x + '="",AND(ISNUMBER(' + x + '),' + x + '>=0,' + x + '<1),REGEXMATCH(TO_TEXT(' + x + '),"^([01]?[0-9]|2[0-3]):[0-5][0-9]$"))')
    .setAllowInvalid(false).setHelpText('A time like 19:30, or blank').build());
}
// Column number of a heading in the top 10 rows (0 if none).
function headCol_(sh, name) {
  if (!sh) return 0;
  var vals = sh.getRange(1, 1, Math.min(10, sh.getMaxRows()), sh.getMaxColumns()).getDisplayValues();
  for (var i = 0; i < vals.length; i++) {
    var j = vals[i].map(function (v) { return String(v).trim().toLowerCase(); }).indexOf(name.toLowerCase());
    if (j >= 0) return j + 1;
  }
  return 0;
}
function headRow_(sh, name) {
  var vals = sh.getRange(1, 1, Math.min(10, sh.getMaxRows()), sh.getMaxColumns()).getDisplayValues();
  for (var i = 0; i < vals.length; i++) if (vals[i].some(function (v) { return String(v).trim().toLowerCase() === name.toLowerCase(); })) return i + 1;
  return 0;
}
function fromRange_(range, source) {
  range.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(source, true).setAllowInvalid(false).setHelpText('Pick from the list').build());
}

// Session names from the Sessions tab: training sessions and test sessions.
function sessionNames_() {
  var se = SpreadsheetApp.getActive().getSheetByName('Sessions'), out = { training: [], test: [] };
  if (!se) return out;
  var h = headRow_(se, 'Session') || 4, cS = headCol_(se, 'Session') || 1, cK = headCol_(se, 'Kind') || 2;
  var n = Math.max(se.getLastRow() - h - 1, 0);
  if (!n) return out;
  var names = se.getRange(h + 2, cS, n, 1).getDisplayValues(), kinds = se.getRange(h + 2, cK, n, 1).getDisplayValues();
  names.forEach(function (r, i) {
    var name = String(r[0]).trim();
    if (!name) return;
    (String(kinds[i][0]).trim().toLowerCase() === 'test' ? out.test : out.training).push(name);
  });
  return out;
}
var NONE_ = '(none yet)';

// Dropdowns and checks on a team tab: every section.
function sessionLists_(sh, names) {
  names = names || sessionNames_();
  var training = names.training.length ? names.training : [NONE_];
  list_(sh.getRange(8, 1, 7, 1), ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
  timeOnly_(sh.getRange(8, 2, 7, 1));
  list_(sh.getRange(8, 3, 7, 1), training);
  dateOnly_(sh.getRange(21, 1, 20, 1));
  timeOnly_(sh.getRange(21, 2, 20, 1));
  list_(sh.getRange(21, 3, 20, 1), ['Off'].concat(names.training));
  list_(sh.getRange(47, 1, 44, 1), ['Note', 'Event']);
  dateOnly_(sh.getRange(47, 2, 44, 2));
  timeOnly_(sh.getRange(47, 5, 44, 1));
  list_(sh.getRange(47, 7, 44, 1), ['Draft', 'Live']);
  var td = testDaysRow_(sh);
  if (td) {
    dateOnly_(sh.getRange(td + 4, 1, 20, 1));
    list_(sh.getRange(td + 4, 2, 20, 1), names.test.length ? names.test : [NONE_]);
  }
}

// Every dropdown and check in the sheet. Lists that come from the Sessions tab
// are refreshed whenever the Sessions tab is edited (onEdit below).
function checks_() {
  var ss = SpreadsheetApp.getActive();
  var ex = ss.getSheetByName('Exercises'), se = ss.getSheetByName('Sessions'), teams = ss.getSheetByName('Teams');
  if (ex) {
    var eh = headRow_(ex, 'Exercise') || 4, rows = 300 - eh - 1, col;
    var types = ex.getRange(eh + 2, headCol_(ex, 'Type') || 2, rows, 1).getDisplayValues()
      .map(function (r) { return String(r[0]).trim(); }).filter(function (v, i, a) { return v && v.toLowerCase() !== 'test' && a.indexOf(v) === i; });
    list_(ex.getRange(eh + 2, headCol_(ex, 'Type') || 2, rows, 1), types.concat(['Test']), true);
    if ((col = headCol_(ex, 'Unit'))) list_(ex.getRange(eh + 2, col, rows, 1), ['kg', 'cm', 's', 'reps', 'points', 'm:ss']);
    if ((col = headCol_(ex, 'Better is'))) list_(ex.getRange(eh + 2, col, rows, 1), ['Higher', 'Lower', 'Not scored']);
    if ((col = headCol_(ex, 'Decimals'))) numberOnly_(ex.getRange(eh + 2, col, rows, 1), 0, 3, 'A whole number from 0 to 3');
    ['IC men avg', 'IC men SD', 'IC women avg', 'IC women SD'].forEach(function (h) {
      if ((col = headCol_(ex, h))) numberOnly_(ex.getRange(eh + 2, col, rows, 1), 0, 100000, 'A number (seconds for m:ss tests), or blank');
    });
  }
  if (se) {
    var sh = headRow_(se, 'Session') || 4, srows = 300 - sh - 1, c;
    if ((c = headCol_(se, 'Kind'))) list_(se.getRange(sh + 2, c, srows, 1), ['Gym', 'Speed', 'Run', 'Test']);
    if ((c = headCol_(se, 'Minutes'))) numberOnly_(se.getRange(sh + 2, c, srows, 1), 0, 600, 'Minutes, as a number');
    if ((c = headCol_(se, 'Exercise')) && ex) {
      var eh2 = headRow_(ex, 'Exercise') || 4;
      fromRange_(se.getRange(sh + 2, c, srows, 1), ex.getRange(eh2 + 2, headCol_(ex, 'Exercise') || 1, 300 - eh2 - 1, 1));
    }
  }
  if (teams) {
    var th = headRow_(teams, 'Team') || 4, trows = 100 - th - 1, t;
    if ((t = headCol_(teams, 'Start (Monday)') || headCol_(teams, 'Start'))) dateOnly_(teams.getRange(th + 2, t, trows, 1));
    if ((t = headCol_(teams, 'Weeks'))) numberOnly_(teams.getRange(th + 2, t, trows, 1), 1, 52, 'Weeks, 1 to 52');
    if ((t = headCol_(teams, 'Status'))) list_(teams.getRange(th + 2, t, trows, 1), ['Draft', 'Live']);
    if ((t = headCol_(teams, 'Testing'))) list_(teams.getRange(th + 2, t, trows, 1), ['Live', 'Off']);
    if ((t = headCol_(teams, 'Players see'))) list_(teams.getRange(th + 2, t, trows, 1), ['Own results', 'Rank', 'Leaderboard']);
    var names = sessionNames_();
    teams.getRange(th + 2, 1, trows, 1).getValues().forEach(function (r) {
      var tab = r[0] && ss.getSheetByName(String(r[0]));
      if (tab) sessionLists_(tab, names);
    });
  }
}

// Keep the session dropdowns on the team tabs in step with the Sessions tab.
function onEdit(e) {
  if (!e || !e.range || e.range.getSheet().getName() !== 'Sessions') return;
  var se = e.range.getSheet(), cS = headCol_(se, 'Session') || 1, cK = headCol_(se, 'Kind') || 2;
  var c1 = e.range.getColumn(), c2 = c1 + e.range.getNumColumns() - 1;
  if ((cS < c1 || cS > c2) && (cK < c1 || cK > c2)) return;
  var ss = SpreadsheetApp.getActive(), teams = ss.getSheetByName('Teams'), names = sessionNames_();
  if (!teams) return;
  var th = headRow_(teams, 'Team') || 4;
  teams.getRange(th + 2, 1, 100 - th - 1, 1).getValues().forEach(function (r) {
    var tab = r[0] && ss.getSheetByName(String(r[0]));
    if (tab) sessionLists_(tab, names);
  });
}

/* ---------------------------------------------------------------- Fitness testing */
// Starter tests with published inter-county figures where they exist (see the source column).
// Columns: name, unit, better is, decimals, how to test, target, IC men avg, SD, IC women avg, SD, source
var TESTS_ = [
  ['Bodyweight', 'kg', 'Not scored', 1, 'Before the warm-up, same scales', '', 84.7, 7.9, 69.5, 5.9, 'Men: Boyle et al. 2021, 162 inter-county players. Women: Hughes et al. 2024, 30 inter-county players'],
  ['CMJ', 'cm', 'Higher', 1, 'Hands on hips, best of 3', 'High 30s to 40s', 41.1, '', 27.3, 5.0, 'Men: Boyle et al. 2021 (no SD published). Women: U18 inter-county LGFA, Adolescents 2023 (no adult figures found)'],
  ['20 m sprint', 's', 'Lower', 2, 'Standing start, best of 2', 'Sub 3.0', 3.09, '', 3.58, 0.25, 'Men: Boyle et al. 2021 (no SD published). Women: U18 inter-county LGFA, Adolescents 2023'],
  ['Hex bar 1RM', 'kg', 'Higher', 1, 'Build up in 3s, then heavy singles', 'At least bodyweight', '', '', '', '', 'David to set'],
  ['Bench press 1RM', 'kg', 'Higher', 1, 'Heaviest single, always spotted', 'High 40s (women)', '', '', '', '', 'David to set'],
  ['Chin-ups', 'points', 'Higher', 1, 'Points per rep: bodyweight 4, red band 3, black 1, green 0.5', 'Reps at bodyweight', '', '', '', '', 'David to set'],
  ['1 km time trial', 'm:ss', 'Lower', 0, 'Pitch loop, one all-out effort', '3:50 (women)', '', '', '', '', 'David to set']
];
var TEST_COLS_ = ['Unit', 'Better is', 'Decimals', 'Target', 'IC men avg', 'IC men SD', 'IC women avg', 'IC women SD', 'IC source'];

function setUpTesting() {
  var ui = SpreadsheetApp.getUi(), done = setUpTesting_();
  if (!done) { ui.alert('This needs the Teams, Exercises and Sessions tabs'); return; }
  ui.alert('Testing set up', (done.length ? '• ' + done.join('\n• ') : 'Everything was already there.') +
    '\n\nTo start testing a team: set Testing to Live on the Teams tab, add dates under 4 · Test days on its tab, then Publish. Teams with Testing blank or Off see nothing about testing.', ui.ButtonSet.OK);
}
// Adds what testing needs (columns, starter tests, a test session, section 4). Returns what it did, or null.
function setUpTesting_() {
  var ss = SpreadsheetApp.getActive(), done = [];
  var ex = ss.getSheetByName('Exercises'), se = ss.getSheetByName('Sessions'), teams = ss.getSheetByName('Teams');
  if (!ex || !se || !teams) return null;

  // Exercises: the test columns, after the existing ones.
  var eh = headRow_(ex, 'Exercise');
  if (!headCol_(ex, 'Unit')) {
    var c0 = ex.getLastColumn() + 1;
    ex.getRange(eh, c0, 1, TEST_COLS_.length).setValues([TEST_COLS_]).setFontWeight('bold').setFontColor('#FFFFFF').setBackground(NAVY_);
    ex.getRange(eh + 1, c0, 1, TEST_COLS_.length).setValues([['Tests only: kg, cm, s, reps, points, m:ss', 'Higher, Lower or Not scored', '0 to 3', 'Shown to players', 'Inter-county average', 'Spread', '', '', 'Where the figures come from']])
      .setFontSize(9).setFontStyle('italic').setFontColor(GREY_).setBackground(PAPER_);
    done.push('Exercises: test columns added on the right');
  }
  // Starter tests, if there are none yet.
  var cType = headCol_(ex, 'Type'), last = ex.getLastRow();
  var types = last > eh + 1 ? ex.getRange(eh + 2, cType, last - eh - 1, 1).getDisplayValues() : [];
  if (!types.some(function (r) { return String(r[0]).trim().toLowerCase() === 'test'; })) {
    var cols = { Exercise: headCol_(ex, 'Exercise'), Type: cType, 'Coaching cue': headCol_(ex, 'Coaching cue') };
    TEST_COLS_.forEach(function (h) { cols[h] = headCol_(ex, h); });
    var start = Math.max(last + 2, eh + 2);
    TESTS_.forEach(function (t, i) {
      var r = start + i, set = function (h, v) { if (cols[h]) ex.getRange(r, cols[h]).setValue(v); };
      set('Exercise', t[0]); set('Type', 'Test'); set('Unit', t[1]); set('Better is', t[2]); set('Decimals', t[3]);
      set('Coaching cue', t[4]); set('Target', t[5]); set('IC men avg', t[6]); set('IC men SD', t[7]);
      set('IC women avg', t[8]); set('IC women SD', t[9]); set('IC source', t[10]);
    });
    done.push('Exercises: ' + TESTS_.length + ' starter tests added (Type Test). David can change or add to them');
  }

  // Sessions: a starter test session.
  var kinds = se.getRange('B6:B300').getDisplayValues();
  if (!kinds.some(function (r) { return String(r[0]).trim().toLowerCase() === 'test'; })) {
    var sr = Math.max(se.getLastRow() + 2, 6);
    var cSes = headCol_(se, 'Session'), cKind = headCol_(se, 'Kind'), cMin = headCol_(se, 'Minutes'), cNote = headCol_(se, 'Session note'), cEx = headCol_(se, 'Exercise');
    se.getRange(sr, cSes).setValue('Full test battery');
    se.getRange(sr, cKind).setValue('Test');
    if (cMin) se.getRange(sr, cMin).setValue(75);
    if (cNote) se.getRange(sr, cNote).setValue('Full warm-up first. Best attempt counts.');
    TESTS_.forEach(function (t, i) { se.getRange(sr + i, cEx).setValue(t[0]); });
    done.push('Sessions: a "Full test battery" session (Kind Test). Copy it to make shorter ones');
  }

  // Teams: Testing and Players see.
  var th = headRow_(teams, 'Team');
  if (!headCol_(teams, 'Testing')) {
    var tc = teams.getLastColumn() + 1;
    teams.getRange(th, tc, 1, 2).setValues([['Testing', 'Players see']]).setFontWeight('bold').setFontColor('#FFFFFF').setBackground(NAVY_);
    teams.getRange(th + 1, tc, 1, 2).setValues([['Live, Off or blank', 'Own results, Rank or Leaderboard']]).setFontSize(9).setFontStyle('italic').setFontColor(GREY_).setBackground(PAPER_);
    done.push('Teams: Testing and Players see columns');
  }

  // Team tabs: 4 · Test days.
  var added = [];
  teams.getRange(th + 2, 1, 95, 1).getValues().forEach(function (r) {
    var sh = r[0] && ss.getSheetByName(String(r[0]));
    if (sh && !testDaysRow_(sh)) { testDays_(sh); added.push(sh.getName()); }
  });
  if (added.length) done.push('4 · Test days added to: ' + added.join(', '));
  checks_();
  done.push('Dropdowns and checks refreshed everywhere');
  return done;
}

// Row of the "4 · Test days" title on a team tab, or 0.
function testDaysRow_(sh) {
  var col = sh.getRange(1, 1, sh.getMaxRows(), 1).getDisplayValues();
  for (var i = 0; i < col.length; i++) if (/^4\s*·/.test(String(col[i][0]))) return i + 1;
  return 0;
}
function testDays_(sh) {
  var row = Math.max(sh.getLastRow() + 3, 93);
  section_(sh, row, '4 · Test days', 'Fitness test dates. Only used when the team’s Testing column on the Teams tab is Live. Coaches enter results on the day; players see them once a coach approves.',
    ['Date', 'Test session', 'Name'], ['yyyy-mm-dd', 'A session with Kind Test', 'Optional, e.g. Pre-season testing']);
  return row;
}

/* ---------------------------------------------------------------- Repair dropdowns */
function repairDropdowns() {
  checks_();
  SpreadsheetApp.getUi().alert('Dropdowns repaired', 'Every dropdown and check is back in place. Cells that already hold a value the list doesn’t allow are marked with a red corner: fix those before publishing.', SpreadsheetApp.getUi().ButtonSet.OK);
}

/* ---------------------------------------------------------------- Team setup wizard */
// The wizard's screens live on coachsmart.app (the same wizard as the diary
// dashboard's Set up tab), so they update without pasting this script again.
// It reads and writes this sheet only; "Save and publish" then publishes the team.
var WIZARD_ = 'https://coachsmart.app/clontarf-gaa/diary/wizard/';
function openWizard() { dialog_('wizard', 'Team setup'); }
function openLibrary() { dialog_('library', 'Library: exercises, tests and sessions'); }
function dialog_(which, title) {
  var v = Utilities.formatDate(new Date(), 'UTC', 'yyyyMMddHH');
  var go = which === 'library'
    ? 'DiaryLibrary.mount(document.getElementById("wz"),{load:function(){return run("libraryData")},save:function(l,p){return run("librarySave",l,p)}})'
    : 'DiaryWizard.mount(document.getElementById("wz"),{load:function(){return run("wizardData")},loadTeam:function(t){return run("wizardTeam",t.name)},save:function(s,p){return run("wizardSave",s,p)}})';
  var html = '<!doctype html><html><head><base target="_top"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<link rel="stylesheet" href="' + WIZARD_ + 'wizard.css?v=' + v + '"><style>body{margin:0;padding:16px 18px;background:#fff}</style></head><body>' +
    '<div id="wz"><p style="font:14px system-ui;color:#6B7280">Loading…</p></div>' +
    '<script>function run(fn){var args=[].slice.call(arguments,1);return new Promise(function(ok,no){google.script.run.withSuccessHandler(ok).withFailureHandler(function(e){no(new Error(e&&e.message||e))})[fn].apply(null,args)})}' +
 'function go(){' + go + '}</script>' +
    '<script src="' + WIZARD_ + 'steps.js?v=' + v + '"></script>' +
    '<script src="' + WIZARD_ + which + '.js?v=' + v + '" onload="go()" onerror="document.getElementById(\'wz\').textContent=\'The wizard could not load. Check your internet connection and try again.\'"></script>' +
    '</body></html>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(960).setHeight(680), title);
}

function teamsRows_() {
  var teams = SpreadsheetApp.getActive().getSheetByName('Teams');
  if (!teams) return { sheet: null, rows: [] };
  var th = headRow_(teams, 'Team') || 4, n = Math.max(teams.getLastRow() - th - 1, 0), out = [];
  var col = {};
  ['Team', 'Team code', 'Programme', 'Start (Monday)', 'Start', 'Weeks', 'Status', 'Plan by', 'Testing', 'Players see'].forEach(function (h) { col[h] = headCol_(teams, h); });
  var vals = n ? teams.getRange(th + 2, 1, n, teams.getLastColumn()).getDisplayValues() : [];
  vals.forEach(function (r, i) {
    var get = function (h) { return col[h] ? String(r[col[h] - 1]).trim() : ''; };
    if (!get('Team')) return;
    out.push({ row: th + 2 + i, name: get('Team'), code: get('Team code'), programme: get('Programme'), start: get('Start (Monday)') || get('Start'),
      weeks: +get('Weeks') || 0, status: get('Status').toLowerCase() === 'live' ? 'live' : 'draft', plan_by: get('Plan by'),
      testing: get('Testing').toLowerCase(), players_see: { 'own results': 'own', rank: 'rank', leaderboard: 'leaderboard' }[get('Players see').toLowerCase()] || 'own' });
  });
  return { sheet: teams, rows: out, col: col, th: th };
}

function testSessions_() {
  var se = SpreadsheetApp.getActive().getSheetByName('Sessions'), out = [];
  if (!se) return out;
  var h = headRow_(se, 'Session') || 4, n = Math.max(se.getLastRow() - h - 1, 0);
  if (!n) return out;
  var cS = headCol_(se, 'Session'), cK = headCol_(se, 'Kind'), cE = headCol_(se, 'Exercise');
  var vals = se.getRange(h + 2, 1, n, se.getLastColumn()).getDisplayValues(), cur = null;
  vals.forEach(function (r) {
    var name = String(r[cS - 1]).trim();
    if (name) cur = String(r[cK - 1]).trim().toLowerCase() === 'test' ? { name: name, tests: [] } : null;
    if (name && cur) out.push(cur);
    var e = String(r[cE - 1]).trim();
    if (cur && e) cur.tests.push(e);
  });
  return out;
}

function wizardData() {
  var t = teamsRows_();
  return {
    host: 'sheet',
    teams: t.rows.map(function (r) { var o = {}; for (var k in r) if (k !== 'row') o[k] = r[k]; return o; }),
    sessions: { training: sessionNames_().training, test: testSessions_() }
  };
}

function wizardTeam(name) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) return { pattern: [], changes: [], notes: [], test_days: [] };
  var dv = function (r, c, n, m) { return sh.getRange(r, c, n, m).getDisplayValues(); };
  var pattern = dv(8, 1, 7, 4).map(function (r, i) {
    var s = String(r[2]).trim();
    return { day: i + 1, time: String(r[1]).trim(), session: /^(off|rest)$/i.test(s) ? '' : s, note: String(r[3]).trim() };
  });
  var changes = dv(21, 1, 20, 4).filter(function (r) { return String(r[0]).trim() && !/^example:/i.test(r.join(' ')); })
    .map(function (r) { return { date: String(r[0]).trim(), time: String(r[1]).trim(), session: String(r[2]).trim(), note: String(r[3]).trim() }; });
  var notes = dv(47, 1, 44, 7).filter(function (r) { return String(r[0]).trim() && !/^example:/i.test(r.join(' ')); })
    .map(function (r) { return { type: String(r[0]).trim().toLowerCase() === 'event' ? 'event' : 'note', from: String(r[1]).trim(), to: String(r[2]).trim(),
      message: String(r[3]).trim(), time: String(r[4]).trim(), where: String(r[5]).trim(), status: String(r[6]).trim().toLowerCase() === 'live' ? 'live' : 'draft' }; });
  var td = testDaysRow_(sh), test_days = [];
  if (td) test_days = dv(td + 4, 1, 20, 3).filter(function (r) { return String(r[0]).trim() && !/^example:/i.test(r.join(' ')); })
    .map(function (r) { return { date: String(r[0]).trim(), session: String(r[1]).trim(), name: String(r[2]).trim() }; });
  return { pattern: pattern, changes: changes, notes: notes, test_days: test_days };
}

// Writes the wizard's answers into the Teams row and the team's tab, then (publish) publishes the team.
function wizardSave(s, publish) {
  var ss = SpreadsheetApp.getActive(), lock = LockService.getDocumentLock();
  lock.waitLock(20000);
  try {
    var name = String(s.name || '').trim();
    var t = teamsRows_();
    if (!t.sheet) return { ok: false, errors: ['The Teams tab is missing'] };
    if (s.isNew) {
      if (!name) return { ok: false, errors: ['The team needs a name'] };
      if (t.rows.some(function (r) { return r.name.toLowerCase() === name.toLowerCase(); }) || ss.getSheetByName(name)) return { ok: false, errors: ['There is already a team or tab called ' + name] };
      if (t.rows.some(function (r) { return r.code.toUpperCase() === String(s.code).toUpperCase(); })) return { ok: false, errors: ['Team code ' + s.code + ' is already on the Teams tab'] };
    }
    if (s.testing === 'live' && !headCol_(t.sheet, 'Testing')) setUpTesting_();
    if (s.isNew) {
      teamTab_(ss, name);
      var nr = Math.max(t.sheet.getLastRow() + 1, t.th + 2);
      t.sheet.getRange(nr, 1).setValue(name);
      t.sheet.getRange(nr, 6).setFormula('=IF(D' + nr + '="","",TEXT(D' + nr + '+E' + nr + '*7-1,"yyyy-mm-dd"))');
      t = teamsRows_();
    }
    var row = t.rows.filter(function (r) { return r.name.toLowerCase() === name.toLowerCase(); })[0];
    if (!row) return { ok: false, errors: [name + ' isn’t on the Teams tab'] };
    var put = function (h, v) { var c = headCol_(t.sheet, h); if (c) t.sheet.getRange(row.row, c).setValue(v); };
    if (s.isNew) put('Team code', String(s.code).toUpperCase());
    put('Programme', s.programme); put(headCol_(t.sheet, 'Start (Monday)') ? 'Start (Monday)' : 'Start', s.start);
    put('Weeks', +s.weeks); put('Status', s.status === 'live' ? 'Live' : 'Draft'); put('Plan by', s.plan_by || '');
    if (headCol_(t.sheet, 'Testing')) {
      put('Testing', s.testing === 'live' ? 'Live' : s.testing === 'off' ? 'Off' : '');
      put('Players see', { own: 'Own results', rank: 'Rank', leaderboard: 'Leaderboard' }[s.players_see] || 'Own results');
    }

    var sh = ss.getSheetByName(row.name);
    if (!sh) sh = teamTab_(ss, row.name);
    var pat = (s.pattern || []).slice(0, 7);
    sh.getRange(8, 2, 7, 3).setValues([0, 1, 2, 3, 4, 5, 6].map(function (i) { var p = pat[i] || {}; return [p.time || '', p.session || '', p.note || '']; }));
    var fill = function (rows, n, m) { var out = rows.slice(0, n); while (out.length < n) out.push(new Array(m).fill('')); return out; };
    sh.getRange(21, 1, 20, 4).setValues(fill((s.changes || []).map(function (c) { return [c.date, c.time || '', c.session, c.note || '']; }), 20, 4));
    sh.getRange(47, 1, 44, 7).setValues(fill((s.notes || []).map(function (n) {
      return [n.type === 'event' ? 'Event' : 'Note', n.from, n.to || '', n.message, n.type === 'event' ? n.time || '' : '', n.type === 'event' ? n.where || '' : '', n.status === 'live' ? 'Live' : 'Draft'];
    }), 44, 7));
    var td = testDaysRow_(sh);
    if (!td && (s.test_days || []).length) td = testDays_(sh);
    if (td) sh.getRange(td + 4, 1, 20, 3).setValues(fill((s.test_days || []).map(function (d) { return [d.date, d.session, d.name || '']; }), 20, 3));
    sessionLists_(sh);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }

  if (!publish) return { ok: true, saved: true, summary: 'Saved to the sheet. Players see nothing until it is published.' };
  var out = post_({ team: name });
  out.saved = true;
  if (out.ok) out.published = true;
  return out;
}

/* ---------------------------------------------------------------- Library wizard */
// Reads the Exercises and Sessions tabs into the library wizard's shape, and writes it back.
function libraryData() {
  var ss = SpreadsheetApp.getActive(), ex = ss.getSheetByName('Exercises') || ss.getSheetByName('Library'), se = ss.getSheetByName('Sessions');
  var lib = { weeks: 1, exercises: [], tests: [], sessions: [] };
  var BET = { higher: 'higher', lower: 'lower', 'not scored': 'none', none: 'none' };
  var n2 = function (v) { v = String(v).trim().replace(',', '.'); return v === '' || isNaN(+v) ? null : +v; };
  if (ex) {
    var eh = headRow_(ex, 'Exercise') || 4, n = Math.max(ex.getLastRow() - eh - 1, 0);
    var c = {}; ['Exercise', 'Type', 'Video', 'Coaching cue', 'Unit', 'Better is', 'Decimals', 'Target', 'IC men avg', 'IC men SD', 'IC women avg', 'IC women SD', 'IC source'].forEach(function (h) { c[h] = headCol_(ex, h); });
    (n ? ex.getRange(eh + 2, 1, n, ex.getLastColumn()).getDisplayValues() : []).forEach(function (r) {
      var g = function (h) { return c[h] ? String(r[c[h] - 1]).trim() : ''; };
      if (!g('Exercise') || /^example:/i.test(r.join(' '))) return;
      if (g('Type').toLowerCase() === 'test') lib.tests.push({ name: g('Exercise'), unit: g('Unit').toLowerCase(), better: BET[g('Better is').toLowerCase()] || '',
        decimals: g('Decimals') === '' ? 1 : +g('Decimals'), how: g('Coaching cue'), target: g('Target'),
        ic_men_avg: n2(g('IC men avg')), ic_men_sd: n2(g('IC men SD')), ic_women_avg: n2(g('IC women avg')), ic_women_sd: n2(g('IC women SD')), ic_source: g('IC source') });
      else lib.exercises.push({ name: g('Exercise'), type: g('Type'), video: g('Video'), cue: g('Coaching cue') });
    });
  }
  if (se) {
    var sh = headRow_(se, 'Session') || 4, m = Math.max(se.getLastRow() - sh - 1, 0);
    var heads = se.getRange(sh, 1, 1, se.getLastColumn()).getDisplayValues()[0];
    var col = function (h) { return heads.map(function (x) { return String(x).trim().toLowerCase(); }).indexOf(h.toLowerCase()); };
    var wk = []; heads.forEach(function (h, i) { var mm = String(h).trim().match(/^(wk|week)\s*(\d+)$/i); if (mm) wk[+mm[2] - 1] = i; });
    lib.weeks = Math.max(1, wk.length);
    var cur = null, sec = '';
    (m ? se.getRange(sh + 2, 1, m, se.getLastColumn()).getDisplayValues() : []).forEach(function (r) {
      if (/^example:/i.test(r.join(' '))) return;
      var name = String(r[col('Session')]).trim();
      if (name) { cur = { name: name, kind: String(r[col('Kind')]).trim().toLowerCase(), minutes: String(r[col('Minutes')]).trim(), note: String(r[col('Session note')]).trim(), items: [] }; lib.sessions.push(cur); sec = ''; }
      if (!cur) return;
      var e = String(r[col('Exercise')]).trim();
      if (String(r[col('Section')]).trim()) sec = String(r[col('Section')]).trim();
      if (!e) return;
      var doses = wk.map(function (i) { return i === undefined ? '' : String(r[i]).trim(); });
      while (doses.length && !doses[doses.length - 1]) doses.pop();
      cur.items.push({ section: sec, section_note: col('Section note') >= 0 ? String(r[col('Section note')]).trim() : '', exercise: e, rest: col('Rest') >= 0 ? String(r[col('Rest')]).trim() : '', doses: doses });
    });
  }
  return { host: 'sheet', editable: true, lib: lib, used: libraryUsage_() };
}

// Sessions picked on a team tab (pattern, changes, test days) can't be removed or renamed by the library wizard.
function libraryUsage_() {
  var ss = SpreadsheetApp.getActive(), used = { sessions: {}, tests: {} };
  teamsRows_().rows.forEach(function (t) {
    var sh = ss.getSheetByName(t.name);
    if (!sh) return;
    var add = function (v, where) { v = String(v).trim(); if (!v || /^(off|rest)$/i.test(v)) return; (used.sessions[v] = used.sessions[v] || []); if (used.sessions[v].indexOf(where) < 0) used.sessions[v].push(where); };
    sh.getRange(8, 3, 7, 1).getDisplayValues().forEach(function (r) { add(r[0], t.name); });
    sh.getRange(21, 3, 20, 1).getDisplayValues().forEach(function (r) { add(r[0], t.name); });
    var td = testDaysRow_(sh);
    if (td) sh.getRange(td + 4, 2, 20, 1).getDisplayValues().forEach(function (r) { add(r[0], t.name + ' test days'); });
  });
  return used;
}

function librarySave(lib, publish) {
  var ss = SpreadsheetApp.getActive(), lock = LockService.getDocumentLock();
  lock.waitLock(20000);
  try {
    var ex = ss.getSheetByName('Exercises') || ss.getSheetByName('Library'), se = ss.getSheetByName('Sessions');
    if (!ex || !se) return { ok: false, errors: ['This needs the Exercises and Sessions tabs'] };
    var used = libraryUsage_().sessions, names = (lib.sessions || []).map(function (s) { return s.name; });
    var missing = Object.keys(used).filter(function (n) { return names.indexOf(n) < 0; });
    if (missing.length) return { ok: false, errors: missing.map(function (n) { return 'Session ' + n + ' is used by ' + used[n].join(', ') + ', so it can’t be removed or renamed'; }) };
    if ((lib.tests || []).length && !headCol_(ex, 'Unit')) setUpTesting_();

    // Exercises tab: exercises, then tests.
    var eh = headRow_(ex, 'Exercise') || 4, ew = ex.getLastColumn();
    if (ex.getLastRow() >= eh + 2) ex.getRange(eh + 2, 1, ex.getLastRow() - eh - 1, ew).clearContent();
    var ec = function (h) { return headCol_(ex, h); }, BET = { higher: 'Higher', lower: 'Lower', none: 'Not scored' };
    var erows = [];
    (lib.exercises || []).forEach(function (e) { var r = new Array(ew).fill(''); r[ec('Exercise') - 1] = e.name; if (ec('Type')) r[ec('Type') - 1] = e.type || ''; if (ec('Video')) r[ec('Video') - 1] = e.video || ''; if (ec('Coaching cue')) r[ec('Coaching cue') - 1] = e.cue || ''; erows.push(r); });
    (lib.tests || []).forEach(function (t) {
      var r = new Array(ew).fill(''), put = function (h, v) { if (ec(h)) r[ec(h) - 1] = v === null || v === undefined ? '' : v; };
      put('Exercise', t.name); put('Type', 'Test'); put('Coaching cue', t.how); put('Unit', t.unit); put('Better is', BET[t.better] || '');
      put('Decimals', t.decimals); put('Target', t.target); put('IC men avg', t.ic_men_avg); put('IC men SD', t.ic_men_sd);
      put('IC women avg', t.ic_women_avg); put('IC women SD', t.ic_women_sd); put('IC source', t.ic_source); erows.push(r);
    });
    if (erows.length) ex.getRange(eh + 2, 1, erows.length, ew).setValues(erows);

    // Sessions tab: one row per exercise, week columns added if needed.
    var sh = headRow_(se, 'Session') || 4;
    var weeks = Math.max(1, lib.weeks || 1);
    (lib.sessions || []).forEach(function (s) { (s.items || []).forEach(function (i) { weeks = Math.max(weeks, (i.doses || []).length); }); });
    var heads = se.getRange(sh, 1, 1, se.getLastColumn()).getDisplayValues()[0], wk = [];
    heads.forEach(function (h, i) { var mm = String(h).trim().match(/^(wk|week)\s*(\d+)$/i); if (mm) wk[+mm[2] - 1] = i + 1; });
    for (var w = wk.length; w < weeks; w++) {
      var c = se.getLastColumn() + 1;
      se.getRange(sh, c).setValue('Wk ' + (w + 1)).setFontWeight('bold').setFontColor('#FFFFFF').setBackground(NAVY_);
      wk[w] = c;
    }
    var sw = se.getLastColumn(), scol = function (h) { return headCol_(se, h); };
    if (se.getLastRow() >= sh + 2) se.getRange(sh + 2, 1, se.getLastRow() - sh - 1, sw).clearContent();
    var srows = [];
    (lib.sessions || []).forEach(function (s) {
      var items = (s.items || []).length ? s.items : [{}], lastSec = null;
      items.forEach(function (i, n) {
        var r = new Array(sw).fill(''), put = function (h, v) { if (scol(h)) r[scol(h) - 1] = v === null || v === undefined ? '' : v; };
        if (!n) { put('Session', s.name); put('Kind', { gym: 'Gym', speed: 'Speed', run: 'Run', test: 'Test' }[s.kind] || s.kind); put('Minutes', s.minutes); put('Session note', s.note); }
        if (i.section && i.section !== lastSec) { put('Section', i.section); put('Section note', i.section_note); lastSec = i.section; }
        put('Exercise', i.exercise || ''); put('Rest', i.rest || '');
        (i.doses || []).forEach(function (d, k) { if (wk[k]) r[wk[k] - 1] = d || ''; });
        srows.push(r);
      });
    });
    if (srows.length) se.getRange(sh + 2, 1, srows.length, sw).setValues(srows);
    checks_();
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  if (!publish) return { ok: true, saved: true, summary: 'Saved to the Exercises and Sessions tabs. Players see the changes once the teams are published.' };
  var out = post_({});
  out.saved = true;
  if (out.ok) out.published = true;
  return out;
}
