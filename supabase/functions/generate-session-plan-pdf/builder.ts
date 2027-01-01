// deno-lint-ignore-file no-explicit-any
// Session plan PDF: overview page (hero, stats, focus, timeline, run sheet, pitch layout)
// followed by one card per block. "a4" packs cards onto A4 pages; "mobile" puts one card
// on each page and sizes every page to its content so phones scroll without blank space.
import type { Fonts, Theme, RGB, PDFImage, ClubData, IconName } from "../_shared/pdf-kit.ts";
import { rgb } from "npm:pdf-lib@1.17.1";
import {
  PDFDocument, Canvas,
  makeTheme, loadFonts, embedImage, clean, fixed, wrap, fitLine, wrapRuns, drawRuns, textW,
  drawCrest, drawStripes, drawFooters, drawContBand, drawPill, pillW, label, sectionHead,
  videoRow, iconList, callout, calloutList, splitIdeas, splitSteps, splitWeather, irishParts, clock,
  toPoints, splitPhases, brandAnimUrl,
} from "../_shared/pdf-kit.ts";

export type { ClubData };

export interface DrillData {
  game_name: string;
  duration_mins: number;
  description: string;
  coaching_points: string[];
  variation?: string;
  game_image?: string;
  game_video?: string | null;
  setup?: string | string[] | null;
  /** Phase pictures (games.game_images): two or more are drawn one per phase. */
  game_images?: { url: string; label?: string }[] | null;
}
export interface WarmupCooldown {
  duration_mins: number;
  description: string;
  coaching_points?: string[];
  game_name?: string;
  game_image?: string | null;
  game_video?: string | null;
}
export interface OptionalBlock { duration_mins: number; description: string }
export interface PlanJson {
  session_title: string;
  session_objective: string;
  total_duration_mins: number;
  player_count: number;
  coach_count: number;
  weather?: { summary: string };
  session_image?: string;
  pre_session?: OptionalBlock | null;
  warm_up: WarmupCooldown;
  station_setup?: string | null;
  drills: DrillData[];
  cool_down: WarmupCooldown;
  post_session?: OptionalBlock | null;
  /** A match with a team selection (plan-import): drawn as a line-up page at the end. */
  lineup?: Lineup | null;
}
/** Two sides on a pitch. Names stay in the coach's own plan; shared links leave it
 *  out for juvenile teams (plan-share). */
export interface Lineup {
  title?: string;
  team_id?: number | null;
  teams: { name?: string; colour?: string; aim?: string; gk?: string; players?: string[] }[];
  /** Pair player i of side 1 with player i of side 2 (markers), as the sheet lists them. */
  pairs?: boolean;
  notes?: string[] | string;
}
export interface EventData {
  event_title: string | null;
  event_date: string | null;
  squad_name: string | null;
  squad_grade: string | null;
  team_name: string | null;
  event_type: string | null;
  event_code: string | null;
  team_female: boolean;
  club: ClubData;
}

function stripWeatherFromObjective(text: string): string {
  if (!text) return text;
  return text.split("\n").map(line => {
    if (/^Weather:/i.test(line.trim())) return "";
    const idx = line.search(/\.\s+Weather:/i);
    return idx !== -1 ? line.slice(0, idx + 1).trim() : line;
  }).filter(l => l.trim() !== "").join("\n").trim();
}

interface Block {
  kind: "warm" | "drill" | "cool" | "extra";
  badge: string;
  label: string;   // "Station 1", "Warm up"
  short: string;   // label inside the timeline bar
  name: string;
  start: number;   // minutes from session start
  dur: number;
  desc: string;
  points: string[];
  variation: string;
  imageUrl: string | null;
  image: PDFImage | null;
  video: string;
  colour: RGB;
  /** "How to set up" lines (plan drills carry the game's set-up). */
  setup?: string[];
  /** Phase pictures; drawn instead of [image] when two or more load. */
  phaseUrls?: { url: string; label: string }[];
  phases?: { image: PDFImage; label: string }[];
}

/** One measurable/drawable row of a card body. */
interface Item { h: number; draw: (c: Canvas, x: number, top: number) => void }

