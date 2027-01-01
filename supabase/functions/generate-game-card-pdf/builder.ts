// deno-lint-ignore-file no-explicit-any
// Game card PDF: one page per game. Hero with the game name and tags, a big diagram,
// numbered set-up / how-to-play steps, teaching points and variations, video QR.
// Phone ("mobile") pages stack everything in one column and are sized to their content.
// A game with two or more pictures in games.game_images (a drill with phases) shows them
// all, each under its label: side by side on A4, stacked on the phone.
import type { Fonts, Theme, ClubData } from "../_shared/pdf-kit.ts";
import {
  PDFDocument, Canvas, makeTheme, loadFonts, embedImage, clean, fixed, wrap, fitLine,
  drawCrest, drawStripes, drawFooters, drawContBand, label, sectionHead, videoRow, iconList, toPoints, splitIdeas, splitPhases, textW,
  drawPill, pillW, brandAnimUrl,
} from "../_shared/pdf-kit.ts";

export type { ClubData };

export interface GameData {
  game_name: string;
  game_setup: string | null;
  game_how_to_play: string | null;
  game_variations: string | null;
  game_teaching_points: string | null;
  game_image: string | null;
  game_details_image: string | null;
  game_video: string | null;
  game_code?: string[] | null;
  game_age?: string[] | null;
  game_skill?: string[] | null;
  game_type?: string[] | null;
  /** Extra pictures, one per phase: [{ url, label }] (games.game_images). */
  game_images?: { url?: string | null; label?: string | null }[] | null;
}

/** The pictures of a game with phases (two to four), else none: the card then uses the one diagram. */
export function phasePictures(g: GameData): { url: string; label: string }[] {
  const list = Array.isArray(g.game_images) ? g.game_images : [];
  const out = list
    .filter((p) => p && typeof p.url === "string" && p.url.trim())
    .map((p) => ({ url: String(p.url).trim(), label: String(p.label ?? "").trim() }))
    .slice(0, 4);
  return out.length >= 2 ? out : [];
}

/** "Phase 2: Add defenders" -> ["PHASE 2", "Add defenders"]; any other label gets its number. */
export function phaseLabel(labelText: string, i: number): [string, string] {
  const m = /^(phase\s*\d+)\s*[:,\-–]?\s*(.*)$/i.exec(labelText);
  return m ? [m[1].replace(/\s+/g, " ").toUpperCase(), m[2]] : [String(i + 1), labelText];
}

