/**
 * Club fitness testing: the sheet that sets up testing in the club training diary
 * (coachsmart.app/clontarf-gaa/diary/). Design: https://claude.ai/artifact/JzUj8hQQjJvxTFVXhLjdmc
 *
 * Set up (once): make a new Google Sheet, Extensions > Apps Script, replace Code.gs
 * with this file, save. Project Settings (cog) > Script properties > add
 * DIARY_SECRET (the same value as in the club diary sheet). Reload the sheet: a
 * "Testing" menu appears. Testing > Set up this sheet makes the tabs.
 *
 * Tabs:
 *   Read me
 *   Tests        the club's tests: unit, which way is better, how to, target,
 *                inter-county (IC) benchmarks for men and women, and their source
 *   <team tab>   one per testing team (Testing > Add a team): Team code (CoachSmart),
 *                Status (Live / Off), Players see (Own results / Rank / Leaderboard),
 *                then the team's tests and its test days.
 *
 * Nothing changes for anyone until someone publishes. Only Live teams show testing
 * at all; for every other team the diary never mentions it. Juvenile teams can't
 * be Live (no parental consent process yet).
 */
var URL_ = 'https://gyfporsbdftvtakdvukt.supabase.co/functions/v1/diary-tests';
// Public anon key (the same one the diary page uses). It only gets the call past
// Supabase's gateway; the DIARY_SECRET script property is what allows a publish.
var ANON_ = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4';
var NAVY_ = '#1B3A6B', PAPER_ = '#F5F6FB', GREY_ = '#6B7280';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Testing')
    .addItem('Publish this team', 'publishThisTeam')
    .addItem('Publish all teams', 'publishAll')
    .addItem('Check for problems (publishes nothing)', 'checkAll')
    .addSeparator()
    .addItem('Add a team', 'addTeam')
    .addItem('Set up this sheet', 'setUp')
    .addToUi();
}

function publishThisTeam() {
  var name = SpreadsheetApp.getActiveSheet().getName();
  if (name === 'Tests' || name === 'Read me') {
    SpreadsheetApp.getUi().alert('Open a team tab first', 'Go to the team’s own tab, then choose Testing > Publish this team.', SpreadsheetApp.getUi().ButtonSet.OK);
    return;
  }
  send_({ team: name }, 'Published ' + name);
}
function publishAll() { send_({}, 'Published'); }
function checkAll() { send_({ dryRun: true }, 'No problems found'); }

// Every tab's cells, dates as yyyy-mm-dd and times as shown (3:50).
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
    ui.alert(okTitle, (out.dryRun ? 'Nothing was published. ' : 'Coaches and players see this the next time they open the diary.\n\n') + out.summary + warn, ui.ButtonSet.OK);
  } else {
    var why = out.errors ? '• ' + out.errors.join('\n• ') : (out.error || ('Error ' + res.getResponseCode()));
    ui.alert(extra.dryRun ? 'Problems found' : 'Not published', (extra.dryRun ? '' : 'Nothing has changed. ') + 'Fix these and try again:\n\n' + why + warn, ui.ButtonSet.OK);
  }
}

/* ---------------------------------------------------------------- Set up */
var TEST_HEADS_ = ['Test', 'Unit', 'Better is', 'Decimals', 'How to', 'Target', 'IC men avg', 'IC men SD', 'IC women avg', 'IC women SD', 'IC source'];
var TEST_HINTS_ = ['(name shown to players)', '(kg, cm, s, reps, points, m:ss)', '(Higher, Lower, Not scored)', '(0 to 3)', '(shown on the test day card)', '(shown to players)',
  '(m:ss tests: seconds)', '', '', '', '(where the IC numbers came from)'];