export async function buildSessionPlanPdf(plan: PlanJson, event: EventData, format: "a4" | "mobile" = "a4"): Promise<Uint8Array> {
  const mobile = format === "mobile";
  const club = event.club;
  const th: Theme = makeTheme(club);
  const doc = await PDFDocument.create();
  const f: Fonts = await loadFonts(doc);
  const T = (s: any) => clean(s, f);

  // ── Data ──
  const start = irishParts(event.event_date);
  const typeCode = [event.event_code, event.event_type].filter(Boolean).join(" ");
  const isStations = !!plan.station_setup?.trim();

  const blocks: Block[] = [];
  const add = (b: Omit<Block, "start" | "image">) => blocks.push({ ...b, start: 0, image: null });
  const phaseList = (v: any) => Array.isArray(v) && v.length >= 2 && v.length <= 4
    ? v.filter((x: any) => x?.url).map((x: any, i: number) => ({ url: String(x.url), label: T(x.label || `Phase ${i + 1}`) }))
    : undefined;
  if (plan.pre_session?.description?.trim()) {
    add({ kind: "extra", badge: "P", label: "Pre-session", short: "Pre", name: "Pre-session", dur: plan.pre_session.duration_mins || 0,
      desc: T(plan.pre_session.description), points: [], variation: "", imageUrl: null, video: "", colour: fixed.slate });
  }
  const wu = plan.warm_up;
  if (wu && (wu.description?.trim() || wu.game_name || wu.coaching_points?.length)) {
    add({ kind: "warm", badge: "W", label: "Warm up", short: "Warm up", name: T(wu.game_name || "Warm up"), dur: wu.duration_mins || 0,
      desc: T(wu.description), points: (wu.coaching_points || []).map(T), variation: "", imageUrl: wu.game_image || null,
      video: brandAnimUrl(wu.game_video || "", club), colour: fixed.amber });
  }
  (plan.drills || []).forEach((d, i) => {
    const lab = `${isStations ? "Station" : "Drill"} ${i + 1}`;
    add({ kind: "drill", badge: String(i + 1), label: lab, short: lab, name: T(d.game_name || lab), dur: d.duration_mins || 0,
      desc: T(d.description), points: (d.coaching_points || []).map(T), variation: T(d.variation || ""), imageUrl: d.game_image || null,
      video: brandAnimUrl(d.game_video || "", club), colour: i % 2 ? th.s : th.p, phaseUrls: phaseList(d.game_images),
      setup: (Array.isArray(d.setup) ? d.setup.map(String) : toPoints(String(d.setup ?? ""))).map(T).filter(Boolean) });
  });
  const cd = plan.cool_down;
  if (cd && (cd.description?.trim() || cd.coaching_points?.length)) {
    add({ kind: "cool", badge: "C", label: "Cool down", short: "Cool down", name: T(cd.game_name || "Cool down"), dur: cd.duration_mins || 0,
      desc: T(cd.description), points: (cd.coaching_points || []).map(T), variation: "", imageUrl: cd.game_image || null,
      video: brandAnimUrl(cd.game_video || "", club), colour: fixed.teal });
  }
  if (plan.post_session?.description?.trim()) {
    add({ kind: "extra", badge: "P", label: "Post-session", short: "Post", name: "Post-session", dur: plan.post_session.duration_mins || 0,
      desc: T(plan.post_session.description), points: [], variation: "", imageUrl: null, video: "", colour: fixed.slate });
  }
  let acc = 0;
  for (const b of blocks) { b.start = acc; acc += b.dur; }
  const totalMins = plan.total_duration_mins || acc;
  const at = (m: number) => (start ? clock(start.minutes + m) : `${m}'`);
  const range = (b: Block) => (start ? `${clock(start.minutes + b.start)} – ${clock(start.minutes + b.start + b.dur)}` : "");

  // Images in parallel
  const [crest, sessionImg, ...blockImgs] = await Promise.all([
    embedImage(doc, club.crest), embedImage(doc, plan.session_image), ...blocks.map(b => embedImage(doc, b.imageUrl)),
  ]);
  blocks.forEach((b, i) => (b.image = blockImgs[i]));
  // Phase pictures, one block at a time (each embed is CPU heavy).
  for (const b of blocks) {
    if (!b.phaseUrls?.length) continue;
    const imgs = await Promise.all(b.phaseUrls.map(p => embedImage(doc, p.url)));
    const ok = b.phaseUrls.map((p, i) => ({ image: imgs[i]!, label: p.label })).filter(x => x.image);
    if (ok.length >= 2) b.phases = ok;
  }

  // Not on an event: the plan is generic, so its title heads the PDF (Ken 2026-12-13).
  const titleOnTop = !event.team_name && !!T(plan.session_title || "").trim();
  const teamLine = T(event.team_name || (titleOnTop ? plan.session_title : "") || club.club_name);
  const contLeft = [event.team_name, typeCode].filter(Boolean).join(" · ") || T(plan.session_title) || "Session plan";
  const contRight = start ? `${start.date} · ${start.time}` : "";
  const footSub = T([event.team_name, typeCode].filter(Boolean).join(" · ") || plan.session_title || "Session plan");
  const whenParts = [
    start?.date,
    start ? `${start.time} – ${clock(start.minutes + totalMins)}` : null,
    event.squad_name ? event.squad_name + (event.squad_grade ? ` (${event.squad_grade})` : "") : null,
    teamLine !== club.club_name ? club.club_name : (totalMins ? `${totalMins} minute session` : null),
  ].filter(Boolean) as string[];

  // ── Page geometry ──
  const PW = mobile ? 390 : 595.28;
  const PH = mobile ? 780 : 841.89;
  const M = mobile ? 14 : 28;
  const CW = PW - 2 * M;
  const FOOT = 40;            // space kept for the footer
  const pages: Canvas[] = [];

  const newPage = (h = PH) => {
    const c = new Canvas(doc, doc.addPage([PW, h]), PW, h, f);
    pages.push(c);
    return c;
  };
  /** Phone pages: lay out once on a dry canvas to measure, then draw on a page of exactly that height. */
  const fitted = (draw: (c: Canvas) => number) => {
    const used = draw(Canvas.dry(doc, PW, f));
    const c = newPage(Math.ceil(used + FOOT + 6));
    draw(c);
  };

  // ── Overview pieces ──
  function hero(c: Canvas): number {
    const padY = mobile ? 18 : 20, crestW = mobile ? 44 : 58, crestH = mobile ? 50 : 66;
    const h1Size = mobile ? 20 : 23;
    const textH = 8.5 + 5 + h1Size + 5 + 10.5;
    const h = Math.max(crest ? crestH : 0, textH) + padY * 2;
    c.rect(0, 0, PW, h, th.p);
    const cx = drawCrest(c, crest, M, (h - crestH) / 2, crestW, crestH);
    const tx = M + (cx ? cx + 14 : 0);
    const badgeW = mobile ? 0 : 56;
    const tw = PW - M - tx - (badgeW ? badgeW + 14 : 0);
    const ty = (h - textH) / 2;
    const kick = ["Session plan", typeCode].filter(Boolean).join(" · ");
    label(c, fitLine(T(kick).toUpperCase(), f.bold, 8.5, 7, tw)[0], tx, ty, 8.5, th.onP, f);
    const [h1, hs] = fitLine(teamLine, f.head, h1Size, 15, tw);
    c.text(h1, tx, ty + 13.5 + (h1Size - hs) / 2, hs, f.head, th.onP);
    const [when, ws] = fitLine(T(whenParts.join(" · ")), f.reg, 10.5, 8.5, tw);
    c.text(when, tx, ty + 13.5 + h1Size + 5, ws, f.reg, th.onP);
    if (badgeW && totalMins) {
      const bh = 50, bt = (h - bh) / 2, bx = PW - M - badgeW;
      c.rrect(bx, bt, badgeW, bh, 11, fixed.white);
      c.textCenter(String(totalMins), bx + badgeW / 2, bt + 8, 22, f.head, th.pText);
      c.textCenter("MINS", bx + badgeW / 2, bt + 35, 7, f.bold, th.pText, 1);
    }
    return h + drawStripes(c, h, th, 6);
  }

  function chips(c: Canvas, top: number): number {
    type Chip = { icon: IconName; value: string; label: string; wide?: boolean };
    const list: Chip[] = [];
    if (totalMins) list.push({ icon: "clock", value: String(totalMins), label: "Minutes" });
    // No player or coach counts on plans (Ken 2026-12-13).
    const wx = splitWeather(plan.weather?.summary);
    if (wx) list.push({ icon: "sun", value: T(wx[0]), label: T(wx[1]), wide: true });
    if (!list.length) return 0;
    const H = 42, G = mobile ? 7 : 8;
    const rows: Chip[][] = mobile && list.length > 2
      ? [list.filter(x => !x.wide), list.filter(x => x.wide)].filter(r => r.length)
      : [list];
    let y = top;
    for (const row of rows) {
      const weights = row.map(x => (x.wide && (!mobile || row.length > 1) ? (mobile ? 2.2 : 1.6) : 1));
      const per = (CW - G * (row.length - 1)) / weights.reduce((a, b) => a + b, 0);
      let x = M;
      row.forEach((ch, i) => {
        const w = per * weights[i];
        c.rrect(x, y, w, H, 9, fixed.white, fixed.line, 1);
        c.rrect(x + 9, y + 9, 24, 24, 7, th.sTint);
        c.icon(ch.icon, x + 13, y + 13, 16, th.sText, 2);
        const vx = x + 41, vw = w - 41 - 8;
        if (ch.value) {
          c.text(fitLine(ch.value, f.head, 14, 10, vw)[0], vx, y + 8, 14, f.head, fixed.ink);
          c.text(fitLine(ch.label.toUpperCase(), f.reg, 7, 6, vw)[0], vx, y + 26, 7, f.reg, fixed.muted, 0.6);
        } else {
          const ls = wrap(ch.label, f.reg, 8.5, vw).slice(0, 2);
          ls.forEach((l, k) => c.text(l, vx, y + (H - ls.length * 11) / 2 + k * 11, 8.5, f.reg, fixed.body));
        }
        x += w + G;
      });
      y += H + G;
    }
    return y - top - G;
  }

  function focus(c: Canvas, top: number): number {
    const title = titleOnTop ? "" : T(plan.session_title || "");
    const obj = T(stripWeatherFromObjective(plan.session_objective ?? ""));
    if (!title.trim() && !obj.trim()) return 0;
    const pl = 16, pr = 14, pt = 12, w = CW - pl - pr;
    const ts = mobile ? 16 : 15, tl = ts * 1.27, os = mobile ? 10.5 : 9.5, ol = os * 1.5;
    const tLines = title.trim() ? wrap(title, f.head, ts, w) : [], oLines = wrap(obj, f.reg, os, w);
    const h = pt + 7.5 + 6 + tLines.length * tl + (oLines.length ? 3 + oLines.length * ol : 0) + pt - 2;
    c.clipped(M, top, CW, h, 11, () => {
      c.rect(M, top, CW, h, fixed.tint);
      c.rect(M, top, 5, h, th.p);
    });
    let y = top + pt;
    label(c, "Today's focus", M + pl, y, 7.5, th.pText, f);
    y += 7.5 + 6;
    tLines.forEach(l => { c.text(l, M + pl, y + (tl - ts) / 2, ts, f.head, fixed.ink); y += tl; });
    y += 3;
    oLines.forEach(l => { c.text(l, M + pl, y + (ol - os) / 2, os, f.reg, fixed.body); y += ol; });
    return h;
  }

  function timeline(c: Canvas, top: number): number {
    const tot = blocks.reduce((a, b) => a + b.dur, 0);
    if (!tot || blocks.length < 2) return 0;
    let y = top + sectionHead(c, "Session at a glance", M, top, CW, f);
    const H = 30;
    const xs: number[] = [];
    c.clipped(M, y, CW, H, 8, () => {
      let x = M;
      blocks.forEach((b, i) => {
        const w = (CW * b.dur) / tot;
        xs.push(x);
        c.rect(x, y, w, H, b.colour);
        if (i > 0) c.rect(x - 1, y, 2, H, fixed.white);
        const lab = b.short;
        if (textW(lab, f.bold, 8) + 8 < w) c.textCenter(lab, x + w / 2, y + (H - 8) / 2, 8, f.bold, th.on(b.colour));
        else if (textW(b.badge, f.bold, 8) + 4 < w) c.textCenter(b.badge, x + w / 2, y + (H - 8) / 2, 8, f.bold, th.on(b.colour));
        x += w;
      });
    });
    y += H + 5;
    // time ticks under the bar; the end time wins over a crowded last tick
    const endLab = at(tot), endW = textW(endLab, f.reg, 7.5);
    let lastRight = -1;
    blocks.forEach((b, i) => {
      const lab = at(b.start), w = textW(lab, f.reg, 7.5);
      if (xs[i] < lastRight + 6 || xs[i] + w > M + CW - endW - 6) return;
      c.text(lab, xs[i], y, 7.5, f.reg, fixed.muted);
      lastRight = xs[i] + w;
    });
    c.textRight(endLab, M + CW, y, 7.5, f.reg, fixed.muted);
    return y + 7.5 - top;
  }

  function runRowH(b: Block) { return b.points[0] || b.kind === "drill" ? 31 : 21; }

  function runSheet(c: Canvas, x: number, top: number, w: number, rows: Block[], withHead: boolean): number {
    let y = top;
    if (withHead) y += sectionHead(c, "Run sheet", x, y, w, f);
    const ns = mobile ? 10 : 8.8, ss = mobile ? 9 : 8;
    for (const b of rows) {
      const h = runRowH(b);
      c.text(at(b.start), x + 4, y + 7, 8.5, f.bold, fixed.muted);
      const minS = `${b.dur} min`;
      c.textRight(minS, x + w - 4, y + 7, 8.5, f.bold, fixed.ink);
      const nx = x + (start ? 50 : 34);
      c.rrect(nx, y + 8, 8, 8, 2.5, b.colour);
      const nw = x + w - textW(minS, f.bold, 8.5) - 12 - (nx + 14);
      const nm = b.kind === "drill" && isStations ? `${b.name}` : b.name;
      c.text(fitLine(nm, f.bold, ns, ns - 1.5, nw)[0], nx + 14, y + 6.5, ns, f.bold, fixed.ink);
      const sub = b.points[0] || (b.kind === "drill" ? b.label : "");
      if (h > 21 && sub) c.text(fitLine(sub, f.reg, ss, ss - 1, nw)[0], nx + 14, y + 6.5 + ns + 3.5, ss, f.reg, fixed.muted);
      y += h;
      c.line(x, y, x + w, y, fixed.line, 0.75);
    }
    return y - top;
  }

  function stationNote(c: Canvas | null, x: number, top: number, w: number): number {
    if (!isStations) return 0;
    const size = mobile ? 9.5 : 8.5, lh = size * 1.5, pad = 9;
    const lines = wrapRuns([{ text: "Stations:", font: f.bold, color: th.sText }, { text: T(plan.station_setup), font: f.reg, color: fixed.body }], size, w - pad * 2);
    const h = lines.length * lh + pad * 2 - (lh - size);
    if (c) {
      c.rrect(x, top, w, h, 8, th.sTint);
      lines.forEach((l, i) => drawRuns(c, l, x + pad, top + pad + i * lh, size));
    }
    return h;
  }

  function pitchLayout(c: Canvas, x: number, top: number, w: number, maxH: number, withHead = true): number {
    if (!sessionImg) return 0;
    let y = top;
    if (withHead) y += sectionHead(c, "Pitch layout", x, y, w, f);
    const sc = Math.min(w / sessionImg.width, (maxH - (y - top)) / sessionImg.height);
    const iw = sessionImg.width * sc, ih = sessionImg.height * sc, ix = x + (w - iw) / 2;
    c.clipped(ix, y, iw, ih, 10, () => c.image(sessionImg, ix, y, iw, ih));
    c.rrect(ix, y, iw, ih, 10, null, fixed.line, 1);
    return y + ih - top;
  }

  // ── Card body items (shared by A4 and phone) ──
  type BodyS = { body: number; lh: number; lab: number; pt: number; plh: number; call: number; clh: number };
  /** Intro lines then numbered steps (numbers start at 1). */
  function stepItems(intro: string[], steps: string[], w: number, s: BodyS, introColour: RGB = fixed.body): Item[] {
    const items: Item[] = [];
    const descLines = intro.flatMap(p => wrap(p, f.reg, s.body, w));
    descLines.forEach(l => items.push({ h: s.lh, draw: (c, x, t) => c.text(l, x, t + (s.lh - s.body) / 2, s.body, f.reg, introColour) }));
    const d = s.body * 1.6;
    steps.forEach((st, i) => {
      const lines = wrap(st, f.reg, s.body, w - d - 7);
      const top0 = i === 0 && descLines.length ? 4 : 0;
      items.push({
        h: top0 + lines.length * s.lh + 3,
        draw: (c, x, t) => {
          const y = t + top0;
          c.circle(x + d / 2, y + s.lh / 2, d / 2, th.s);
          c.textCenter(String(i + 1), x + d / 2, y + s.lh / 2 - s.body * 0.4, s.body * 0.82, f.head, th.onS);
          lines.forEach((l, k) => c.text(l, x + d + 7, y + k * s.lh + (s.lh - s.body) / 2, s.body, f.reg, fixed.body));
        },
      });
    });
    return items;
  }
  /** A small section label ("How to play", "How to set up"), as "Coaching points". */
  function headItem(text: string, s: BodyS, gap = 0): Item {
    return { h: s.lab + 8 + gap, draw: (c, x, t) => label(c, text, x, t + gap + 2, s.lab, th.pText, f) };
  }
  function bodyItems(b: Block, w: number, s: BodyS, videoInText: boolean, withDesc = true): Item[] {
    const items: Item[] = [];
    const { intro, steps } = withDesc ? splitSteps(b.desc) : { intro: [] as string[], steps: [] as string[] };
    const descLines = intro.flatMap(p => wrap(p, f.reg, s.body, w));
    // Ken 2026-12-13: games need their "How to play" heading (warm-up/cool-down text blocks don't).
    if (steps.length && (b.kind === "drill" || b.image)) items.push(headItem("How to play", s));
    descLines.forEach(l => items.push({ h: s.lh, draw: (c, x, t) => c.text(l, x, t + (s.lh - s.body) / 2, s.body, f.reg, fixed.body) }));
    // numbered steps: small circle with the number, text hanging beside it
    const d = s.body * 1.6;
    steps.forEach((st, i) => {
      const lines = wrap(st, f.reg, s.body, w - d - 7);
      const top0 = i === 0 && descLines.length ? 4 : 0;
      items.push({
        h: top0 + lines.length * s.lh + 3,
        draw: (c, x, t) => {
          const y = t + top0;
          c.circle(x + d / 2, y + s.lh / 2, d / 2, th.s);
          c.textCenter(String(i + 1), x + d / 2, y + s.lh / 2 - s.body * 0.4, s.body * 0.82, f.head, th.onS);
          lines.forEach((l, k) => c.text(l, x + d + 7, y + k * s.lh + (s.lh - s.body) / 2, s.body, f.reg, fixed.body));
        },
      });
    });
    const gap = descLines.length || steps.length ? 5 : 0;
    if (b.points.length) {
      items.push({ h: s.lab + 8 + gap, draw: (c, x, t) => label(c, "Coaching points", x, t + gap + 2, s.lab, th.pText, f) });
      for (const p of b.points) {
        const h = iconList(null, [p], 0, 0, w, f, s.pt, s.plh, th.p, "check", 2);
        items.push({ h, draw: (c, x, t) => iconList(c, [p], x, t, w, f, s.pt, s.plh, th.p, "check", 2, th.onP) });
      }
    }
    if (b.variation) {
      const ideas = splitIdeas(b.variation);
      if (ideas.length > 1) {
        const h = calloutList(null, "Make it harder", ideas, 0, 0, w, f, th, s.call, s.clh);
        items.push({ h: h + 7, draw: (c, x, t) => calloutList(c, "Make it harder", ideas, x, t + 7, w, f, th, s.call, s.clh) });
      } else {
        const one = ideas[0] ?? b.variation;
        const h = callout(null, "Make it harder:", one, 0, 0, w, f, th, s.call, s.clh);
        items.push({ h: h + 7, draw: (c, x, t) => callout(c, "Make it harder:", one, x, t + 7, w, f, th, s.call, s.clh) });
      }
    }
    if (b.video && videoInText) {
      const o = mobile
        ? { qr: 46, title: 11.5, sub: 9, boxed: true, subText: "Tap here, or scan from another phone" }
        : { qr: 40, title: 9, sub: 7.5, boxed: true, subText: "Scan with your phone camera, or tap here" };
      items.push({ h: o.qr + 16 + 10, draw: (c, x, t) => videoRow(c, b.video, x, t + 10, w, f, th, o) });
    }
    return items;
  }

  // ── A4 card: header row, diagram left, text right ──
  const A4S = { body: 9, lh: 13.5, lab: 7.5, pt: 9, plh: 13.5, call: 8.5, clh: 12.5 };
  const HEAD = 40;

  // Phase pictures in a row across the card, each with its label under it.
  function a4Phases(b: Block, inner: number) {
    const ph = b.phases!;
    const gap = 8, n = ph.length;
    const cw = (inner - gap * (n - 1)) / n;
    const ih = Math.min(...ph.map(p => cw * p.image.height / p.image.width), 230);
    return { gap, cw, ih, labH: 16 };
  }

  function a4Layout(b: Block, w: number) {
    const inner = w - 24;
    if (b.phases) {
      const P = a4Phases(b, inner);
      const items = bodyItems(b, inner, A4S, false);
      const vidH = b.video ? 48 : 0;
      const itemsH = items.reduce((a, it) => a + it.h, 0);
      return { picW: 0, imgW: 0, imgH: 0, txtW: inner, items, phased: P,
        h: HEAD + 10 + P.ih + P.labH + vidH + 6 + itemsH + 12 };
    }
    const picW = b.image ? inner * 0.46 : 0;
    const imgH = b.image ? Math.min(picW * b.image.height / b.image.width, 190) : 0;
    const imgW = b.image ? imgH * b.image.width / b.image.height : 0;
    const txtW = b.image ? inner - picW - 12 : inner;
    const items = bodyItems(b, txtW, A4S, !b.image);
    const vidH = b.image && b.video ? 8 + 40 : 0;
    const leftH = imgH + vidH;
    const rightH = items.reduce((a, it) => a + it.h, 0);
    return { picW, imgW, imgH, txtW, items, phased: null as ReturnType<typeof a4Phases> | null,
      h: HEAD + 10 + Math.max(leftH, rightH) + 12 };
  }

  function cardHeader(c: Canvas, b: Block, x: number, top: number, w: number) {
    c.rect(x, top, w, HEAD, fixed.head);
    c.line(x, top + HEAD, x + w, top + HEAD, fixed.line, 1);
    c.circle(x + 24, top + HEAD / 2, 12, b.colour);
    c.textCenter(b.badge, x + 24, top + HEAD / 2 - 5.5, 11, f.head, th.on(b.colour));
    const dur = b.dur ? `${b.dur} min` : "";
    const pw = dur ? pillW(dur, f, 8.5) : 0;
    const rng = range(b), rw = rng ? textW(rng, f.reg, 8.5) + 8 : 0;
    if (dur) drawPill(c, dur, x + w - 12 - pw, top + (HEAD - 17) / 2, 8.5, th.s, th.onS, f);
    if (rng) c.text(rng, x + w - 12 - pw - rw, top + (HEAD - 8.5) / 2, 8.5, f.reg, fixed.muted);
    const nw = w - 44 - 12 - pw - rw - 8;
    label(c, fitLine(b.label.toUpperCase(), f.bold, 7, 6, nw)[0], x + 44, top + 9, 7, fixed.muted, f);
    c.text(fitLine(b.name, f.head, 12.5, 10, nw)[0], x + 44, top + 19, 12.5, f.head, fixed.ink);
  }

  function drawA4Card(c: Canvas, b: Block, x: number, top: number, w: number, L: ReturnType<typeof a4Layout>) {
    c.clipped(x, top, w, L.h, 10, () => {
      c.rect(x, top, w, L.h, fixed.white);
      cardHeader(c, b, x, top, w);
    });
    c.rrect(x, top, w, L.h, 10, null, fixed.line, 1);
    const bt = top + HEAD + 10;
    if (b.phases && L.phased) {
      const P = L.phased;
      b.phases.forEach((p, i) => {
        const px = x + 12 + i * (P.cw + P.gap);
        const iw = Math.min(P.cw, P.ih * p.image.width / p.image.height);
        c.rect(px, bt, P.cw, P.ih, fixed.tint);
        c.clipped(px + (P.cw - iw) / 2, bt, iw, P.ih, 7, () => c.image(p.image, px + (P.cw - iw) / 2, bt, iw, P.ih));
        c.text(fitLine(p.label, f.bold, 8, 6.5, P.cw)[0], px, bt + P.ih + 4, 8, f.bold, fixed.ink);
      });
      let y = bt + P.ih + P.labH;
      if (b.video) {
        videoRow(c, b.video, x + 12, y, w - 24, f, th,
          { qr: 40, title: 8.5, sub: 7.5, boxed: false, subText: "Scan, or tap here in the PDF" });
        y += 48;
      }
      y += 6;
      for (const it of L.items) { it.draw(c, x + 12, y); y += it.h; }
      return;
    }
    if (b.image) {
      c.clipped(x + 12, bt, L.imgW, L.imgH, 7, () => c.image(b.image!, x + 12, bt, L.imgW, L.imgH));
      if (b.video) {
        videoRow(c, b.video, x + 12, bt + L.imgH + 8, L.picW, f, th,
          { qr: 40, title: 8.5, sub: 7.5, boxed: false, subText: "Scan, or tap here in the PDF" });
      }
    }
    let y = bt;
    const tx = x + 12 + (b.image ? L.picW + 12 : 0);
    for (const it of L.items) { it.draw(c, tx, y); y += it.h; }
  }

  // ── Phone card: coloured header band, full-width diagram, text below ──
  const PHS = { body: 11, lh: 16.5, lab: 8, pt: 11, plh: 16, call: 10.5, clh: 15 };

  function drawPhoneCard(c: Canvas, b: Block, x: number, top: number, w: number): number {
    const onC = th.on(b.colour);
    const nameLines = wrap(b.name, f.head, 18, w - 28 - 37).slice(0, 2);
    const bandH = 11 + 8.5 + 7 + Math.max(28, nameLines.length * 21) + 12;
    // Diagrams run the full card width; only very tall ones are capped (page height follows content).
    // Phases (Ken 2026-12-13): "Phase N" strip, its picture, then that phase's steps, then the next
    // phase; coaching points, make it harder and the video come after the last phase.
    const PSTRIP = 34, tw = w - 28;
    const picH = (im: PDFImage) => Math.min(w * im.height / im.width, w * 1.25);
    const pb = b.phases ? splitPhases(b.desc, b.phases.map(p => p.label)) : null;
    const tagged = pb ? pb.filter(q => q.tag) : [];
    const lead = pb ? pb.filter(q => !q.tag) : [];
    const interleave = !!b.phases && tagged.length === b.phases.length && pb!.indexOf(tagged[0]) === lead.length;
    // Segments: pictures (drawn inside the card clip) and text items, top to bottom.
    type Seg = { kind: "strip"; label: string; i: number } | { kind: "pic"; image: PDFImage; h: number } | { kind: "items"; items: Item[] } | { kind: "gap"; h: number };
    const segs: Seg[] = [];
    // "How to set up" lines (the game's set-up), as on the game card.
    const setupSeg = (): Seg[] => b.setup?.length
      ? [{ kind: "items", items: [headItem("How to set up", PHS), ...stepItems(b.setup.map(l => "• " + l), [], tw, PHS)] }, { kind: "gap", h: 10 }]
      : [];
    if (interleave) {
      const leadText = lead.flatMap(l => l.intro);
      segs.push({ kind: "gap", h: 12 }, ...setupSeg());
      if (leadText.length) segs.push({ kind: "items", items: stepItems(leadText, [], tw, PHS, fixed.muted) }, { kind: "gap", h: 10 });
      segs.push({ kind: "items", items: [headItem("How to play", PHS)] });
      b.phases!.forEach((p, i) => {
        const blk = tagged[i];
        segs.push({ kind: "strip", label: p.label, i }, { kind: "pic", image: p.image, h: picH(p.image) }, { kind: "gap", h: 12 });
        if (blk.sub) segs.push({ kind: "items", items: stepItems([blk.sub], [], tw, { ...PHS, body: PHS.body * 0.92 }, fixed.muted) }, { kind: "gap", h: 4 });
        segs.push({ kind: "items", items: stepItems(blk.intro, blk.steps, tw, PHS) }, { kind: "gap", h: 12 });
      });
      segs.push({ kind: "items", items: bodyItems(b, tw, PHS, true, false) });
    } else {
      if (b.phases) b.phases.forEach((p, i) => segs.push({ kind: "strip", label: p.label, i }, { kind: "pic", image: p.image, h: picH(p.image) }));
      else if (b.image) segs.push({ kind: "pic", image: b.image, h: picH(b.image) });
      segs.push({ kind: "gap", h: 12 }, ...setupSeg(), { kind: "items", items: bodyItems(b, tw, PHS, true) });
    }
    const segH = (s: Seg) => s.kind === "strip" ? PSTRIP : s.kind === "pic" || s.kind === "gap" ? s.h : s.items.reduce((a, it) => a + it.h, 0);
    const h = bandH + segs.reduce((a, s) => a + segH(s), 0) + 14;
    c.clipped(x, top, w, h, 14, () => {
      c.rect(x, top, w, h, fixed.white);
      c.rect(x, top, w, bandH, b.colour);
      let py = top + bandH;
      for (const s of segs) {
        if (s.kind === "strip") {
          // Phase pill + title, as on the A4 page (Ken 2026-12-13: keep the phase pills).
          const [tag, title] = phaseTag(s.label, s.i);
          const ps = 9, pH = ps * 2, pw2 = pillW(tag, f, ps), pt = py + (PSTRIP - pH) / 2;
          drawPill(c, tag, x + 14, pt, ps, th.p, th.onP, f);
          if (title) {
            const [t, sz] = fitLine(title, f.head, 12, 9, w - 28 - pw2 - 8);
            c.text(t, x + 14 + pw2 + 8, pt + (pH - sz) / 2, sz, f.head, fixed.ink);
          }
        } else if (s.kind === "pic") {
          const iw = s.h * s.image.width / s.image.height;
          if (iw < w - 1) c.rect(x, py, w, s.h, fixed.tint);
          c.image(s.image, x + (w - iw) / 2, py, iw, s.h);
        }
        py += segH(s);
      }
    });
    c.rrect(x, top, w, h, 14, null, fixed.line, 1);
    // band: label · times + pill, then badge + name
    const dur = b.dur ? `${b.dur} min` : "";
    const pw = dur ? pillW(dur, f, 9) : 0;
    if (dur) drawPill(c, dur, x + w - 14 - pw, top + 9, 9, fixed.white, onC === fixed.white ? b.colour : fixed.ink, f);
    const r1 = [b.label, range(b)].filter(Boolean).join(" · ").toUpperCase();
    label(c, fitLine(r1, f.bold, 8.5, 7, w - 28 - pw - 8)[0], x + 14, top + 13, 8.5, onC, f);
    const r2 = top + 11 + 8.5 + 7;
    const nameBlock = Math.max(28, nameLines.length * 21);
    c.circle(x + 14 + 14, r2 + nameBlock / 2, 14, onC);
    c.textCenter(b.badge, x + 28, r2 + nameBlock / 2 - 6.5, 13, f.head, b.colour);
    nameLines.forEach((l, i) => c.text(l, x + 14 + 37, r2 + (nameBlock - nameLines.length * 21) / 2 + i * 21 + 1.5, 18, f.head, onC));
    let y = top + bandH;
    for (const s of segs) {
      if (s.kind === "items") { let yy = y; for (const it of s.items) { it.draw(c, x + 14, yy); yy += it.h; } }
      y += segH(s);
    }
    return h;
  }

  // ── A4 drill page, game card style ──
  const G = { step: 9.5, slh: 14.25, pt: 9.5, plh: 13.8, lab: 7.5, h1: 23 };
  const A4BOTTOM = 841.89 - FOOT - 6;

  function drillHero(c: Canvas, b: Block): number {
    const padY = 18, crestW = 70, crestH = 80, badgeW = b.dur ? 56 : 0;
    const tx0 = M + (crest ? crestW + 16 : 0), tw = PW - M - tx0 - (badgeW ? badgeW + 14 : 0);
    const nameLines = wrap(b.name, f.head, G.h1, tw).slice(0, 2);
    const nameLH = G.h1 * 1.12;
    const textH = 8.5 + 6 + nameLines.length * nameLH;
    const h = Math.max(crest ? crestH : 0, textH) + padY * 2;
    c.rect(0, 0, PW, h, th.p);
    drawCrest(c, crest, M, (h - crestH) / 2, crestW, crestH);
    let y = (h - textH) / 2;
    const kick = [b.label, range(b), T(event.team_name || "")].filter(Boolean).join(" · ").toUpperCase();
    label(c, fitLine(kick, f.bold, 8.5, 7, tw)[0], tx0, y, 8.5, th.onP, f);
    y += 8.5 + 6;
    nameLines.forEach(l => { c.text(l, tx0, y + (nameLH - G.h1) / 2, G.h1, f.head, th.onP); y += nameLH; });
    if (badgeW) {
      const bh = 50, bt = (h - bh) / 2, bx = PW - M - badgeW;
      c.rrect(bx, bt, badgeW, bh, 11, fixed.white);
      c.textCenter(String(b.dur), bx + badgeW / 2, bt + 8, 22, f.head, th.pText);
      c.textCenter("MINS", bx + badgeW / 2, bt + 35, 7, f.bold, th.pText, 1);
    }
    return h + drawStripes(c, h, th, 6);
  }

  const gSteps = (c: Canvas | null, items: string[], x: number, top: number, w: number) => {
    let y = top;
    const d = G.step * 1.8;
    items.forEach((it, i) => {
      const lines = wrap(it, f.reg, G.step, w - d - 8);
      if (c) {
        c.circle(x + d / 2, y + G.slh / 2, d / 2, th.s);
        c.textCenter(String(i + 1), x + d / 2, y + G.slh / 2 - G.step * 0.42, G.step * 0.88, f.head, th.onS);
        lines.forEach((l, k) => c.text(l, x + d + 8, y + k * G.slh + (G.slh - G.step) / 2, G.step, f.reg, fixed.body));
      }
      y += lines.length * G.slh + 5;
    });
    return y - top;
  };
  const gText = (c: Canvas | null, t: string, x: number, top: number, w: number, color = fixed.body, size = G.step, lh = G.slh) => {
    const ls = wrap(t, f.reg, size, w);
    if (c) ls.forEach((l, k) => c.text(l, x, top + k * lh + (lh - size) / 2, size, f.reg, color));
    return ls.length * lh;
  };
  const PLAYH = 10 + 9 + 2 + 6;
  const gSection = (c: Canvas | null, title: string, items: string[], x: number, top: number, w: number) => {
    if (!items.length) return 0;
    const head = 10 + 9 + 2;
    if (c) sectionHead(c, title, x, top, w, f, 10);
    return head + gSteps(c, items, x, top + head, w);
  };
  const gBox = (c: Canvas | null, title: string, items: string[], x: number, top: number, w: number, bg: RGB, fg: RGB, dot: RGB, icon: "check" | "up", onDot: RGB) => {
    if (!items.length) return 0;
    const pad = 12;
    const listH = iconList(null, items, 0, 0, w - pad * 2, f, G.pt, G.plh, dot, icon, 3);
    const h = pad + G.lab + 8 + listH + pad - 3;
    if (c) {
      c.rrect(x, top, w, h, 11, bg);
      label(c, title, x + pad, top + pad, G.lab, fg, f);
      iconList(c, items, x + pad, top + pad + G.lab + 8, w - pad * 2, f, G.pt, G.plh, dot, icon, 3, onDot);
    }
    return h;
  };
  const gVideo = (c: Canvas | null, url: string, x: number, top: number, w: number) => {
    if (!url) return 0;
    const o = { qr: 54, title: 10.5, sub: 8.5, boxed: true, subText: w < 260 ? "Scan, or tap here" : "Scan with your phone camera, or tap here" };
    if (c) videoRow(c, url, x, top, w, f, th, o);
    return o.qr + 16;
  };
  const phaseTag = (text: string, i: number): [string, string] => {
    const m = /^(phase\s*\d+)\s*[:,\-–]?\s*(.*)$/i.exec(text);
    return m ? [m[1].replace(/\s+/g, " ").toUpperCase(), m[2]] : [`PHASE ${i + 1}`, text];
  };
  const gPhaseHead = (c: Canvas | null, text: string, i: number, x: number, top: number, w: number) => {
    const ps = 7.5, ts = 10.5, ph = ps * 2;
    const [tag, title] = phaseTag(text, i);
    const pw = pillW(tag, f, ps);
    if (c) {
      drawPill(c, tag, x, top, ps, th.p, th.onP, f);
      if (title) {
        const [t, sz] = fitLine(title, f.head, ts, ts - 2, w - pw - 8);
        c.text(t, x + pw + 8, top + (ph - sz) / 2, sz, f.head, fixed.ink);
      }
    }
    return ph;
  };
  /** "How to play" with phase headings, steps numbered from 1 in each phase. */
  const gPlay = (c: Canvas | null, raw: string, labels: string[], x: number, top: number, w: number) => {
    const blocksP = splitPhases(raw, labels);
    if (!blocksP) {
      const { intro, steps } = splitSteps(raw);
      if (!intro.length && !steps.length) return 0;
      const head = 10 + 9 + 2;
      if (c) sectionHead(c, "How to play", x, top, w, f, 10);
      let y = top + head;
      for (const t of intro) y += gText(c, t, x, y, w) + 5;
      return y - top + gSteps(c, steps, x, y, w);
    }
    const head = 10 + 9 + 2;
    if (c) sectionHead(c, "How to play", x, top, w, f, 10);
    let y = top + head;
    blocksP.forEach((pb, bi) => {
      if (pb.tag) {
        if (bi) y += 6;
        y += gPhaseHead(c, `${pb.tag}: ${pb.title}`, bi, x, y, w) + 4;
        if (pb.sub) y += gText(c, pb.sub, x, y, w, fixed.muted, G.step * 0.9, G.slh * 0.9);
        y += 5;
      }
      for (const t of pb.intro) y += gText(c, t, x, y, w) + 5;
      y += gSteps(c, pb.steps, x, y, w);
    });
    return y - top;
  };
  const harder = (b: Block) => (b.variation ? splitIdeas(b.variation) : []);

  /** One block on its own A4 page (more pages if it is very long). Returns y where it ended. */
  function a4Drill(c0: Canvas, b: Block): number {
    let c = c0;
    let y = drillHero(c, b) + 18;
    const bottom = A4BOTTOM;
    const setup = b.setup ?? [];
    const pts = b.points, vars = harder(b);
    const pics = b.phases ?? [];
    const img = pics.length ? null : b.image;
    const labels = pics.map(p => p.label);
    const pb = pics.length ? splitPhases(b.desc, labels) : null;
    const tagged = pb ? pb.filter(x => x.tag) : [];
    const lead = pb ? pb.filter(x => !x.tag) : [];
    const perPhase = pics.length >= 2 && tagged.length === pics.length && pb!.indexOf(tagged[0]) === lead.length;
    const newCont = () => { c = newPage(); y = drawContBand(c, th, f, b.name, contRight, M) + 18; };
    const boxesRow = (cc: Canvas | null, top: number, withVideo = true) => {
      // Coaching points | Make it harder side by side, video under the shorter one.
      const half = (CW - 16) / 2;
      const one = !pts.length || !vars.length;
      const wA = one ? CW : half, xB = one ? M : M + half + 16;
      const a = gBox(cc, "Coaching points", pts, M, top, wA, th.pTint, th.pText, th.p, "check", th.onP);
      const bTop = one && a ? top + a + 10 : top;
      const bh = gBox(cc, "Make it harder", vars, xB, bTop, one ? CW : half, th.sTint, th.sText, th.s, "up", th.onS);
      const leftEnd = top + a, rightEnd = bTop + bh;
      let end = Math.max(leftEnd, rightEnd);
      if (b.video && withVideo) {
        const vx = one ? M : (leftEnd <= rightEnd ? M : xB), vw = one ? CW : half;
        const vt = (one ? end : Math.min(leftEnd, rightEnd)) + (pts.length || vars.length ? 10 : 0);
        end = Math.max(end, vt + gVideo(cc, b.video, vx, vt, vw));
      }
      return end - top;
    };

    if (perPhase && pics.length > 3) {
      // Ken 2026-12-13: at most 3 pictures in a row on A4. Four phases go in two rows of two,
      // each phase's steps under its picture.
      const n = pics.length, per = Math.ceil(n / Math.ceil(n / 3));
      const gap = 14, colW = (CW - gap * (per - 1)) / per;
      const headH = gPhaseHead(null, "", 0, 0, 0, colW) + 8;
      const colText = (cc: Canvas | null, k: number, x: number, top: number) => {
        const blk = tagged[k];
        let yy = top;
        if (blk.sub) yy += gText(cc, blk.sub, x, yy, colW, fixed.muted, G.step * 0.9, G.slh * 0.9) + 4;
        for (const t of blk.intro) yy += gText(cc, t, x, yy, colW) + 5;
        yy += gSteps(cc, blk.steps, x, yy, colW);
        return yy - top;
      };
      for (const l of lead) for (const t of l.intro) y += gText(c, t, M, y, CW, fixed.muted) + 4;
      sectionHead(c, "How to play", M, y, CW, f, 10); y += PLAYH; // Ken 2026-12-13: the heading over the phases
      for (let r = 0; r < n; r += per) {
        const ks = Array.from({ length: Math.min(per, n - r) }, (_, j) => r + j);
        const tallest = Math.max(...ks.map(k => colW * pics[k].image.height / pics[k].image.width));
        const sc = Math.min(1, 190 / tallest);
        const textH = Math.max(...ks.map(k => colText(null, k, 0, 0)));
        const rowH = headH + tallest * sc + 12 + textH;
        if (y + rowH > bottom && r) newCont();
        ks.forEach((k, j) => {
          const x = M + j * (colW + gap), p = pics[k];
          const iw = colW * sc, ih = iw * p.image.height / p.image.width, ix = x + (colW - iw) / 2;
          gPhaseHead(c, p.label || `${tagged[k].tag}: ${tagged[k].title}`, k, x, y, colW);
          c.clipped(ix, y + headH, iw, ih, 10, () => c.image(p.image, ix, y + headH, iw, ih));
          c.rrect(ix, y + headH, iw, ih, 10, null, fixed.line, 1);
          colText(c, k, x, y + headH + tallest * sc + 12);
        });
        y += rowH + 18;
      }
      const setupH = gSection(null, "How to set up", setup, M, 0, CW);
      if (setupH) { if (y + setupH > bottom) newCont(); gSection(c, "How to set up", setup, M, y, CW); y += setupH + 16; }
      const boxH = boxesRow(null, 0);
      if (boxH) { if (y + boxH > bottom) newCont(); boxesRow(c, y); y += boxH + 12; }
      return y;
    }
    if (perPhase) {
      const gap = 14, n = pics.length, colW = (CW - gap * (n - 1)) / n;
      const headH = gPhaseHead(null, "", 0, 0, 0, colW) + 8;
      const colText = (cc: Canvas | null, k: number, x: number, top: number) => {
        const blk = tagged[k];
        let yy = top;
        if (blk.sub) yy += gText(cc, blk.sub, x, yy, colW, fixed.muted, G.step * 0.9, G.slh * 0.9) + 4;
        for (const t of blk.intro) yy += gText(cc, t, x, yy, colW) + 5;
        yy += gSteps(cc, blk.steps, x, yy, colW);
        return yy - top;
      };
      let leadH = PLAYH;
      for (const l of lead) for (const t of l.intro) leadH += gText(null, t, 0, 0, CW, fixed.muted) + 4;
      const textH = Math.max(...tagged.map((_, k) => colText(null, k, 0, 0)));
      const setupH = gSection(null, "How to set up", setup, 0, 0, CW);
      const tallest = Math.max(...pics.map(p => colW * p.image.height / p.image.width));
      // As on the Diagonal Delivery card: when phase 1 has the longest text, "How to set up"
      // sits under the other phases, beside phase 1's steps.
      const colH = tagged.map((_, k) => colText(null, k, 0, 0));
      const besideW = CW - colW - gap;
      const besideSetupH = setup.length ? gSection(null, "How to set up", setup, 0, 0, besideW) : 0;
      const otherH = Math.max(0, ...colH.slice(1));
      const beside = n >= 2 && setup.length > 0 && colH[0] > otherH + 24;
      const underH = beside ? Math.max(colH[0], otherH + 18 + besideSetupH) : textH + (setupH ? 18 + setupH : 0);
      // The video QR goes under phase 1's steps when there is room beside the set-up.
      const vidH = gVideo(null, b.video, 0, 0, colW);
      const vidUnder = beside && !!vidH && colH[0] + 14 + vidH <= underH;
      const boxH = boxesRow(null, 0, !vidUnder);
      // Everything on one page when the pictures can stay a good size; otherwise keep the
      // pictures big and let the points boxes go over to the next page.
      const room = bottom - y - leadH - headH - 12 - underH - 18 - (boxH ? boxH + 4 : 0);
      const room2 = bottom - y - leadH - headH - 12 - underH - 18;
      const sc = Math.min(1, (room >= Math.min(140, tallest * 0.55) ? room : Math.max(150, room2)) / tallest);
      for (const l of lead) for (const t of l.intro) y += gText(c, t, M, y, CW, fixed.muted) + 4;
      if (leadH > PLAYH) y += 4;
      sectionHead(c, "How to play", M, y, CW, f, 10); y += PLAYH; // Ken 2026-12-13: the heading over the phases
      const picTop = y;
      const tTop = picTop + headH + tallest * sc + 12;
      pics.forEach((p, k) => {
        const x = M + k * (colW + gap);
        const iw = colW * sc, ih = iw * p.image.height / p.image.width, ix = x + (colW - iw) / 2;
        gPhaseHead(c, p.label || `${tagged[k].tag}: ${tagged[k].title}`, k, x, picTop, colW);
        c.clipped(ix, picTop + headH, iw, ih, 10, () => c.image(p.image, ix, picTop + headH, iw, ih));
        c.rrect(ix, picTop + headH, iw, ih, 10, null, fixed.line, 1);
        colText(c, k, x, tTop);
      });
      if (beside) {
        gSection(c, "How to set up", setup, M + colW + gap, tTop + otherH + 18, besideW);
        if (vidUnder) gVideo(c, b.video, M, tTop + colH[0] + 14, colW);
        y = tTop + underH + 18;
      } else {
        y = tTop + textH + 18;
        if (setupH) {
          if (y + setupH > bottom) newCont();
          gSection(c, "How to set up", setup, M, y, CW); y += setupH + 16;
        }
      }
      if (boxH) { if (y + boxH > bottom) newCont(); boxesRow(c, y, !vidUnder); y += boxH + 12; }
      return y;
    }

    // Pictures on top (phases side by side, or the one diagram), then set-up and how to play
    // on the left and the boxes on the right, as on the game card.
    const lw = (CW - 16) * 0.545, rw = CW - lw - 16, rx = M + lw + 16;
    const leftH = () => { const a = gSection(null, "How to set up", setup, 0, 0, lw), p = gPlay(null, b.desc, labels, 0, 0, lw); return a + (a && p ? 12 : 0) + p; };
    const rightParts = [
      (cc: Canvas | null, t: number) => gBox(cc, "Coaching points", pts, rx, t, rw, th.pTint, th.pText, th.p, "check", th.onP),
      (cc: Canvas | null, t: number) => gBox(cc, "Make it harder", vars, rx, t, rw, th.sTint, th.sText, th.s, "up", th.onS),
      (cc: Canvas | null, t: number) => gVideo(cc, b.video, rx, t, rw),
    ];
    const rightH = () => rightParts.map(p => p(null, 0)).filter(Boolean).reduce((a, h, i) => a + h + (i ? 10 : 0), 0);
    const colsH = Math.max(leftH(), rightH());
    if (pics.length) {
      const gap = 14, colW = (CW - gap * (pics.length - 1)) / pics.length;
      const headH = gPhaseHead(null, "", 0, 0, 0, colW) + 8;
      const tallest = Math.max(...pics.map(p => colW * p.image.height / p.image.width));
      const sc = Math.min(1, Math.max(150, bottom - y - headH - colsH - 18) / tallest);
      pics.forEach((p, i) => {
        const x = M + i * (colW + gap);
        const iw = colW * sc, ih = iw * p.image.height / p.image.width, ix = x + (colW - iw) / 2;
        gPhaseHead(c, p.label, i, ix, y, iw);
        c.clipped(ix, y + headH, iw, ih, 10, () => c.image(p.image, ix, y + headH, iw, ih));
        c.rrect(ix, y + headH, iw, ih, 10, null, fixed.line, 1);
      });
      y += headH + tallest * sc + 18;
    } else if (img) {
      // One picture (Ken 2026-12-13: the side layout looked odd next to the phase pages).
      // Picture on the left at phase-tile size (wider when the picture is landscape), set-up and
      // the video beside it, then "How to play" across the page and the points boxes side by side.
      const land = img.width > img.height * 1.2;
      const gap = 16, pw = land ? (CW - gap) * 0.6 : (CW - gap) / 2, rx2 = M + pw + gap, rw2 = CW - pw - gap;
      const ph = Math.min(pw * img.height / img.width, 360), pw2 = ph * img.width / img.height;
      const sideH = (cc: Canvas | null, t: number) => {
        let yy = t;
        const a = gSection(cc, "How to set up", setup, rx2, yy, rw2); if (a) yy += a + 12;
        const v = gVideo(cc, b.video, rx2, yy, rw2); if (v) yy += v;
        return yy - t;
      };
      const vidBeside = !!b.video;
      const rowH = Math.max(ph, sideH(null, 0));
      c.clipped(M, y, pw2, ph, 12, () => c.image(img, M, y, pw2, ph));
      c.rrect(M, y, pw2, ph, 12, null, fixed.line, 1);
      sideH(c, y);
      y += rowH + 18;
      const playH = gPlay(null, b.desc, labels, M, 0, CW);
      if (playH) { if (y + playH > bottom) newCont(); gPlay(c, b.desc, labels, M, y, CW); y += playH + 18; }
      const boxH = boxesRow(null, 0, !vidBeside);
      if (boxH) { if (y + boxH > bottom) newCont(); boxesRow(c, y, !vidBeside); y += boxH + 12; }
      return y;
    }
    if (y + colsH <= bottom) {
      let ly = y;
      const a = gSection(c, "How to set up", setup, M, ly, lw); if (a) ly += a + 12;
      ly += gPlay(c, b.desc, labels, M, ly, lw);
      let ry = y;
      for (const p of rightParts) { const h = p(c, ry); if (h) ry += h + 10; }
      return Math.max(ly, ry) + 12;
    }
    // Long: one column flowing over pages.
    const flow: ((cc: Canvas | null, t: number) => number)[] = [
      (cc, t) => gSection(cc, "How to set up", setup, M, t, CW),
      (cc, t) => gPlay(cc, b.desc, labels, M, t, CW),
      (cc, t) => gBox(cc, "Coaching points", pts, M, t, CW, th.pTint, th.pText, th.p, "check", th.onP),
      (cc, t) => gBox(cc, "Make it harder", vars, M, t, CW, th.sTint, th.sText, th.s, "up", th.onS),
      (cc, t) => gVideo(cc, b.video, M, t, CW),
    ];
    for (const fn of flow) {
      const h = fn(null, 0);
      if (!h) continue;
      if (y + h > bottom) newCont();
      fn(c, y); y += h + 12;
    }
    return y;
  }


  // ── Line-up page (plan_json.lineup): title, each side's aim, the pitch with the
  // goalkeepers at each end and the outfield names (pairs of markers side by side
  // in rows when the sheet pairs them), then the notes. ──
  const hexRgb = (h: any): RGB | null => {
    const v = String(h ?? "").trim().replace("#", "");
    return /^[0-9a-f]{6}$/i.test(v) ? rgb(parseInt(v.slice(0, 2), 16) / 255, parseInt(v.slice(2, 4), 16) / 255, parseInt(v.slice(4, 6), 16) / 255) : null;
  };
  const LU = plan.lineup && Array.isArray(plan.lineup.teams) && plan.lineup.teams.length >= 1 ? plan.lineup : null;
  const sides = (LU?.teams ?? []).slice(0, 2).map((t, i) => ({
    name: T(t.name || (i ? "Side B" : "Side A")),
    colour: hexRgb(t.colour) ?? (i ? rgb(0.84, 0.16, 0.16) : rgb(0.08, 0.09, 0.11)),
    aim: T(t.aim || ""),
    gk: T(t.gk || ""),
    players: (Array.isArray(t.players) ? t.players : []).map((x: any) => T(String(x))).filter(Boolean),
  }));
  const luNotes = (Array.isArray(LU?.notes) ? LU!.notes as string[] : toPoints(String(LU?.notes ?? ""))).map(x => T(String(x))).filter(Boolean);

  function lineupPage(c: Canvas, top: number, fillTo: number | null): number {
    const s = mobile ? { h1: 18, sub: 9.5, aim: 9.5, name: 10, note: 9.5 } : { h1: 22, sub: 10.5, aim: 10.5, name: 11, note: 10.5 };
    let y = top;
    const crestW = crest ? (mobile ? 34 : 42) : 0;
    const cx = crest ? drawCrest(c, crest, M, y, crestW, crestW) : 0;
    const tx = M + (cx ? cx + 10 : 0), tw = PW - M - tx;
    const [h1, hs] = fitLine(T(LU?.title || "Match"), f.head, s.h1, 13, tw);
    c.text(h1, tx, y + 2, hs, f.head, th.pText);
    const sub = [teamLine, start?.date].filter(Boolean).join(" · ");
    c.text(fitLine(sub, f.reg, s.sub, 8, tw)[0], tx, y + 2 + hs + 5, s.sub, f.reg, fixed.muted);
    y += Math.max(crestW, hs + 5 + s.sub + 4) + 12;
    for (const sd of sides) {
      if (!sd.aim) continue;
      const lines = wrap(`${sd.name}: ${sd.aim}`, f.reg, s.aim, CW - 18);
      c.circle(M + 5, y + s.aim * 0.55, 5, sd.colour);
      lines.forEach((l, k) => c.text(l, M + 16, y + k * (s.aim + 4), s.aim, f.reg, fixed.ink));
      y += lines.length * (s.aim + 4) + 5;
    }
    y += 6;

    // Rows of outfield names, three to a row.
    const [A, B] = [sides[0]?.players ?? [], sides[1]?.players ?? []];
    const cols = 3;
    type Cell = { name: string; colour: RGB };
    // Rows in groups: a pair of markers (one row per side) stays close together.
    const groups: Cell[][][] = [];
    if (LU?.pairs !== false && sides.length === 2) {
      for (let i = 0; i < Math.max(A.length, B.length); i += cols) {
        groups.push([A.slice(i, i + cols).map(name => ({ name, colour: sides[0].colour })),
          B.slice(i, i + cols).map(name => ({ name, colour: sides[1].colour }))].filter(r => r.length));
      }
    } else {
      for (const sd of sides) {
        for (let i = 0; i < sd.players.length; i += cols) groups.push([sd.players.slice(i, i + cols).map(name => ({ name, colour: sd.colour }))]);
      }
    }
    const PILL = mobile ? 22 : 24, IN = 5, GG = mobile ? 18 : 22;
    const gkH = 44, pad = 16;
    const hasGk = sides.some(sd => sd.gk);
    const groupH = (g: Cell[][]) => g.length * PILL + (g.length - 1) * IN;
    const groupsH = groups.reduce((a, g) => a + groupH(g), 0);
    const natural = pad * 2 + (hasGk ? gkH * 2 + 14 : 0) + groupsH + Math.max(0, groups.length - 1) * GG;
    const notesH = luNotes.reduce((a, n) => a + wrap(n, f.reg, s.note, CW).length * (s.note + 4) + 3, 0);
    const pitchH = fillTo ? Math.max(natural, fillTo - y - (notesH ? notesH + 14 : 0)) : natural;
    const green = rgb(0.18, 0.49, 0.2), lineC = rgb(1, 1, 1);
    c.rrect(M, y, CW, pitchH, 10, green);
    // markings: outline, halfway, small boxes at each end
    const ix = M + 8, iw = CW - 16, it = y + 8, ih = pitchH - 16;
    c.rrect(ix, it, iw, ih, 3, null, lineC, 1.2);
    const bw = iw * 0.34;
    c.rrect(M + CW / 2 - bw / 2, it, bw, 30, 0, null, lineC, 1);
    c.rrect(M + CW / 2 - bw / 2, it + ih - 30, bw, 30, 0, null, lineC, 1);

    const pill = (cell: Cell, cxm: number, ctop: number, maxW: number) => {
      const [nm, ns] = fitLine(cell.name, f.bold, s.name, 7.5, maxW - 30);
      const w = Math.min(maxW, textW(nm, f.bold, ns) + 34);
      const x = cxm - w / 2;
      c.rrect(x, ctop, w, PILL, PILL / 2, fixed.white, cell.colour, 1.6);
      c.circle(x + PILL / 2, ctop + PILL / 2, PILL / 2 - 5, cell.colour);
      c.text(nm, x + PILL - 1, ctop + (PILL - ns) / 2 + 1, ns, f.bold, fixed.ink);
    };
    const gkLine = (sd: typeof sides[number], ctop: number) => {
      if (sd?.gk) pill({ name: `${sd.gk} (GK)`, colour: sd.colour }, M + CW / 2, ctop, CW * 0.6);
    };
    if (hasGk) gkLine(sides[0], y + 8 + (30 - PILL) / 2 + 3);
    if (hasGk && sides[1]) gkLine(sides[1], y + pitchH - 8 - 30 + (30 - PILL) / 2 - 3);
    const bandTop = y + pad + (hasGk ? gkH + 7 : 0);
    const bandH = pitchH - 2 * pad - (hasGk ? 2 * gkH + 14 : 0);
    const gap = groups.length > 1 ? Math.min((bandH - groupsH) / (groups.length - 1), PILL * 3) : 0;
    const block = groupsH + gap * Math.max(0, groups.length - 1);
    let ry = bandTop + (bandH - block) / 2;
    const colW = (iw - 12) / cols;
    for (const g of groups) {
      for (const row of g) {
        row.forEach((cell, k) => {
          const cxm = row.length === cols ? ix + 6 + colW * (k + 0.5) : M + CW / 2 + (k - (row.length - 1) / 2) * colW;
          pill(cell, cxm, ry, colW - 6);
        });
        ry += PILL + IN;
      }
      ry += gap - IN;
    }
    y += pitchH + 12;
    for (const n of luNotes) {
      for (const l of wrap(n, f.reg, s.note, CW)) { c.text(l, M, y, s.note, f.reg, fixed.ink); y += s.note + 4; }
      y += 3;
    }
    return y;
  }

  // ── Compose ──
  if (!mobile) {
    // Page 1: overview
    let c = newPage();
    let y = hero(c) + 16;
    const ch = chips(c, y); if (ch) y += ch + 14;
    const fo = focus(c, y); if (fo) y += fo + 16;
    const tl = timeline(c, y); if (tl) y += tl + 16;
    const bottom = PH - FOOT - 6;
    const leftW = sessionImg ? (CW - 16) * 0.56 : CW;
    const rightX = M + leftW + 16, rightW = CW - leftW - 16;
    const colTop = y;
    // run sheet, spilling onto a continuation page if a plan is very long
    let ly = y + sectionHead(c, "Run sheet", M, y, leftW, f);
    for (const b of blocks) {
      if (ly + runRowH(b) > bottom) { c = newPage(); ly = drawContBand(c, th, f, T(contLeft), contRight, M) + 18; }
      ly += runSheet(c, M, ly, leftW, [b], false);
    }
    const nh = stationNote(null, M, 0, leftW);
    if (nh) {
      if (ly + 10 + nh > bottom) { c = newPage(); ly = drawContBand(c, th, f, T(contLeft), contRight, M) + 8; }
      stationNote(c, M, ly + 10, leftW); ly += 10 + nh;
    }
    if (sessionImg) pitchLayout(pages[0], rightX, colTop, rightW, bottom - colTop);

    // Blocks with a picture get a page each, laid out like the A4 game card (Ken 2026-12-13:
    // "follow this formatting", the Diagonal Delivery card): hero band, phase pictures side by
    // side with each phase's steps under its picture, set-up, then the points boxes. Blocks with
    // no picture (pre-session, a plain warm up) stay small cards packed onto the pages.
    // Small cards before the first drill (pre-session, a plain warm up) can sit under the
    // run sheet when the overview page has room.
    c = pages[pages.length - 1];
    let cardTop = sessionImg ? 0 : ly + 18;
    y = sessionImg ? bottom + 1 : ly + 18;
    for (const b of blocks) {
      if (b.image || b.phases) {
        c = newPage();
        y = a4Drill(c, b);
        c = pages[pages.length - 1];
        cardTop = 0;
        continue;
      }
      const L = a4Layout(b, CW);
      if (y + L.h > bottom) {
        c = newPage(); y = drawContBand(c, th, f, T(contLeft), contRight, M) + 18; cardTop = y;
      }
      if (L.h > bottom - cardTop && y === cardTop) {
        for (const it of bodyItems(b, CW, A4S, true)) {
          if (y + it.h > bottom) { c = newPage(); y = drawContBand(c, th, f, T(contLeft), contRight, M) + 18; }
          it.draw(c, M, y); y += it.h;
        }
        y += 14;
        continue;
      }
      drawA4Card(c, b, M, y, CW, L);
      y += L.h + 12;
    }
    if (LU && sides.length) {
      c = newPage();
      const top = drawContBand(c, th, f, T(contLeft), contRight, M) + 16;
      lineupPage(c, top, PH - FOOT - 8);
    }
  } else {
    // Page 1: overview, sized to content
    fitted(c => {
      let y = hero(c) + 14;
      const ch = chips(c, y); if (ch) y += ch + 14;
      const fo = focus(c, y); if (fo) y += fo + 16;
      const tl = timeline(c, y); if (tl) y += tl + 16;
      y += runSheet(c, M, y, CW, blocks, true);
      return y + 6;
    });
    // Page 2: pitch layout + station note
    if (sessionImg || isStations) {
      fitted(c => {
        let y = drawContBand(c, th, f, T(contLeft), contRight, M) + 14;
        if (sessionImg) y += pitchLayout(c, M, y, CW, 640) + 10;
        if (isStations) y += stationNote(c, M, y, CW);
        return y + 8;
      });
    }
    // One card per page
    for (const b of blocks) {
      fitted(c => {
        const y = drawContBand(c, th, f, T(contLeft), contRight, M) + 14;
        return y + drawPhoneCard(c, b, M, y, CW) + 8;
      });
    }
    if (LU && sides.length) {
      fitted(c => lineupPage(c, drawContBand(c, th, f, T(contLeft), contRight, M) + 14, null) + 6);
    }
  }

  drawFooters(doc, pages, th, f, T(club.club_name), footSub, M);
  return doc.save();
}
