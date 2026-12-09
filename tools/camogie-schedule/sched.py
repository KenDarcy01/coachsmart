# Builds website/dublin-gaa/minor-camogie/schedule/index.html from the team's CoachSmart events
# (pasted below as of 9 Dec 2026). Run: python3 tools/camogie-schedule/sched.py from the repo root.
# PDFs: open the page and print to A4 (By phase or By date view), or use Playwright page.pdf.
import datetime as dt, html, collections
raw = """1880|2026-12-11|Camogie Training||
1881|2026-12-13|Squad - S&C runs & ball work||
1882|2026-12-16|S&C - Gym||
1883|2026-12-18|Camogie Training||
1884|2026-12-20|Squad - S&C runs & ball work||
1885|2026-12-23|S&C - Gym||
1886|2026-12-30|S&C - Gym||
1887|2027-01-03|Squad - S&C runs & ball work||
1888|2027-01-06|S&C - Gym||
1889|2027-01-08|Squad Training||
1890|2027-01-10|Squad - S&C runs & ball work||
1891|2027-01-12|Challenge Game - UCD (Fr. Meagher)|UCD|
1892|2027-01-13|S&C - Gym||
1893|2027-01-15|Camogie Training||
1894|2027-01-17|Squad - S&C runs & ball work||
1895|2027-01-20|S&C - Gym||
1896|2027-01-22|Camogie Training||
1897|2027-01-24|Squad - training||
1898|2027-01-27|S&C - Gym||
1899|2027-01-29|Camogie Training||
1900|2027-01-30|Challenge Game - vs Tipp|Tipp|
1901|2027-01-31|Squad - training||
1902|2027-02-03|S&C - Gym||
1903|2027-02-05|Camogie Training||
1904|2027-02-06|Challenge Game - Waterford|Waterford|
1905|2027-02-07|Squad - training||
1906|2027-02-10|S&C - Gym||
1907|2027-02-12|Camogie Training||
1908|2027-02-14|Camogie Training||
1909|2027-02-17|S&C - Gym||
1910|2027-02-19|Camogie Training||
1911|2027-02-21|Leinster Game 1|TBC|
1912|2027-02-24|S&C - Gym||
1913|2027-02-26|Camogie Training||
1914|2027-02-28|Leinster Game 2|TBC|
1915|2027-03-03|S&C - Gym||
1916|2027-03-05|Camogie Training||
1917|2027-03-07|Leinster Game 3|TBC|
1918|2027-03-10|S&C - Gym||
1919|2027-03-12|Camogie Training||
1920|2027-03-14|All Ire - Game 1|Antrim|Home
1921|2027-03-17|S&C - Gym||
1922|2027-03-19|Camogie Training||
1923|2027-03-21|All Ire - Game 2|Offaly|Away
1924|2027-03-24|S&C - Gym||
1925|2027-03-26|Camogie Training||
1926|2027-03-31|S&C - Gym||
1927|2027-04-02|Camogie Training||
1928|2027-04-04|All Ire - Game 3|Laois|Home
1929|2027-04-07|S&C - Gym||
1930|2027-04-09|Camogie Training||
1931|2027-04-11|All Ire - QTR Finals|TBC|
1932|2027-04-14|S&C - Gym||
1933|2027-04-16|Camogie Training||
1934|2027-04-21|S&C - Gym||
1935|2027-04-23|Camogie Training||
1936|2027-04-25|All Ire - Semi Finals|TBC|
1937|2027-04-28|S&C - Gym||
1938|2027-04-30|Camogie Training||
1939|2027-05-05|S&C - Gym||
1940|2027-05-07|Camogie Training||
1941|2027-05-09|All Ire - Final|TBC|"""
GAMES = {
 "Challenge Game - UCD (Fr. Meagher)": ("Challenge game", "v UCD", "Fr. Meagher Cup"),
 "Challenge Game - vs Tipp": ("Challenge game", "v Tipperary", ""),
 "Challenge Game - Waterford": ("Challenge game", "v Waterford", ""),
 "Leinster Game 1": ("Leinster", "Game 1", "Opposition TBC"),
 "Leinster Game 2": ("Leinster", "Game 2", "Opposition TBC"),
 "Leinster Game 3": ("Leinster", "Game 3", "Opposition TBC"),
 "All Ire - Game 1": ("All-Ireland", "v Antrim", "Group game 1"),
 "All Ire - Game 2": ("All-Ireland", "v Offaly", "Group game 2"),
 "All Ire - Game 3": ("All-Ireland", "v Laois", "Group game 3"),
 "All Ire - QTR Finals": ("All-Ireland", "Quarter-final", "Opposition TBC"),
 "All Ire - Semi Finals": ("All-Ireland", "Semi-final", "Opposition TBC"),
 "All Ire - Final": ("All-Ireland", "Final", "Opposition TBC"),
}
KNOCKOUT = {"All Ire - QTR Finals", "All Ire - Semi Finals", "All Ire - Final"}
KIND = {"Camogie Training": ("pitch", "Camogie training"), "Squad Training": ("pitch", "Squad training"),
        "Squad - training": ("pitch", "Squad training"), "Squad - S&C runs & ball work": ("runs", "S&C runs & ball work"),
        "S&C - Gym": ("gym", "S&C gym")}