// Starting tests (the Clontarf ladies' 2026 battery plus bodyweight). IC figures are
// the published ones found on 14 Dec 2026; David to check and change them.
var TESTS_ = [
  ['Bodyweight', 'kg', 'Not scored', 1, 'Before the warm-up, same scales', '', 84.7, 7.9, 69.5, 5.9, 'Men: Boyle et al. 2021, 162 inter-county players. Women: Hughes et al. 2024, 30 inter-county players'],
  ['CMJ', 'cm', 'Higher', 1, 'Hands on hips, best of 3', 'High 30s to 40s', 41.1, '', 27.3, 5.0, 'Men: Boyle et al. 2021 (no SD published). Women: U18 inter-county LGFA, Adolescents 2023 (no adult figures found)'],
  ['20 m sprint', 's', 'Lower', 2, 'Standing start, best of 2', 'Sub 3.0', 3.09, '', 3.58, 0.25, 'Men: Boyle et al. 2021 (no SD published). Women: U18 inter-county LGFA, Adolescents 2023'],
  ['Hex bar 1RM', 'kg', 'Higher', 1, 'Build up in 3s, then heavy singles', 'At least bodyweight', '', '', '', '', 'David to set'],
  ['Bench press 1RM', 'kg', 'Higher', 1, 'Heaviest single, always spotted', 'High 40s (women)', '', '', '', '', 'David to set'],
  ['Chin-ups', 'points', 'Higher', 1, 'Points per rep: bodyweight 4, red band 3, black 1, green 0.5', 'Reps at bodyweight', '', '', '', '', 'David to set'],
  ['1 km time trial', 'm:ss', 'Lower', 0, 'Pitch loop, one all-out effort', '3:50 (women)', '', '', '', '', 'David to set']
];

function setUp() {
  var ss = SpreadsheetApp.getActive(), ui = SpreadsheetApp.getUi();
  if (!ss.getSheetByName('Read me')) {
    var rm = ss.insertSheet('Read me', 0);
    rm.setHiddenGridlines(true);
    rm.setColumnWidth(1, 760);
    rm.getRange(1, 1, 9, 1).setValues([
      ['Club fitness testing'],
      ['This sheet sets up testing in the club training diary. Nothing changes until someone publishes (Testing menu).'],
      ['Tests tab: the club’s tests. "Better is" Higher or Lower is scored; Not scored is recorded only (e.g. bodyweight). m:ss tests are times like 3:50; their IC numbers are in seconds.'],
      ['IC = inter-county benchmark. Leave blank if unknown. A player sees an IC score only where both the average and the SD are filled in (men or women, from the CoachSmart team).'],
      ['Team tabs (Testing > Add a team): Team code is the CoachSmart team code. Status Live shows testing to that team; Off hides it completely. Players see: Own results, Rank, or Leaderboard.'],
      ['List the team’s tests under Test (In TSA? No = shown but not in the total score) and its test days under Test day. A day removed after results were entered is kept.'],
      ['Scoring: T = 50 + 10 × z against the squad tested that day (50 = squad average). TSA = the sum of a player’s T-scores; average T compares fairly when a test was missed.'],
      ['Coaches (Coach or Admin on the team in CoachSmart) enter results on the day and approve them; players see nothing until a coach approves.'],
      ['Juvenile teams can’t be Live yet (parental consent is still to be sorted).']
    ]).setWrap(true).setVerticalAlignment('top');
    rm.getRange(1, 1).setFontSize(16).setFontWeight('bold').setFontColor(NAVY_);
  }
  if (!ss.getSheetByName('Tests')) {
    var t = ss.insertSheet('Tests', 1);
    t.setTabColor(NAVY_);
    t.setFrozenRows(2);
    t.getRange(1, 1, 1, TEST_HEADS_.length).setValues([TEST_HEADS_]).setFontWeight('bold').setFontColor('#FFFFFF').setBackground(NAVY_);
    t.getRange(2, 1, 1, TEST_HINTS_.length).setValues([TEST_HINTS_]).setFontSize(9).setFontStyle('italic').setFontColor(GREY_).setBackground(PAPER_);
    t.getRange(3, 1, 200, TEST_HEADS_.length).setNumberFormat('@');
    t.getRange(3, 1, TESTS_.length, TEST_HEADS_.length).setValues(TESTS_.map(function (r) { return r.map(String); }));
    [18, 10, 12, 9, 40, 20, 11, 10, 12, 11, 60].forEach(function (w, i) { t.setColumnWidth(i + 1, Math.round(w * 7.5)); });
    list_(t.getRange(3, 2, 200, 1), ['kg', 'cm', 's', 'reps', 'points', 'm:ss']);
    list_(t.getRange(3, 3, 200, 1), ['Higher', 'Lower', 'Not scored']);
  }
  var blank = ss.getSheetByName('Sheet1');
  if (blank && ss.getSheets().length > 1 && blank.getLastRow() === 0) ss.deleteSheet(blank);
  ui.alert('Ready', 'Check the Tests tab, then Testing > Add a team for each team that will test.', ui.ButtonSet.OK);
}

