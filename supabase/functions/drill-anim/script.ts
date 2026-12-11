// deno-lint-ignore-file no-explicit-any
// Choreography script for animated drills: the prompt, the JSON schema Fable answers in, and the
// code check run on its answer. The player is website/drills/anim.js (same format, see its header).

const PT = { type: "object", properties: { x: { type: "number" }, y: { type: "number" } }, required: ["x", "y"], additionalProperties: false };

const SCENE = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          kind: { type: "string", enum: ["cone", "goalposts", "wall", "zone"] },
          x: { type: "number" }, y: { type: "number" }, w: { type: "number" }, h: { type: "number" },
        },
        required: ["kind", "x", "y", "w", "h"], additionalProperties: false,
      },
    },
    lines: {
      type: "array",
      items: {
        type: "object",
        properties: { kind: { type: "string", enum: ["pitch_line", "pitch_arc", "dotted_line"] }, points: { type: "array", items: PT } },
        required: ["kind", "points"], additionalProperties: false,
      },
    },
  },
  required: ["items", "lines"], additionalProperties: false,
};

export const ANIM_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    sub: { type: "string" },
    phases: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          sub: { type: "string" },
          scene: SCENE,
          steps: { type: "array", items: { type: "string" } },
          actors: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                kind: { type: "string", enum: ["player", "defender", "keeper", "coach"] },
                label: { type: "string" },
                team: { type: "string", enum: ["home", "away"] },
                x: { type: "number" }, y: { type: "number" },
              },
              required: ["id", "kind", "label", "team", "x", "y"], additionalProperties: false,
            },
          },
          balls: {
            type: "array",
            items: {
              type: "object",
              properties: { id: { type: "string" }, holder: { type: "string" }, x: { type: "number" }, y: { type: "number" } },
              required: ["id", "holder", "x", "y"], additionalProperties: false,
            },
          },
          events: {
            type: "array",
            items: {
              type: "object",
              properties: {
                type: { type: "string", enum: ["move", "pass", "pickup", "step", "note", "flash"] },
                actor: { type: "string" }, ball: { type: "string" }, from: { type: "string" }, to: { type: "string" },
                t0: { type: "number" }, t1: { type: "number" }, t: { type: "number" },
                path: { type: "array", items: PT },
                at: PT,
                label: { type: "string" },
                kind: { type: "string", enum: ["pass", "shot", "none"] },
                lofted: { type: "boolean" },
                i: { type: "integer" },
                text: { type: "string" },
              },
              required: ["type", "actor", "ball", "from", "to", "t0", "t1", "t", "path", "at", "label", "kind", "lofted", "i", "text"],
              additionalProperties: false,
            },
          },
        },
        required: ["label", "sub", "scene", "steps", "actors", "balls", "events"], additionalProperties: false,
      },
    },
  },
  required: ["title", "sub", "phases"], additionalProperties: false,
};