export async function buildPdf(games: GameData[], club: ClubData, isMobile = false): Promise<Uint8Array> {
  const th: Theme = makeTheme(club);
  const doc = await PDFDocument.create();
  const f: Fonts = await loadFonts(doc);
  const T = (s: any) => clean(s, f);
  const crest = await embedImage(doc, club.crest);

  const PW = isMobile ? 390 : 595.28;
  const PH = isMobile ? 780 : 841.89;
  const M = isMobile ? 14 : 28;
  const CW = PW - 2 * M;
  const FOOT = 40;
  const pages: Canvas[] = [];
  const newPage = (h = PH) => { const c = new Canvas(doc, doc.addPage([PW, h]), PW, h, f); pages.push(c); return c; };

  // Text sizes
  const S = isMobile
    ? { step: 11, slh: 16, pt: 11, plh: 16, lab: 8, h1: 21 }
    : { step: 9.5, slh: 14.25, pt: 9.5, plh: 13.8, lab: 7.5, h1: 23 };

  // Hero: crest, "GAME CARD · CLUB" and the game name. Game attributes stay
  // off the header (Ken, 2026-10-15) so it reads cleanly.
  function hero(c: Canvas, g: GameData): number {
    const padY = isMobile ? 16 : 18, crestW = isMobile ? 58 : 70, crestH = isMobile ? 66 : 80;
    const tx0 = M + (crest ? crestW + 16 : 0), tw = PW - M - tx0;
    const nameLines = wrap(T(g.game_name || "Game"), f.head, S.h1, tw).slice(0, 2);
    const nameLH = S.h1 * 1.12;
    const textH = 8.5 + 6 + nameLines.length * nameLH;
    const h = Math.max(crest ? crestH : 0, textH) + padY * 2;
    c.rect(0, 0, PW, h, th.p);
    drawCrest(c, crest, M, (h - crestH) / 2, crestW, crestH);
    let y = (h - textH) / 2;
    label(c, fitLine(`GAME CARD · ${T(club.club_name).toUpperCase()}`, f.bold, 8.5, 7, tw)[0], tx0, y, 8.5, th.onP, f);
    y += 8.5 + 6;
    nameLines.forEach(l => { c.text(l, tx0, y + (nameLH - S.h1) / 2, S.h1, f.head, th.onP); y += nameLH; });
    return h + drawStripes(c, h, th, 6);
  }

  // Measurable column pieces. Each returns height; draws only when c is given.
  const steps = (c: Canvas | null, items: string[], x: number, top: number, w: number, from = 1) => {
    let y = top;
    const d = S.step * 1.8;
    items.forEach((it, i) => {
      const lines = wrap(it, f.reg, S.step, w - d - 8);
      if (c) {
        c.circle(x + d / 2, y + S.slh / 2, d / 2, th.s);
        c.textCenter(String(i + from), x + d / 2, y + S.slh / 2 - S.step * 0.42, S.step * 0.88, f.head, th.onS);
        lines.forEach((l, k) => c.text(l, x + d + 8, y + k * S.slh + (S.slh - S.step) / 2, S.step, f.reg, fixed.body));
      }
      y += lines.length * S.slh + 5;
    });
    return y - top;
  };
  const section = (c: Canvas | null, title: string, items: string[], x: number, top: number, w: number) => {
    if (!items.length) return 0;
    const head = (isMobile ? 11 : 10) + 9 + 2;
    if (c) sectionHead(c, title, x, top, w, f, isMobile ? 11 : 10);
    return head + steps(c, items, x, top + head, w);
  };
  const box = (c: Canvas | null, title: string, items: string[], x: number, top: number, w: number, bg: any, fg: any, dot: any, icon: "check" | "up", onDot: any) => {
    if (!items.length) return 0;
    const pad = 12;
    const listH = iconList(null, items, 0, 0, w - pad * 2, f, S.pt, S.plh, dot, icon, 3);
    const h = pad + S.lab + 8 + listH + pad - 3;
    if (c) {
      c.rrect(x, top, w, h, 11, bg);
      label(c, title, x + pad, top + pad, S.lab, fg, f);
      iconList(c, items, x + pad, top + pad + S.lab + 8, w - pad * 2, f, S.pt, S.plh, dot, icon, 3, onDot);
    }
    return h;
  };
  const video = (c: Canvas | null, url: string, x: number, top: number, w: number) => {
    if (!url) return 0;
    const o = isMobile
      ? { qr: 50, title: 12, sub: 9, boxed: true, subText: "Tap here, or scan from another phone" }
      : { qr: 54, title: 10.5, sub: 8.5, boxed: true, subText: "Scan with your phone camera, or tap here" };
    if (c) videoRow(c, url, x, top, w, f, th, o);
    return o.qr + 16;
  };

  // "PHASE 1" pill with the picture's title beside it. Returns its height.
  const phaseHead = (c: Canvas | null, text: string, i: number, x: number, top: number, w: number) => {
    const ps = isMobile ? 8.5 : 7.5, ts = isMobile ? 13 : 10.5, ph = ps * 2;
    const [tag, title] = phaseLabel(T(text), i);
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

  // "How to play" with phase headings (Ken, 2026-12-11): pill + title, grey timing note,
  // then that phase's text and steps; numbers start again at 1 in each phase.
  const playSection = (raw: string, labels: string[]) => {
    const play = toPoints(raw);
    const blocks = splitPhases(raw, labels);
    return (c: Canvas | null, x: number, top: number, w: number) => {
      if (!blocks) return section(c, "How to play", play, x, top, w);
      const hs = isMobile ? 11 : 10, head = hs + 9 + 2;
      if (c) sectionHead(c, "How to play", x, top, w, f, hs);
      let y = top + head;
      const subS = S.step * 0.9, subLH = S.slh * 0.9;
      blocks.forEach((b, bi) => {
        if (b.tag) {
          if (bi) y += 6;
          y += phaseHead(c, `${b.tag}: ${b.title}`, bi, x, y, w) + 4;
          if (b.sub) {
            const ls = wrap(b.sub, f.reg, subS, w);
            if (c) ls.forEach((l, k) => c.text(l, x, y + k * subLH + (subLH - subS) / 2, subS, f.reg, fixed.muted));
            y += ls.length * subLH;
          }
          y += 5;
        }
        for (const t of b.intro) {
          const ls = wrap(t, f.reg, S.step, w);
          if (c) ls.forEach((l, k) => c.text(l, x, y + k * S.slh + (S.slh - S.step) / 2, S.step, f.reg, fixed.body));
          y += ls.length * S.slh + 5;
        }
        y += steps(c, b.steps, x, y, w);
      });
      return y - top;
    };
  };

  // Fetch every diagram at once rather than one game at a time.
  const phases = games.map(phasePictures);
  const images = await Promise.all(games.map((g, i) => phases[i].length ? null : embedImage(doc, g.game_image || g.game_details_image)));
  const phaseImages = await Promise.all(phases.map((ps) => Promise.all(ps.map((p) => embedImage(doc, p.url)))));

  for (const [gi, g] of games.entries()) {
    const img = images[gi];
    // Pictures that loaded, with their labels (a drill with phases).
    const pics = phases[gi].map((p, i) => ({ label: p.label, img: phaseImages[gi][i] })).filter((p) => p.img) as { label: string; img: NonNullable<typeof img> }[];
    const setup = toPoints(T(g.game_setup)), playSec = playSection(T(g.game_how_to_play), (g.game_images ?? []).map((p) => T(p?.label ?? "")));
    const tps = toPoints(T(g.game_teaching_points)), vars = splitIdeas(T(g.game_variations));
    const vid = brandAnimUrl(g.game_video || "", club);
    const contLeft = T(g.game_name || "Game card");

    if (isMobile) {
      // One tall page per game, sized to content.
      const draw = (c: Canvas) => {
        let y = hero(c, g) + 14;
        // Set-up first, then the picture, then how to play (Ken 2027-01-01, as on the app's game page).
        { const h = section(c, "How to set up", setup, M, y, CW); if (h) y += h + 14; }
        if (img) {
          const iw = CW, ih = Math.min(iw * img.height / img.width, 420), w2 = ih * img.width / img.height;
          c.clipped(M + (CW - w2) / 2, y, w2, ih, 12, () => c.image(img, M + (CW - w2) / 2, y, w2, ih));
          y += ih + 16;
        }
        pics.forEach((p, i) => {
          y += phaseHead(c, p.label, i, M, y, CW) + 8;
          const ih = Math.min(CW * p.img.height / p.img.width, 430), w2 = ih * p.img.width / p.img.height;
          c.clipped(M + (CW - w2) / 2, y, w2, ih, 12, () => c.image(p.img, M + (CW - w2) / 2, y, w2, ih));
          y += ih + 16;
        });
        const parts: [number, (cc: Canvas | null, t: number) => number][] = [
          [0, (cc, t) => playSec(cc, M, t, CW)],
          [0, (cc, t) => box(cc, "Teaching points", tps, M, t, CW, th.pTint, th.pText, th.p, "check", th.onP)],
          [0, (cc, t) => box(cc, "Variations", vars, M, t, CW, th.sTint, th.sText, th.s, "up", th.onS)],
          [0, (cc, t) => video(cc, vid, M, t, CW)],
        ];
        for (const [, fn] of parts) { const h = fn(c, y); if (h) y += h + 12; }
        return y;
      };
      const used = draw(Canvas.dry(doc, PW, f));
      draw(newPage(Math.ceil(used + FOOT)));
      continue;
    }

    // ── A4 ──
    let c = newPage();
    let y = hero(c, g) + 18;
    const bottom = PH - FOOT - 6;
    const lw = (CW - 16) * 0.545, rw = CW - lw - 16, rx = M + lw + 16;
    const leftH = () => { const a = section(null, "How to set up", setup, 0, 0, lw), b = playSec(null, 0, 0, lw); return a + (a && b ? 12 : 0) + b; };
    const rightParts = [
      (cc: Canvas | null, t: number) => box(cc, "Teaching points", tps, rx, t, rw, th.pTint, th.pText, th.p, "check", th.onP),
      (cc: Canvas | null, t: number) => box(cc, "Variations", vars, rx, t, rw, th.sTint, th.sText, th.s, "up", th.onS),
      (cc: Canvas | null, t: number) => video(cc, vid, rx, t, rw),
    ];
    const rightH = () => rightParts.map(p => p(null, 0)).filter(Boolean).reduce((a, h, i) => a + h + (i ? 10 : 0), 0);
    const colsH = Math.max(leftH(), rightH());

    // Long game: diagram on the left with teaching points and variations under
    // it, set up and play steps down the right. Used when that fits one page
    // and the normal layout would squeeze the diagram or spill over.
    const sw = (CW - 16) * 0.42, sx2 = M + sw + 16, sw2 = CW - sw - 16;
    const sideLeft = (cc: Canvas | null, t: number) => {
      let yy = t;
      if (img) {
        const sc = Math.min(sw / img.width, 300 / img.height);
        const iw = img.width * sc, ih = img.height * sc;
        if (cc) { cc.clipped(M, yy, iw, ih, 12, () => cc.image(img, M, yy, iw, ih)); cc.rrect(M, yy, iw, ih, 12, null, fixed.line, 1); }
        yy += ih + 14;
      }
      for (const p of [
        (k: Canvas | null, tt: number) => box(k, "Teaching points", tps, M, tt, sw, th.pTint, th.pText, th.p, "check", th.onP),
        (k: Canvas | null, tt: number) => box(k, "Variations", vars, M, tt, sw, th.sTint, th.sText, th.s, "up", th.onS),
        (k: Canvas | null, tt: number) => video(k, vid, M, tt, sw),
      ]) { const h = p(cc, yy); if (h) yy += h + 10; }
      return yy - t;
    };
    const sideRight = (cc: Canvas | null, t: number) => {
      const a = section(cc, "How to set up", setup, sx2, t, sw2);
      return a + (a ? 12 : 0) + playSec(cc, sx2, t + a + (a ? 12 : 0), sw2);
    };
    // Phases side by side, as large as the page allows while the text still fits under them.
    const gap = 14, colW = pics.length ? (CW - gap * (pics.length - 1)) / pics.length : 0;
    const headH = phaseHead(null, "", 0, 0, 0, colW) + 8;
    const tallest = Math.max(0, ...pics.map((p) => colW * p.img.height / p.img.width));
    const picScale = tallest ? Math.min(1, Math.max(150, bottom - y - headH - colsH - 18) / tallest) : 1;
    if (pics.length) {
      pics.forEach((p, i) => {
        const x = M + i * (colW + gap);
        const iw = colW * picScale, ih = iw * p.img.height / p.img.width, ix = x + (colW - iw) / 2;
        phaseHead(c, p.label, i, ix, y, iw);
        c.clipped(ix, y + headH, iw, ih, 10, () => c.image(p.img, ix, y + headH, iw, ih));
        c.rrect(ix, y + headH, iw, ih, 10, null, fixed.line, 1);
      });
      y += headH + tallest * picScale + 18;
    }

    const normalImgH = img ? Math.min(CW / img.width, Math.max(190, Math.min(img.width >= img.height ? 330 : 400, bottom - y - colsH - 18)) / img.height) * img.height : 0;
    const normalFits = y + (img ? normalImgH + 18 : 0) + colsH <= bottom;
    const squeezed = !!img && normalImgH * img.width / img.height < sw; // side layout shows it bigger
    if ((!normalFits || squeezed) && y + Math.max(sideLeft(null, 0), sideRight(null, 0)) <= bottom) {
      sideLeft(c, y); sideRight(c, y);
      continue;
    }

    if (img) {
      // Diagram as large as possible while leaving room for the columns (minimum 190pt tall).
      const room = bottom - y - colsH - 18;
      const maxH = Math.max(190, Math.min(img.width >= img.height ? 330 : 400, room));
      const sc = Math.min(CW / img.width, maxH / img.height);
      const iw = img.width * sc, ih = img.height * sc, ix = M + (CW - iw) / 2;
      c.clipped(ix, y, iw, ih, 12, () => c.image(img, ix, y, iw, ih));
      c.rrect(ix, y, iw, ih, 12, null, fixed.line, 1);
      y += ih + 18;
    }

    if (y + colsH <= bottom) {
      // Two columns side by side
      let ly = y;
      const a = section(c, "How to set up", setup, M, ly, lw); if (a) ly += a + 12;
      playSec(c, M, ly, lw);
      let ry = y;
      for (const p of rightParts) { const h = p(c, ry); if (h) ry += h + 10; }
    } else {
      // Long game: single column flowing over pages
      const flow: ((cc: Canvas | null, t: number) => number)[] = [
        (cc, t) => section(cc, "How to set up", setup, M, t, CW),
        (cc, t) => playSec(cc, M, t, CW),
        (cc, t) => box(cc, "Teaching points", tps, M, t, CW, th.pTint, th.pText, th.p, "check", th.onP),
        (cc, t) => box(cc, "Variations", vars, M, t, CW, th.sTint, th.sText, th.s, "up", th.onS),
        (cc, t) => video(cc, vid, M, t, CW),
      ];
      for (const fn of flow) {
        const h = fn(null, 0);
        if (!h) continue;
        if (y + h > bottom) { c = newPage(); y = drawContBand(c, th, f, contLeft, "", M) + 18; }
        fn(c, y); y += h + 12;
      }
    }
  }

  drawFooters(doc, pages, th, f, T(club.club_name), games.length === 1 ? "Game card" : `${games.length} game cards`, M);
  return doc.save();
}