/* ---------------------------------------------------------------- Add a team */
function addTeam() {
  var ui = SpreadsheetApp.getUi(), ss = SpreadsheetApp.getActive();
  if (!ss.getSheetByName('Tests')) setUp();
  var r = ui.prompt('Add a team', 'Name for the team’s tab (e.g. Senior Football):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var name = r.getResponseText().trim();
  if (!name) return;
  if (ss.getSheetByName(name)) { ui.alert('There is already a tab called ' + name); return; }
  var c = ui.prompt('Add a team', 'The team’s unique code in CoachSmart (e.g. TMAAN74):', ui.ButtonSet.OK_CANCEL);
  if (c.getSelectedButton() !== ui.Button.OK) return;

  var sh = ss.insertSheet(name);
  sh.setTabColor('#ED1B2E');
  [16, 12, 4, 14, 30].forEach(function (w, i) { sh.setColumnWidth(i + 1, Math.round(w * 7.5)); });
  sh.getRange(1, 1, 3, 2).setValues([['Team code', c.getResponseText().trim().toUpperCase()], ['Status', 'Off'], ['Players see', 'Own results']]);
  sh.getRange(1, 1, 3, 1).setFontWeight('bold').setFontColor(NAVY_);
  sh.getRange(1, 3).setValue('CoachSmart team code').setFontSize(9).setFontColor(GREY_);
  sh.getRange(2, 3).setValue('Live shows testing to this team; Off hides it completely').setFontSize(9).setFontColor(GREY_);
  sh.getRange(3, 3).setValue('Own results, Rank, or Leaderboard (names and scores)').setFontSize(9).setFontColor(GREY_);
  list_(sh.getRange(2, 2), ['Live', 'Off']);
  list_(sh.getRange(3, 2), ['Own results', 'Rank', 'Leaderboard']);
  sh.getRange(5, 1, 1, 5).setValues([['Test', 'In TSA?', '', 'Test day', 'Name']]).setFontWeight('bold').setFontColor('#FFFFFF').setBackground(NAVY_);
  sh.getRange(6, 1, 1, 5).setValues([['(pick from the Tests tab)', '(Yes or No)', '', '(yyyy-mm-dd)', '(e.g. Block 2 testing)']])
    .setFontSize(9).setFontStyle('italic').setFontColor(GREY_).setBackground(PAPER_);
  sh.getRange(7, 1, 20, 1).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInRange(ss.getSheetByName('Tests').getRange('A3:A200'), true).setAllowInvalid(true).build());
  list_(sh.getRange(7, 2, 20, 1), ['Yes', 'No']);
  sh.getRange(7, 4, 60, 1).setNumberFormat('yyyy-mm-dd');
  sh.setFrozenRows(6);
  ui.alert('Team added', 'List the tests and test days, set Status to Live, then Testing > Publish this team.', ui.ButtonSet.OK);
}

function list_(range, values) {
  range.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(values, true).setAllowInvalid(true).build());
}