export const ANIM_PROMPT = (sport: string) => `You are choreographing an animated coaching clip of a ${sport} drill, like the animated pitch drills coaches share on social media. You get the drill's drawing (one picture per phase when there are several) and its written setup and How to Play. Read both: the drawing gives positions and the arrows (solid = run, dashed = pass, thick = shot); the text gives the order, who passes to whom, the rotation (follow your pass, back of the queue, swap roles), defenders, keepers and anything not drawn. Where they disagree, follow the text for what happens and the drawing for where.

COORDINATES: a 0-1000 grid stretched over the first picture (x across, y down), whatever its real size. Use the same layout for every phase.

WHAT TO GIVE, per phase:
- scene: the static equipment only, from the drawing: cones, goalposts (centre, w, h), walls, zones (centre, w, h), pitch lines. Never players, balls or arrows here.
- actors: every player in the drawing at their start position, plus every player the text needs that the drawing leaves out (more players in a queue, defenders, a keeper). kind: player, defender (D), keeper (GK) or coach (C). label: the drawing's number/letter, else a short one (1, 2, 3...). team: home, or away for an opposing team. Ids are short and unique ("p1", "d1").
- balls: one per ball in play, each starting with its holder (actor id) or loose at x,y (holder "").
- events, times in seconds from the start of the phase:
  move  {actor, t0, t1, path}: path = the points the player runs through after where they are now (follow the drawn run's shape, curve round cones). The player moves at a steady pace along it.
  pass  {ball, from, to, t0, t1, label, kind, lofted}: "to" = the receiving actor, or "" with "at" = where it lands (shot, ball into space, ball into a wall). The ball flies from the passer to where the receiver is at t1. label: the skill in the sport's words (Hand pass, Pop pass, Kick pass, Solo, Strike, Point, Shot, Goal...). kind "shot" for shots. lofted true for kicked points and high balls.
  pickup {ball, actor, t}: a player picks up a loose ball (they must be at it).
  step  {i, t, text}: when How to Play step i (0-based, into this phase's steps list) starts; text = a short coaching note shown under it (optional, "" for none).
  note  {t, text}: a teaching point to show from time t.
  flash {t, text}: a big score pop-up ("Point!", "Goal!") when a shot scores.
- steps: this phase's How to Play steps in plain short sentences (under 70 characters each).
- label / sub: e.g. "Phase 1" / "Anticlockwise, point off the right".
Unused fields: "" for strings, -1 for numbers, [] for path, {x:-1,y:-1} for at, false, 0.

THE RULES THE COACH CARES ABOUT:
1. Players never stop to receive. Time each run so the player is still running when the ball reaches them and carries on after the catch ("take the ball at pace"). A stationary feeder (a player standing at a cone who gives and receives passes) can stay still.
2. A pass goes from whoever has that ball at that moment. Track every ball.
3. Leave a gap between a runner and the player they take a pop pass or hand pass from: they pass about 2 player-widths apart, not on top of each other.
4. Continuous flow: where the drill has queues or a rotation, show 3 loops. The next player sets off just after the player in front takes their first pass, so two or three players are moving at once. Everyone rotates as the text says (back of a queue, follow your pass, swap with the passer) and each player keeps their own ball when they bring one back.
5. Players never overlap or run through each other, cones or posts: keep centres at least 7% of the drill's width apart and route runs around others. A queue is a neat line with players about 6% apart.
6. Pace: a sprint across the whole drill area takes about 3-4 seconds; hand pass 0.35-0.5 s; kick or strike 0.5-0.9 s; long ball 1 s. A phase lasts 12-25 seconds.
7. Defenders and keepers move as the text says: shadow defenders close down without tackling; live defenders track the attacker and can be beaten by a dummy or sidestep; keepers shift across the goal.
8. Wording: ${sport.includes("hurling") ? "this is hurling/camogie: never say kick; use strike, hand pass, solo, catch" : sport === "soccer" ? "soccer: pass, shot, first touch" : sport === "rugby" ? "rugby: pass, offload, carry" : "gaelic football: hand pass, kick pass, solo, point, goal"}.
9. For a drill with no queue (a game, a rondo), show about 15-20 seconds of typical play that matches the text.`;

const num = (v: any, d = -1) => (typeof v === "number" && Number.isFinite(v) ? v : d);

// Sentinels out, renderer format in.
export function normalise(raw: any, g: any, size: [number, number]) {
  const phases = (raw?.phases ?? []).map((p: any, k: number) => {
    const actors = (p.actors ?? []).map((a: any) => ({ id: String(a.id), kind: a.kind, label: String(a.label ?? ""), team: a.team === "away" ? "away" : "home", x: num(a.x, 500), y: num(a.y, 500) }));
    const ids = new Set(actors.map((a: any) => a.id));
    const balls = (p.balls ?? []).map((b: any) => ({ id: String(b.id), ...(b.holder && ids.has(b.holder) ? { holder: b.holder } : { x: num(b.x, 500), y: num(b.y, 500) }) }));
    const events = (p.events ?? []).map((e: any) => {
      const o: any = { type: e.type };
      if (e.type === "move") Object.assign(o, { actor: e.actor, t0: num(e.t0, 0), t1: num(e.t1, 0), path: (e.path ?? []).map((q: any) => [num(q.x, 500), num(q.y, 500)]) });
      else if (e.type === "pass") Object.assign(o, { ball: e.ball, from: e.from, t0: num(e.t0, 0), t1: num(e.t1, 0), label: e.label || "", kind: e.kind === "shot" ? "shot" : "pass", lofted: !!e.lofted,
        ...(e.to && ids.has(e.to) ? { to: e.to } : { at: [num(e.at?.x, 500), num(e.at?.y, 500)] }) });
      else if (e.type === "pickup") Object.assign(o, { ball: e.ball, actor: e.actor, t: num(e.t, 0) });
      else if (e.type === "step") Object.assign(o, { i: Math.max(0, Math.round(num(e.i, 0))), t: num(e.t, 0), note: e.text || "" });
      else Object.assign(o, { t: num(e.t, 0), text: e.text || "" });
      return o;
    }).filter((e: any) => e.type !== "move" || (ids.has(e.actor) && e.path.length && e.t1 > e.t0));
    return { n: k + 1, label: p.label || `Phase ${k + 1}`, sub: p.sub || "", scene: p.scene ?? { items: [], lines: [] }, steps: p.steps ?? [], actors, balls, events };
  });
  return { v: 1, title: raw?.title || g.game_name, sub: raw?.sub || "", code: (g.game_code ?? [])[0] || "", size, phases };
}