PHASES = [("Pre-season", "2026-12-07", "2027-01-10", "Build the base before Christmas and into the new year."),
          ("Challenge games", "2027-01-11", "2027-02-14", "Three challenge games to sharpen up."),
          ("Leinster", "2027-02-15", "2027-03-07", "Three Leinster games in three weeks."),
          ("All-Ireland", "2027-03-08", "2027-05-09", "Group games, then the knockouts. Final on 9 May.")]
DOW = "Mon Tue Wed Thu Fri Sat Sun".split(); MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
e = html.escape
ev = []
for l in raw.split("\n"):
    i, d, t, opp, ha = l.split("|")
    D = dt.date.fromisoformat(d)
    if t in GAMES:
        comp, what, sub = GAMES[t]
        if ha: sub = (sub + " · " if sub else "") + ha
        ev.append(dict(id=i, d=D, kind="game", comp=comp, title=what, sub=sub, ko=t in KNOCKOUT))
    else:
        k, name = KIND[t]; ev.append(dict(id=i, d=D, kind=k, title=name, sub="", ko=False))
cnt = collections.Counter(x["kind"] for x in ev)
def datestr(x):
    d = x["d"]
    if x["ko"]:
        s = d - dt.timedelta(days=1)
        return f'Wknd {s.day}–{d.day} {MON[d.month-1]}'
    return f'{DOW[d.weekday()]} {d.day} {MON[d.month-1]}'
LABEL = {"pitch": "Training", "gym": "Gym", "runs": "Runs", "game": "Game"}

games_html = "".join(
  f'''<li class="g{' ko' if x['ko'] else ''}" data-d="{x['d']}"><span class="gd"><b>{x['d'].day}</b>{MON[x['d'].month-1]}</span>
  <span class="gt"><small>{e(x['comp'])}</small><b>{e(x['title'])}</b>{f'<i>{e(x["sub"])}</i>' if x['sub'] else ''}</span>
  <span class="gw">{'Weekend' if x['ko'] else DOW[x['d'].weekday()]}</span></li>''' for x in ev if x["kind"] == "game")

def row(x):
    return f'''<li class="r k-{x['kind']}" data-d="{x['d']}" data-k="{x['kind']}"><span class="rd">{e(datestr(x))}</span>
      <span class="rt"><b>{e((x['comp'] + ' · ') if x['kind']=='game' else '')}{e(x['title'])}</b>{f'<i>{e(x["sub"])}</i>' if x['sub'] else ''}</span>
      <span class="chip c-{x['kind']}">{LABEL[x['kind']]}</span></li>'''
MONTHS = "January February March April May June July August September October November December".split()
chrono = ""
ccols = ["", ""]
for (y, m) in sorted({(x["d"].year, x["d"].month) for x in ev}):
    rows = [x for x in ev if (x["d"].year, x["d"].month) == (y, m)]
    ccols[0 if (y, m) <= (2027, 2) else 1] += f'<section class="phase month"><header><div><h2>{MONTHS[m-1]} {y}</h2><p class="cnt" data-total="{len(rows)}">{len(rows)} sessions</p></div></header><ol>{"".join(row(x) for x in rows)}</ol></section>'
phases_html = ""
cols = ["", ""]
for n, (name, a, b, aim) in enumerate(PHASES, 1):
    A, B = dt.date.fromisoformat(a), dt.date.fromisoformat(b)
    rows = [x for x in ev if A <= x["d"] <= B]
    ng = sum(1 for x in rows if x["kind"] == "game")
    body = "".join(row(x) for x in rows)
    cols[0 if n <= 2 else 1] += f'''<section class="phase" data-from="{a}" data-to="{b}">
  <header><span class="pn">{n}</span><div><h2>{e(name)}</h2><p>{A.day} {MON[A.month-1]} to {B.day} {MON[B.month-1]} · {len(rows)} sessions{f" · {ng} game{'s' if ng!=1 else ''}" if ng else ''}</p></div></header>
  <p class="aim">{e(aim)}</p>
  <ol>{body}</ol></section>'''

page = open(__import__("os").path.join(__import__("os").path.dirname(__file__), "sched_tpl.html")).read()
PNOTE = '<p class="pnote"><b>Times and venues to be confirmed.</b> Knockout games are on the Saturday or Sunday of that weekend. Check CoachSmart for the latest details.<br>Dublin Minor Camogie · coachsmart.app/dublin-gaa/minor-camogie/schedule/</p>'
page = page.replace("{{GAMES}}", games_html).replace("{{CHRONO}}", f'<div class="col">{ccols[0]}</div><div class="col">{ccols[1]}{PNOTE}</div>').replace("{{PHASES}}", f'<div class="col">{cols[0]}{PNOTE}</div><div class="col">{cols[1]}</div>')
for k, v in dict(TOTAL=len(ev), NGAME=cnt["game"], NPITCH=cnt["pitch"], NGYM=cnt["gym"], NRUNS=cnt["runs"]).items():
    page = page.replace("{{%s}}" % k, str(v))
open("website/dublin-gaa/minor-camogie/schedule/index.html", "w").write(page)
print(cnt, len(ev))
