/**
 * Club training diary: publish this sheet to coachsmart.app/clontarf-gaa/diary/
 *
 * Paste into the club sheet: Extensions > Apps Script, replace Code.gs with this
 * file, save. Then Project Settings (cog) > Script properties > add DIARY_SECRET
 * (the same value as the DIARY_SHEET_SECRET secret in Supabase). Reload the sheet:
 * a "Diary" menu appears.
 *
 * Who edits: the Director of Sport and the S&C director. Anyone who can edit the
 * sheet can publish. Nothing changes for players until someone publishes, and
 * nothing is saved if the sheet has a mistake: problems are listed by tab and row.
 *
 * Tabs: Read me, Teams, Exercises, Sessions, then one tab per team named as in the
 * Teams tab's Team column. Only teams with Status Live on the Teams tab publish,
 * and the team (by its unique CoachSmart team code) must have the diary switched on (Ken does that).
 */
var URL_ = 'https://gyfporsbdftvtakdvukt.supabase.co/functions/v1/diary-sheet-publish';
// Public anon key (the same one the diary page uses). It only gets the call past
// Supabase's gateway; the DIARY_SECRET script property is what allows a publish.
var ANON_ = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4';
var SHARED_ = ['Teams', 'Exercises', 'Sessions'];
var NAVY_ = '#1B3A6B', PAPER_ = '#F5F6FB', GREY_ = '#6B7280';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Diary')
    .addItem('Publish this team', 'publishThisTeam')
    .addItem('Publish all Live teams', 'publishAll')
    .addItem('Check for problems (publishes nothing)', 'checkAll')
    .addSeparator()
    .addItem('Add a team', 'addTeam')
    .addItem('Repair dropdowns', 'repairDropdowns')
    .addToUi();
}

function publishThisTeam() {
  var name = SpreadsheetApp.getActiveSheet().getName();
  if (SHARED_.indexOf(name) >= 0 || name === 'Read me') {
    SpreadsheetApp.getUi().alert('Open a team tab first', 'Go to the team’s own tab (e.g. Senior Football), then choose Diary > Publish this team.', SpreadsheetApp.getUi().ButtonSet.OK);
    return;
  }
  send_({ team: name }, 'Published ' + name);
}
function publishAll() { send_({}, 'Published'); }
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

function send_(extra, okTitle) {
  var ui = SpreadsheetApp.getUi();
  var secret = PropertiesService.getScriptProperties().getProperty('DIARY_SECRET');
  if (!secret) { ui.alert('Not set up yet', 'Add the DIARY_SECRET script property first (Extensions > Apps Script > Project Settings).', ui.ButtonSet.OK); return; }
  var body = { by: Session.getActiveUser().getEmail(), tabs: tabs_() };
  Object.keys(extra).forEach(function (k) { body[k] = extra[k]; });
  var res = UrlFetchApp.fetch(URL_, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ANON_, apikey: ANON_, 'x-diary-secret': secret },
    payload: JSON.stringify(body)
  });
  var out;
  try { out = JSON.parse(res.getContentText()); } catch (e) { out = { error: res.getContentText() }; }
  var warn = (out.warnings || []).length ? '\n\nWorth a look:\n• ' + out.warnings.join('\n• ') : '';
  if (out.ok) {
    ui.alert(okTitle, (out.dryRun ? 'Nothing was published. ' : 'Players see this the next time they open the diary.\n\n') + out.summary + warn, ui.ButtonSet.OK);
  } else {
    var why = out.errors ? '• ' + out.errors.join('\n• ') : (out.error || ('Error ' + res.getResponseCode()));
    ui.alert(extra.dryRun ? 'Problems found' : 'Not published', (extra.dryRun ? '' : 'Nothing has changed for players. ') + 'Fix these and try again:\n\n' + why + warn, ui.ButtonSet.OK);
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
  sh.getRange(21, 1, 20, 1).setNumberFormat('yyyy-mm-dd');
  sh.getRange(47, 2, 44, 2).setNumberFormat('yyyy-mm-dd');
  list_(sh.getRange(47, 1, 44, 1), ['Note', 'Event']);
  list_(sh.getRange(47, 7, 44, 1), ['Draft', 'Live']);
  sessionLists_(sh);
  return sh;
}

function section_(sh, row, title, note, heads, hints) {
  sh.getRange(row, 1).setValue(title).setFontSize(12).setFontWeight('bold').setFontColor(NAVY_);
  sh.getRange(row + 1, 1).setValue(note).setFontSize(10).setFontColor(GREY_);
  sh.getRange(row + 2, 1, 1, heads.length).setValues([heads]).setFontWeight('bold').setFontColor('#FFFFFF').setBackground(NAVY_);
  sh.getRange(row + 3, 1, 1, hints.length).setValues([hints]).setFontSize(9).setFontStyle('italic').setFontColor(GREY_).setBackground(PAPER_);
}

function list_(range, values) {
  range.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(values, true).setAllowInvalid(true).build());
}
function fromRange_(range, source) {
  range.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(source, true).setAllowInvalid(true).build());
}

// Session dropdowns on a team tab: the pattern and the changes.
function sessionLists_(sh) {
  var src = SpreadsheetApp.getActive().getSheetByName('Sessions').getRange('A6:A300');
  fromRange_(sh.getRange(8, 3, 7, 1), src);
  fromRange_(sh.getRange(21, 3, 20, 1), src);
}

/* ---------------------------------------------------------------- Repair dropdowns */
function repairDropdowns() {
  var ss = SpreadsheetApp.getActive();
  var sessions = ss.getSheetByName('Sessions'), exercises = ss.getSheetByName('Exercises');
  if (sessions && exercises) {
    fromRange_(sessions.getRange('G6:G300'), exercises.getRange('A6:A300'));
    list_(sessions.getRange('B6:B300'), ['Gym', 'Speed', 'Run']);
  }
  var teams = ss.getSheetByName('Teams');
  if (teams) {
    list_(teams.getRange('G6:G100'), ['Draft', 'Live']);
    teams.getRange('A6:A100').getValues().forEach(function (r) {
      var sh = r[0] && ss.getSheetByName(String(r[0]));
      if (sh) sessionLists_(sh);
    });
  }
  SpreadsheetApp.getUi().alert('Dropdowns repaired');
}