// What the code can check: ball holders, ids, and players overlapping.
export function checkScript(S: any): string[] {
  const out: string[] = [];
  const [W, H] = S.size;
  for (const ph of S.phases) {
    const tag = ph.label || `Phase ${ph.n}`;
    const actors: Record<string, any> = {}; for (const a of ph.actors) actors[a.id] = a;
    const ev = ph.events;
    // Ball holders through the phase.
    const holder: Record<string, string | null> = {};
    for (const b of ph.balls) holder[b.id] = b.holder ?? null;
    const timeline = ev.filter((e: any) => e.type === "pass" || e.type === "pickup").map((e: any) => [e.type === "pass" ? e.t0 : e.t, e]).sort((a: any, b: any) => a[0] - b[0]);
    for (const [, e] of timeline as any) {
      if (!(e.ball in holder)) { out.push(`${tag}: event at ${e.t0 ?? e.t}s uses ball "${e.ball}", which is not in balls`); continue; }
      if (e.type === "pickup") { holder[e.ball] = e.actor; continue; }
      if (!actors[e.from]) out.push(`${tag}: pass at ${e.t0}s is from "${e.from}", who is not an actor`);
      else if (holder[e.ball] !== e.from) out.push(`${tag}: pass at ${e.t0}s from ${e.from} but ball ${e.ball} is with ${holder[e.ball] ?? "nobody (loose)"} then`);
      holder[e.ball] = e.to ?? null;
    }
    // Positions every 0.1 s (straight lines between path points, as near as the player gets).
    const moves: Record<string, any[]> = {};
    for (const id in actors) {
      let cur = [actors[id].x, actors[id].y];
      moves[id] = ev.filter((e: any) => e.type === "move" && e.actor === id).sort((a: any, b: any) => a.t0 - b.t0).map((e: any) => {
        const pts = [cur, ...e.path]; cur = e.path[e.path.length - 1]; return { ...e, pts };
      });
    }
    const px = (p: number[]) => [(p[0] / 1000) * W, (p[1] / 1000) * H];
    const at = (pts: number[][], u: number) => {
      const P = pts.map(px), seg: number[] = []; let tot = 0;
      for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg.push(d); tot += d; }
      let k = u * tot;
      for (let i = 0; i < seg.length; i++) { if (k <= seg[i] || i === seg.length - 1) { const f = seg[i] ? Math.min(1, k / seg[i]) : 1; return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]; } k -= seg[i]; }
      return P[P.length - 1];
    };
    const pos = (id: string, t: number) => {
      let p = px([actors[id].x, actors[id].y]);
      for (const m of moves[id]) if (t >= m.t0) p = at(m.pts, Math.min(1, (t - m.t0) / (m.t1 - m.t0)));
      return p;
    };
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const id in actors) for (const m of [[actors[id].x, actors[id].y], ...moves[id].flatMap((m: any) => m.path)]) {
      const q = px(m); minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]); minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]);
    }
    const span = Math.max(maxX - minX, maxY - minY, 1), minD = span * 0.032 * 2 * 0.85;
    let end = 0; for (const e of ev) end = Math.max(end, e.t1 ?? e.t ?? 0);
    const ids = Object.keys(actors), seen = new Set<string>();
    for (let t = 0; t <= end + 0.01; t += 0.1) {
      const P = ids.map((id) => pos(id, t));
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
        const key = ids[i] + "|" + ids[j];
        if (seen.has(key)) continue;
        if (Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) < minD) {
          seen.add(key);
          out.push(`${tag}: ${ids[i]} and ${ids[j]} overlap at about ${t.toFixed(1)}s (they need to be at least ${Math.round((minD / W) * 1000)} grid units apart)`);
        }
      }
    }
  }
  return out;
}
