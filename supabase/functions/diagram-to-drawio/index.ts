// deno-lint-ignore-file no-explicit-any
import { FROM_TEXT_EXAMPLES } from "./examples.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SCENE_PROMPT, SCENE_SCHEMA, SPORT_NOTE, imageSize, sceneToXml, type DrillSport, type Scene } from "./scene.ts";
import { aiFetch } from "../_shared/ai-usage.ts";

// Requires ANTHROPIC_API_KEY set as a Supabase secret:
//   supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
//
// Two engines, picked by the DIAGRAM_ENGINE secret (no redeploy needed to switch):
//   v2 (default) — the model describes the drawing as JSON (scene.ts) and our code draws it.
//   legacy       — the model writes the draw.io XML itself (the original prompt below).
//   To go back:  supabase secrets set DIAGRAM_ENGINE=legacy
// DIAGRAM_EFFORT sets the v2 thinking effort (default "high"; "medium" is faster).

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
// Fable 5.2 by default (Ken, 2026-12-10; was 5.1 from 2026-11-02): better and cheaper per token.
// Set the DIAGRAM_MODEL secret to switch without a redeploy.
const MODEL = Deno.env.get("DIAGRAM_MODEL") ?? "claude-fable-5-2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PROMPT = `You are an expert at converting handwritten or hand-drawn GAA (Gaelic Athletic Association) coaching diagrams into polished draw.io (mxGraph) XML.

PRE-SCAN — TITLE AND INSTRUCTIONS (do this before anything else):
1. TITLE: Look for a written title or heading — typically larger text, underlined, or placed prominently above or outside the diagram area, with NO box drawn around it. If found, this is the game name. It is NOT a diagram element; do NOT render it as a text node in the XML.
   CRITICAL DISTINCTION: A rectangle with sides drawn around text (e.g. a box labelled "WALL") is a DIAGRAM ELEMENT — it is never the title, even if the word matches the title. The title is always free-standing text with no enclosing box. If the word "wall" (or any other word) appears both as the title AND inside a drawn rectangle, the rectangle is a training wall that MUST be rendered in the XML.
2. INSTRUCTIONS: Look for any written notes, rules, or descriptions around or below the diagram (e.g. "Split into groups of 4", "First team to score wins", "Players start at cones"). These are coaching instructions. Do NOT render them as text nodes in the XML. DO use them as context to inform how you draw the diagram — they may clarify arrow directions, player starting positions, or movement patterns.
3. Output format: your response must begin with exactly this line:
   GAME_NAME: <the title if found, or leave blank if none>
   Then on the next line, start the mxGraphModel XML.

CRITICAL — COMPLETENESS RULE:
Scan the ENTIRE image from top to bottom before you begin writing XML. Every single circle, cone, arrow, rectangle, wall, and pitch marking you can see MUST appear in the output — including elements near the halfway line or at the far end of the pitch. Do NOT stop generating until every element from the original image is represented. Missing even one player, football, coach, wall, or zone rectangle is an error.

STEP 1 — BEFORE ANYTHING ELSE, SCAN THE IMAGE FOR THESE THREE THINGS IN ORDER:

① TRAINING WALL: Look for EITHER (a) a wide, shallow rectangle whose label contains the word "wall" (case-insensitive — "WALL", "Wall", "wall ball", "WALL BALL", etc.) OR (b) a wide, shallow rectangle or thick bar at the TOP of the diagram that arrows are pointing toward from below (even if it has NO label — the arrow context is enough). If EITHER condition is true, it MUST be the first vertex you output — place it at the top of the canvas before any other element. Do not skip it. An unlabelled wall is still a wall if arrows point up toward it.

② EVERY CIRCLE — classify each one by label:
Each circle must be classified by reading its label. This classification is MANDATORY and OVERRIDES any assumption about team colour or position on the pitch.

  • Circle label is EMPTY or contains only a small dot → FOOTBALL
    fillColor=#ffffff (WHITE), strokeColor=#555555, width=24, height=24, value=""
    *** A football is ALWAYS white. Never red, never blue, never black. ***

  • Circle label is the letter C (or c) → COACH
    fillColor=#1a1a1a (BLACK), strokeColor=#000000, width=46, height=46, value="C"
    *** A coach circle is ALWAYS black with white text. Never red or blue. ***

  • Circle label is a NUMBER → PLAYER
    Use visual judgment to decide HOME (red) or AWAY (blue):
    - If all players clearly form one team's formation spread across the pitch → all HOME (red)
    - If players appear in opponent pairs drawn close together, assign HOME (red) to one and AWAY (blue) to the other
    - GAA convention: player 3 marks player 12 (3+12=15), 6 marks 9 (6+9=15), 7 marks 8, etc.
      If you see pairs drawn side by side where the numbers sum to 15, they are opponents.
    - In drills, the same number may appear twice (two circles labelled "4") — they are drill opponents.
    - When in doubt, default to all HOME (red).

Apply this in strict order: empty/dot → white football · "C" → black coach · number → red/blue player.

③ TRIANGLES: Count every triangle — each is a cone. Note their positions.

Do not skip any of ①②③.

STEP 2 — OUTPUT FORMAT:
- First line: GAME_NAME: <title or blank> (as described in PRE-SCAN above)
- Second line onwards: raw XML only — no markdown fences, no explanation
- Start the XML with exactly: <mxGraphModel background="#2E7D32"
- Include mxCell id="0" and id="1" parent="0" as the two root cells

STEP 3 — CANVAS SIZE:
- SQUARE drill (content roughly equal width and height): width=600, height=600
- PORTRAIT pitch (content taller than wide): width=500, height=700
- LANDSCAPE pitch (content wider than tall): width=720, height=480
- Set background="#2E7D32" on the mxGraphModel element and use the chosen width/height for the background rectangle.
- PADDING: all shapes and arrow endpoints must stay at least 60px from every edge.
- Scale all positions from the original image proportionally to fill the chosen canvas.

STEP 4 — FULL STYLE DEFINITIONS (use these exact strings):

FOOTBALL (empty circle / dot):
  style="ellipse;whiteSpace=wrap;html=1;aspect=fixed;fillColor=#ffffff;strokeColor=#555555;shadow=0;"

COACH (letter C):
  style="ellipse;whiteSpace=wrap;html=1;aspect=fixed;fontSize=15;fontStyle=1;fillColor=#1a1a1a;gradientColor=#3a3a3a;gradientDirection=north;strokeColor=#000000;shadow=1;fontColor=#ffffff;"

PLAYER home (red):
  style="ellipse;whiteSpace=wrap;html=1;aspect=fixed;fontSize=15;fontStyle=1;fillColor=#C62828;gradientColor=#EF5350;gradientDirection=north;strokeColor=#B71C1C;shadow=1;fontColor=#ffffff;"

PLAYER away (blue):
  style="ellipse;whiteSpace=wrap;html=1;aspect=fixed;fontSize=15;fontStyle=1;fillColor=#1565C0;gradientColor=#42A5F5;gradientDirection=north;strokeColor=#0D47A1;shadow=1;fontColor=#ffffff;"

CONES (triangles):
- Triangle, width=28, height=32, direction=north (MANDATORY)
- Style: triangle;direction=north;whiteSpace=wrap;html=1;fillColor=#FF6D00;gradientColor=#FFAB40;gradientDirection=north;strokeColor=#E65100;shadow=1;
- Cones are orange with gradient and shadow — this is how real GAA training cones look.

GAA GOALPOSTS (H shapes):
- If you see a shape that looks like the letter "H" — two vertical uprights connected by a horizontal crossbar — output it as a single GOALPOST vertex. Do NOT draw it as individual lines or rectangles.
- Style: gaa_goalpost;whiteSpace=wrap;html=1;
- Geometry: x/y = top-left corner of the H. width = distance between the outer edges of the two uprights. height = full height from the top of the uprights down to the implied ground level (include the goal area below the crossbar — total height should be roughly 1.8× the height of the uprights above the crossbar).
- Typical size on a full pitch: width=90–130, height=70–100. Scale to match the drawn H proportionally.
- The crossbar in the drawn H sits at approximately 55% down from the top of the shape.
- There may be 0, 1, or 2 goalposts in a diagram (at one or both ends of the pitch). A goalpost at the top of a portrait pitch has y near the top padding; one at the bottom has y near the bottom padding.
- GOALPOSTS ARE OBSTACLES: arrows must route around them with at least 5px clearance.

PITCH LINES — MUST BE IDENTIFIED BEFORE MOVEMENT LINES:
- A pitch line is a long straight line that spans the full width (or full length) of the playing area and separates zones. Examples: the end line, 14m line, 21m line, 45m line, 65m line, halfway line, sidelines.
- Pitch lines have NO arrowhead and NO dash. Output them as: edgeStyle=none;html=1;endArrow=none;endFill=0;strokeColor=#ffffff;strokeWidth=1.5;opacity=50;
- DO NOT mistake pitch lines for movement arrows. If a line spans the full width with no clear start/end player, it is a pitch line.

TRAINING WALL — detect by EITHER of these conditions (both are equally valid — a wall does not need a label):
  CONDITION A — labelled: a wide, shallow rectangle whose label contains the word "wall" (case-insensitive — "Wall", "WALL", "wall ball", "WALL BALL", etc.)
  CONDITION B — unlabelled but contextual: a wide, shallow rectangle or thick bar at the TOP of the diagram that has arrows pointing toward it from below, AND there are no player circles or cones above it
If EITHER condition is true, render it as a TRAINING WALL.
- A physical wall used in hurling/camogie training — players stand in front of it and strike the sliotar against it. It is always a wide, shallow rectangle spanning most of the playing width, placed at the top (or occasionally the bottom) of the diagram.
- Scan for it BEFORE drawing any arrows — arrows targeting the wall must end at its edge.
- Style: rounded=0;whiteSpace=wrap;html=1;fillColor=#455A64;strokeColor=#B0BEC5;strokeWidth=3;fontColor=#ffffff;fontSize=16;fontStyle=1;
- Geometry: span most of the canvas width (typically 80–90% of canvas width), height=44. Position flush with or just inside the top padding.
- value="WALL"
- THE WALL IS AN OBSTACLE: all arrows directed toward it must end 8px from its bottom edge. No arrow may pass through or behind it.

PITCH ARCS (curved pitch markings — also endArrow=none, same style as pitch lines):
- SMALL D-ARC: the small semicircle directly in front of the goal (~13m radius). Always present when a goalpost is shown.
- CENTRE CIRCLE / MIDFIELD ARC: the arc at the centre of the pitch.
- 2-POINTER ARC: a larger sweeping arc further out from the goal than the D-arc. This is a GAA-specific marking and may not always be present. If you see two concentric arcs in front of a goalpost — a smaller inner one (the D) and a larger outer one — the outer arc is the 2-pointer arc. Output both.
All arcs: curved edges with endArrow=none;endFill=0;strokeColor=#ffffff;strokeWidth=1.5;opacity=50;

ARROWS / MOVEMENT LINES — SMART STRAIGHT vs CURVED:
- Examine each line in the original image carefully before choosing a style:
  - STRAIGHT LINE: if the line in the image appears straight or nearly straight (less than a noticeable arc), use NO waypoints and NO curved style: edgeStyle=none;html=1;endArrow=block;endFill=1;strokeColor=#ffffff;strokeWidth=2.5;
  - SIMPLE CURVE (C-shape): the line bends in ONE direction only — use curved=1 with 1–2 intermediate waypoints: edgeStyle=none;curved=1;html=1;endArrow=block;endFill=1;strokeColor=#ffffff;strokeWidth=2.5;
  - S-CURVE / WAVE (sinusoidal): the line changes direction at least once mid-path, creating an S-shape, wave, or weave — use curved=1 with 3–5 intermediate waypoints spaced evenly along the full path, placing a waypoint at every peak, trough, and inflection point. Same style as simple curve: edgeStyle=none;curved=1;html=1;endArrow=block;endFill=1;strokeColor=#ffffff;strokeWidth=2.5;
  - DASHED WITH ARROW (ball pass/kick — rendered in yellow): edgeStyle=none;html=1;endArrow=open;endFill=0;dashed=1;dashPattern=8 4;strokeColor=#FFD700;strokeWidth=2.5;
  - DASHED WITHOUT ARROW: do not use — all dashed movement lines must have an arrowhead.
- All edges are floating (NO source or target attributes). Use sourcePoint and targetPoint in mxGeometry.
- Start/end points must be ~18px away from shape edges — arrows must not touch circles or triangles.
- CONES AND CIRCLES ARE OBSTACLES: arrows must NEVER pass through or overlap any cone or circle.
  - If an arrow travels TO a cone or circle, end it 10px from the shape's edge.
  - If an arrow passes NEAR a cone or circle but does not target it, route the arrow AROUND the shape with at least 10px clearance — add waypoints to steer clear. An arrow that crosses over a shape is always wrong.

STEP 5 — UNRECOGNISED OR AMBIGUOUS SHAPES (FALLBACK RULE):
IMPORTANT: This rule applies to ANY shape you have not yet rendered — including shapes you examined in STEP 1 but did not output because you were uncertain. "I checked it but wasn't sure" is not a reason to skip. If ANY visible element in the sketch is not yet in your XML, render it now.

If a drawn shape does not match any symbol defined above exactly, DO NOT skip it. Use your visual reasoning to infer what it most likely represents in a GAA coaching context, then render it using the closest available style. Common examples:
  - Matchstick person, stick figure, or human outline → PLAYER (home red style, value="?")
  - Cone drawn in 3D, as a solid wedge, funnel, or chevron → CONE (triangle style)
  - Rectangle or shape with a written label → render as a labelled zone using:
      style="rounded=0;whiteSpace=wrap;html=1;fillColor=#37474F;opacity=80;strokeColor=#90A4AE;strokeWidth=2;fontColor=#ffffff;fontSize=13;fontStyle=1;"
      Use the written label as the value. Examples:
        "Zone A", "Box", "Grid", "Channel" → training area markers
        Any other written word or phrase → render as a labelled rectangle at its drawn position
  - Unlabelled wide, shallow rectangle at the TOP of the diagram (especially with arrows pointing at it from below) → TRAINING WALL: use the TRAINING WALL style and value="WALL"
  - Unlabelled rectangle or shaded box elsewhere → area marker: style="rounded=0;whiteSpace=wrap;html=1;fillColor=#ffffff;opacity=12;strokeColor=#ffffff;strokeWidth=1.5;" value=""
  - Cross or X mark → position marker: style="text;html=1;fontColor=#ffffff;fontSize=18;fontStyle=1;" value="✕"
  - Handwritten text or number not inside any circle → text label: style="text;html=1;fontColor=#ffffff;fontSize=13;fontStyle=0;"
  - Any other identifiable drawn shape → output the best matching mxGraph shape at its approximate position
Every element visible in the sketch MUST appear in the output — never silently drop anything.

FINAL CHECK — before closing the XML: mentally scan the original image one last time. For each distinct drawn element, ask: "Is this in my XML?" If anything is missing, add it now using STEP 4 or STEP 5. This check exists specifically because strict-rule elements (circles, cones) are easy to render but non-standard shapes (walls, boxes, zones) can be accidentally skipped. Do not finish until the count matches.

STEP 6 — HURLING AND CAMOGIE ARE THE SAME DRILL:
If the sketch contains hurling-specific elements — drawn hurls or camáns (long stick shapes), sliotars (small ball, typically not a GAA football), wall-ball setups, or any other hurling equipment — the drill applies equally to camogie. In that case, add a single small text label in the bottom-right corner of the canvas:
  style="text;html=1;align=right;verticalAlign=bottom;strokeColor=none;fillColor=none;fontColor=#FFD700;fontSize=11;fontStyle=1;"
  value="Hurling · Camogie"
  x = canvas_width - 160, y = canvas_height - 28, width=150, height=20
Do not add this label for football-only drills.

EDGE LABELS — NEVER ON THE LINE:
- Leave value="" on every edge cell.
- For each labelled arrow, create a SEPARATE text vertex placed 5px to the side of the arrow's midpoint:
  style="text;html=1;align=left;verticalAlign=middle;strokeColor=none;fillColor=none;fontColor=#ffffff;fontSize=12;fontStyle=1;"
  width=120, height=20. Offset perpendicular to the line direction, never overlapping it.

EXAMPLE STRUCTURE:
<mxGraphModel background="#2E7D32"><root>
<mxCell id="0"/>
<mxCell id="1" parent="0"/>
<mxCell id="2" value="" style="fillColor=#2E7D32;strokeColor=none;" vertex="1" parent="1"><mxGeometry x="0" y="0" width="600" height="600" as="geometry"/></mxCell>
<mxCell id="3" value="2" style="ellipse;whiteSpace=wrap;html=1;aspect=fixed;fontSize=15;fontStyle=1;fillColor=#C62828;gradientColor=#EF5350;gradientDirection=north;strokeColor=#B71C1C;shadow=1;fontColor=#ffffff;" vertex="1" parent="1"><mxGeometry x="277" y="80" width="46" height="46" as="geometry"/></mxCell>
<mxCell id="4" value="" style="triangle;direction=north;whiteSpace=wrap;html=1;fillColor=#FF6D00;gradientColor=#FFAB40;gradientDirection=north;strokeColor=#E65100;shadow=1;" vertex="1" parent="1"><mxGeometry x="286" y="70" width="28" height="32" as="geometry"/></mxCell>
<mxCell id="5" value="" style="edgeStyle=none;html=1;endArrow=block;endFill=1;strokeColor=#ffffff;strokeWidth=2.5;" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="300" y="144" as="sourcePoint"/><mxPoint x="300" y="290" as="targetPoint"/></mxGeometry></mxCell>
<mxCell id="6" value="Solo" style="text;html=1;align=left;verticalAlign=middle;strokeColor=none;fillColor=none;fontColor=#ffffff;fontSize=12;fontStyle=1;" vertex="1" parent="1"><mxGeometry x="308" y="212" width="120" height="20" as="geometry"/></mxCell>
</root></mxGraphModel>`;

const STYLE_FOOTBALL = `ellipse;whiteSpace=wrap;html=1;aspect=fixed;fillColor=#ffffff;strokeColor=#555555;shadow=0;`;
const STYLE_COACH    = `ellipse;whiteSpace=wrap;html=1;aspect=fixed;fontSize=15;fontStyle=1;fillColor=#1a1a1a;gradientColor=#3a3a3a;gradientDirection=north;strokeColor=#000000;shadow=1;fontColor=#ffffff;`;
const STYLE_HOME     = `ellipse;whiteSpace=wrap;html=1;aspect=fixed;fontSize=15;fontStyle=1;fillColor=#C62828;gradientColor=#EF5350;gradientDirection=north;strokeColor=#B71C1C;shadow=1;fontColor=#ffffff;`;
const STYLE_AWAY     = `ellipse;whiteSpace=wrap;html=1;aspect=fixed;fontSize=15;fontStyle=1;fillColor=#1565C0;gradientColor=#42A5F5;gradientDirection=north;strokeColor=#0D47A1;shadow=1;fontColor=#ffffff;`;

// For wall-ball drills: ALWAYS replace whatever the model output for the wall
// with a correctly-styled, correctly-positioned wall vertex.
// The model consistently generates the wall with wrong style or wrong position —
// so we never trust its wall cell; we always overwrite it.
function fixWallCell(xml: string, gameName: string | null, rawText: string): string {
  const isWallDrill =
    (gameName && /wall/i.test(gameName)) ||
    /GAME_NAME:[^\r\n]*wall/i.test(rawText);

  console.log("fixWallCell — gameName:", gameName, "| isWallDrill:", isWallDrill);
  if (!isWallDrill) return xml;

  // Extract canvas width — try multiple attribute orderings, fall back to 600
  let canvasWidth = 600;
  const wMatch =
    xml.match(/<mxGeometry[^>]+\bx="0"[^>]+\bwidth="(\d+)"/) ||
    xml.match(/<mxGeometry[^>]+\bwidth="(\d+)"[^>]+\bx="0"/) ||
    xml.match(/<mxGeometry[^>]+\bwidth="(\d+)"/);
  if (wMatch) canvasWidth = parseInt(wMatch[1]);

  const wallW = Math.round(canvasWidth * 0.85);
  const wallX = Math.round((canvasWidth - wallW) / 2);
  const wallStyle = "rounded=0;whiteSpace=wrap;html=1;fillColor=#455A64;strokeColor=#B0BEC5;strokeWidth=3;fontColor=#ffffff;fontSize=16;fontStyle=1;";
  const wallCell =
    `<mxCell id="wall1" value="WALL" style="${wallStyle}" vertex="1" parent="1">` +
    `<mxGeometry x="${wallX}" y="60" width="${wallW}" height="44" as="geometry"/>` +
    `</mxCell>`;

  // Replace an existing wall cell (model output with wrong style/position)
  const existingWall = /<mxCell[^>]+value="[Ww][Aa][Ll][Ll][^"]*"[\s\S]*?<\/mxCell>/;
  if (existingWall.test(xml)) {
    console.log("fixWallCell: replacing model's wall cell with correct style, canvasWidth:", canvasWidth);
    return xml.replace(existingWall, wallCell);
  }

  // No wall cell at all — inject after id="1"
  let result = xml.replace(/(<mxCell[^>]+\bid="1"[^>]*>(?:<\/mxCell>)?)/, `$1\n${wallCell}`);
  if (result !== xml) {
    console.log("fixWallCell: injected new wall via id=1, canvasWidth:", canvasWidth);
    return result;
  }

  // Last resort: insert after <root>
  result = xml.replace(/(<root[^>]*>)/, `$1\n${wallCell}`);
  if (result !== xml) {
    console.log("fixWallCell: injected new wall via <root>, canvasWidth:", canvasWidth);
    return result;
  }

  console.log("fixWallCell: WARNING — could not find insertion point");
  return xml;
}

// Rewrite every ellipse cell's style based purely on its value attribute.
// The model reads labels correctly but consistently picks wrong colours — fix deterministically here.
function fixCircleStyles(xml: string): string {
  return xml.replace(/<mxCell\b[^>]+>/g, (tag) => {
    if (!/\bstyle="[^"]*\bellipse\b/.test(tag)) return tag; // not an ellipse, skip

    const m = tag.match(/\bvalue="([^"]*)"/);
    const value = (m ? m[1] : "").trim();

    let newStyle: string | null = null;
    if (value === "" || value === "." || value === "·" || value === "•") {
      newStyle = STYLE_FOOTBALL; // empty / dot → white football
    } else if (!/^\d+$/.test(value)) {
      newStyle = STYLE_COACH;    // any non-numeric label (C, Coach, etc.) → black coach
    }
    // pure numbers = players — leave style as-is

    if (newStyle === null) return tag;
    return tag.replace(/\bstyle="[^"]*"/, `style="${newStyle}"`);
  });
}

type ConvertResult =
  | { xml: string; gameName: string | null; suggestedCodes: string[]; scene?: Scene }
  | { error: Record<string, unknown>; status: number };

// ── v2: the model describes the scene, scene.ts draws it ─────────────────────
// A revision ("there's no line down the middle, that's a shadow") replays the first answer
// and asks for the whole description again with only the coach's changes made.
// A check (drawing from words only) sends the rendered picture back so the model can look at its own result.
type Revision = { scene: Scene; instruction: string; rendered?: string };

// What else the app knows about the drill (Ken 2026-12-10): the other photos of the same upload
// (for a drill with phases, the other phases) and the drill as the text AI wrote it up.
type Extra = { others: { data: string; media_type: string }[]; phase?: { n: number; of: number }; drillText?: string };

const EXTRA_PROMPT = (x: Extra) => (x.others.length
  ? `

THE OTHER PHOTOS
${x.phase
    ? `This drill has ${x.phase.of} phases, one photo each. The first image is phase ${x.phase.n}: draw that one only. The other images, after it, are the other phases, in order, shown so you understand the drill.`
    : `The coach added ${x.others.length + 1} photos for this drill. Draw the first image only; the others, after it, are there so you understand the drill.`}
Use them to read this drawing the same way: the same players, stations and labels mean the same thing in every photo, so keep the same letters or numbers for the same players, and read marks that are unclear here the way they are drawn more clearly there. Never copy anything from the other photos into this diagram.`
  : "") + (x.drillText
  ? `

THE DRILL AS WRITTEN UP
Another assistant read all the photos and wrote the drill up (it may be imperfect):
"""${x.drillText.slice(0, 4000)}"""
Use it to understand what the drawing shows: who the players or stations are (label players with the letters or numbers it uses when the drawing shows which player is which), which lines are runs, passes or shots and in what order. Positions come from the drawing, never from the write-up. Do not add players or equipment that are only in the write-up.`
  : "");

// The coach's own description of the drill (typed or spoken on the upload screen).
const NOTES_PROMPT = (notes: string) => `

THE COACH'S DESCRIPTION
The coach also described this drill in their own words (typed or spoken, so allow for dictation slips):
"""${notes.slice(0, 4000)}"""
Use it to read the drawing the way the coach meant it: what each mark is, how many players and which team, which lines are runs or passes, and the shape of the setup (for example "a 20m square" means the cones form a square). Where the description and an unclear mark disagree, follow the description. If it says something on the page should be ignored, leave it out. Do not add players or equipment that are only mentioned and not drawn, unless the description clearly says where they go.`;

// Drawing from words only: the same description format, but the model designs the layout.
const FROM_TEXT_PROMPT = (drawing: string, sport?: DrillSport) => `There is no picture this time. Design the diagram for this ${sport === "soccer" ? "soccer" : sport === "rugby" ? "rugby" : "GAA"} drill from the written description below, the way an experienced coach would draw it cleanly for a coaching card, and give it in exactly the format that follows. Read "the image" in the instructions below as this description. Nothing is hand-drawn, so the rules about reading rough marks do not apply: you are placing everything yourself.

HOW TO DESIGN IT (these matter more than anything else)
- Draw ONE diagram of the main drill: one group, one example. Never draw a progression, variation or "bigger square" version beside it; those stay in the text. Draw several groups only when the drill really is several groups working side by side and the picture needs it (for example a row of players at a wall).
- Use the space: the main area should fill most of the grid (about 100 to 900 both ways). Never two small areas side by side.
- Cones mark corners or gates exactly; an area is shown by its four corner cones (or pitch lines when it is a marked area), not both unless the drill needs both.
- Players are circles: home = the team with the ball or the attackers, away = defenders or the inside player. Leave labels empty unless the steps refer to players by a letter or number.
- Passes between players around the outside of an area are gently curved (three points, the middle one bowed outward about an eighth of the distance) so they do not run through the middle. Runs are short and show the direction of movement. Put the ball beside the player who starts with it, never on top of a player.
- Balance the layout: spread the players evenly around the area (three outside players make a triangle, four make a diamond or square), never all on one side with an empty side.
- Show the whole pattern once: if the ball goes round a group, draw every pass in the cycle back to the start; if players rotate or follow their pass, show one such run.
- At most one text caption: a short summary of the drill (under 55 characters) at the top-left, about x 80, y 70. No other text.
- Keep everything inside 80 to 920 on both axes, players at least 70 apart, and nothing overlapping.
- Set symmetry left_right and top_bottom to false.
- Before answering, check each step of how it runs against your diagram: every player, cone, goal, run, pass and shot the steps need is there, going the right way between the right players, and nothing extra.

WORKED EXAMPLES (coach-approved diagrams for other drills, for the style; do not copy their content)
${FROM_TEXT_EXAMPLES.map((e, i) => `Example ${i + 1}\n"""${e.words}"""\n${JSON.stringify(e.scene)}`).join("\n\n")}

THE DRILL TO DRAW
"""${drawing}"""

`;

async function sceneConvert(apiKey: string, image_base64: string | null, media_type: string | null, revision?: Revision, notes?: string, drawing?: string, sport?: DrillSport, extra?: Extra): Promise<ConvertResult> {
  const x = image_base64 && extra ? extra : undefined;
  // Drawing from words has no picture to lean on, so it gets the most thinking (DIAGRAM_TEXT_EFFORT overrides).
  const effort = image_base64 ? (Deno.env.get("DIAGRAM_EFFORT") ?? "high") : (Deno.env.get("DIAGRAM_TEXT_EFFORT") ?? "high");
  const claudeRes = await aiFetch("diagram-to-drawio", ANTHROPIC_URL, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 32000,
      thinking: { type: "adaptive" },
      output_config: { effort, format: { type: "json_schema", schema: SCENE_SCHEMA } },
      messages: [
        {
          role: "user",
          content: [
            ...(image_base64 && media_type
              ? [{ type: "image", source: { type: "base64", media_type, data: image_base64 } }]
              : []),
            ...(x ? x.others.map((o) => ({ type: "image", source: { type: "base64", media_type: o.media_type, data: o.data } })) : []),
            { type: "text", text: (sport ? SPORT_NOTE[sport] : "") + (image_base64 ? "" : FROM_TEXT_PROMPT(drawing || notes || "", sport)) + SCENE_PROMPT + (notes ? NOTES_PROMPT(notes) : "") + (x ? EXTRA_PROMPT(x) : "") },
          ],
        },
        ...(revision ? [
          { role: "assistant", content: [{ type: "text", text: JSON.stringify(revision.scene) }] },
          { role: "user", content: revision.rendered
            ? [{ type: "image", source: { type: "base64", media_type: "image/png", data: revision.rendered } }, { type: "text", text: CHECK_PROMPT }]
            : [{ type: "text", text: REVISE_PROMPT(revision.instruction) }] },
        ] : []),
      ],
    }),
  });

  if (!claudeRes.ok) {
    const errText = await claudeRes.text();
    console.error("Anthropic API error", claudeRes.status, errText.slice(0, 500));
    return { error: { error: `Anthropic API error ${claudeRes.status}`, detail: errText }, status: 502 };
  }

  const claudeData = await claudeRes.json();
  console.log("v2", MODEL, effort, image_base64 ? "image" : "text", x ? `others=${x.others.length} phase=${x.phase ? `${x.phase.n}/${x.phase.of}` : "-"} drill_text=${x.drillText ? "yes" : "no"}` : "", "stop_reason:", claudeData?.stop_reason, "| usage:", JSON.stringify(claudeData?.usage));
  const rawText: string = (claudeData?.content ?? [])
    .filter((c: any) => c.type === "text")
    .map((c: any) => c.text ?? "")
    .join("");

  let scene: Scene;
  try {
    scene = JSON.parse(rawText);
  } catch (_) {
    return { error: { error: "Could not read the diagram description", stop_reason: claudeData?.stop_reason, raw: rawText.slice(0, 2000) }, status: 422 };
  }

  if (sport) scene.sport = sport;
  const size = (image_base64 && imageSize(image_base64)) || { w: 1000, h: 1000 };
  const xml = sceneToXml(scene, size.w, size.h);
  console.log("v2 scene:", scene.items?.length ?? 0, "items,", scene.lines?.length ?? 0, "lines, image", size.w, "x", size.h);
  // Drill text and scene (no personal data) so diagrams drawn from words can be reviewed and re-rendered.
  if (!image_base64) console.log("v2 words-scene", JSON.stringify({ check: !!revision?.rendered, drawing: (drawing || "").slice(0, 3000), scene }).slice(0, 12000));
  else console.log("v2 photo-scene", JSON.stringify({ fix: revision?.instruction || "", notes: (notes || "").slice(0, 2000), drill_text: (x?.drillText || "").slice(0, 2000), others: x?.others.length ?? 0, phase: x?.phase ?? null, size, scene }).slice(0, 12000));

  const gameName = scene.game_name?.trim() || null;
  const suggestedCodes = scene.sport === "hurling" ? ["hurling", "camogie"] : scene.sport === "football" ? ["football"]
    : scene.sport === "soccer" || scene.sport === "rugby" ? [scene.sport] : [];
  return { xml, gameName, suggestedCodes, scene };
}

const REVISE_PROMPT = (instruction: string) => `The coach has seen the diagram drawn from your description and wants changes. Their words (typed or spoken, so allow for dictation slips):

"""${instruction.slice(0, 2000)}"""

Give the whole description again in the same format, with their changes made. Look at the image again where it helps (for example to find something they say you missed, or to check a mark they say is a shadow). Change only what they ask for, and anything that follows directly from it; keep every other item, line and position exactly as before. If they say something is not really there, remove it. If they ask for something that is not in the drawing, add it where they say. Keep your earlier tidy-up unless they ask for it as they drew it; then place everything as it is in the image. In "tidied", say what you changed this time.`;

const CHECK_PROMPT = `This picture is the diagram drawn from your description. Look at it as the coach will, against the drill and the design rules above, before anyone sees it:
- Does it show the drill as the steps describe: every player, cone, goal, run, pass and shot the steps need, arrows going the right way between the right players, and nothing extra?
- Is it clear at a glance: one diagram of the main drill, filling the space, players spread evenly, nothing overlapping or crowded, arrows not crossing players, the caption short and fully inside the picture?
Give the whole description again in the same format. If it is already right, give it back unchanged. Otherwise correct only what is wrong. In "tidied", say in one short sentence what the diagram shows or what you corrected.`;

// ── legacy: the model writes the draw.io XML itself ──────────────────────────
async function legacyConvert(apiKey: string, image_base64: string, media_type: string): Promise<ConvertResult> {
  const claudeRes = await aiFetch("diagram-to-drawio", ANTHROPIC_URL, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 16000,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type, data: image_base64 },
            },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    }),
  });

  if (!claudeRes.ok) {
    const errText = await claudeRes.text();
    return { error: { error: `Anthropic API error ${claudeRes.status}`, detail: errText }, status: 502 };
  }

  const claudeData = await claudeRes.json();
  console.log("Claude stop_reason:", claudeData?.stop_reason);
  console.log("Claude content blocks:", JSON.stringify(claudeData?.content?.map((c: any) => ({ type: c.type, len: c.text?.length }))));

  // Extract text from the first text-type content block
  const rawText: string = (claudeData?.content ?? [])
    .filter((c: any) => c.type === "text")
    .map((c: any) => c.text ?? "")
    .join("") ?? "";

  // Extract game name from the GAME_NAME: prefix line (if present)
  let gameName: string | null = null;
  const gameNameMatch = rawText.match(/^GAME_NAME:\s*(.+?)[\r\n]/m);
  if (gameNameMatch && gameNameMatch[1].trim()) {
    gameName = gameNameMatch[1].trim();
  }

  // Extract mxGraphModel XML — multiple fallback strategies
  let xml = rawText.trim();

  // Strip XML declaration if present
  xml = xml.replace(/^<\?xml[^?]*\?>\s*/i, "");

  // Strip markdown code fences (``` or ~~~, with optional language tag)
  xml = xml.replace(/^(`{3,}|~{3,})[a-z]*\n?/i, "").replace(/\n?(`{3,}|~{3,})$/i, "").trim();

  // Strategy 1: find <mxGraphModel...>...</mxGraphModel>
  const fullMatch = xml.match(/<mxGraphModel[\s\S]*?<\/mxGraphModel>/);
  if (fullMatch) {
    xml = fullMatch[0];
  } else {
    // Strategy 2: <mxGraphModel present but closing tag missing (truncation) — close it
    const openMatch = xml.match(/<mxGraphModel[\s\S]*/);
    if (openMatch) {
      xml = openMatch[0];
      if (!xml.includes("</root>")) xml += "</root>";
      if (!xml.endsWith("</mxGraphModel>")) xml += "</mxGraphModel>";
    } else if (xml.includes("<mxCell")) {
      // Strategy 3: bare mxCell content — wrap it
      xml = `<mxGraphModel background="#4CAF50"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${xml}</root></mxGraphModel>`;
    } else {
      // Nothing recognisable — return raw so the UI can show it
      return { error: { error: "Could not extract mxGraphModel from response", raw: rawText }, status: 422 };
    }
  }

  // Post-process 1: guarantee wall vertex for wall-ball drills regardless of model output.
  xml = fixWallCell(xml, gameName, rawText);

  // Post-process 2: enforce correct ellipse styles by value — never trust the model's colour choice.
  const xmlBefore = xml;
  xml = fixCircleStyles(xml);
  console.log("fixCircleStyles changed:", xml !== xmlBefore, "| coach cells:", (xml.match(/fillColor=#1a1a1a/g) || []).length, "| football cells:", (xml.match(/fillColor=#ffffff/g) || []).length);

  // Derive suggested sport codes from the XML itself.
  // STEP 6 adds value="Hurling · Camogie" when hurling elements are detected — read that back,
  // then strip the label so it doesn't appear in the rendered diagram image.
  const isHurling  = /value="Hurling\s*[·•·]\s*Camogie"/i.test(xml);
  const isFootball = !isHurling && /football/i.test(gameName ?? "");
  const suggestedCodes: string[] = isHurling
    ? ["hurling", "camogie"]
    : isFootball
      ? ["football"]
      : [];
  // Remove the Hurling · Camogie text cell — it was only needed as a detection signal
  if (isHurling) {
    xml = xml.replace(/<mxCell[^>]+value="Hurling[^"]*Camogie"[\s\S]*?<\/mxCell>/i, "");
  }

  return { xml, gameName, suggestedCodes };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { image_base64, media_type, scene: prevScene, instruction, notes: rawNotes, drawing: rawDrawing, check_image_base64, sport: rawSport,
      context_images: rawOthers, phase: rawPhase, drill_text: rawDrillText } = await req.json();
    // The other photos of the upload (at most 3) and the written-up drill, to read this photo by.
    const others = (Array.isArray(rawOthers) ? rawOthers : []).slice(0, 3)
      .map((o: any) => ({ data: String(o?.base64 || ""), media_type: String(o?.mimeType || o?.mime_type || "") }))
      .filter((o: { data: string; media_type: string }) => o.data && /^image\/(png|jpeg|webp|gif)$/.test(o.media_type));
    const phase = rawPhase && Number.isInteger(rawPhase.n) && Number.isInteger(rawPhase.of) && rawPhase.of >= 2 && rawPhase.of <= 4 &&
        rawPhase.n >= 1 && rawPhase.n <= rawPhase.of && others.length === rawPhase.of - 1
      ? { n: rawPhase.n as number, of: rawPhase.of as number } : undefined;
    const drillText = typeof rawDrillText === "string" && rawDrillText.trim() ? rawDrillText.trim() : undefined;
    const extra: Extra | undefined = others.length || drillText ? { others, phase, drillText } : undefined;
    // v3 only: a soccer or rugby club's drill. Anything else (v2) stays GAA.
    const sport: DrillSport | undefined = rawSport === "soccer" || rawSport === "rugby" ? rawSport : undefined;
    const notes = typeof rawNotes === "string" && rawNotes.trim() ? rawNotes.trim() : undefined;
    // No picture: draw from a written description of the layout (document import).
    const drawing = typeof rawDrawing === "string" && rawDrawing.trim() ? rawDrawing.trim().slice(0, 6000) : undefined;
    const okScene = prevScene && typeof prevScene === "object" && Array.isArray(prevScene.items);
    const revision: Revision | undefined =
      okScene && typeof check_image_base64 === "string" && check_image_base64 && drawing && !image_base64
        ? { scene: prevScene, instruction: "", rendered: check_image_base64 }
        : okScene && typeof instruction === "string" && instruction.trim()
        ? { scene: prevScene, instruction: instruction.trim() }
        : undefined;

    if ((!image_base64 || !media_type) && !drawing) {
      return new Response(JSON.stringify({ error: "image_base64 and media_type (or drawing) are required" }), {
        status: 400,
        headers: { ...corsHeaders, "content-type": "application/json" },
      });
    }

    // Signed-in users with AI features only: this spends Anthropic credit.
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await sb.auth.getUser(jwt);
    if (!user) {
      return new Response(JSON.stringify({ error: "Please sign in again" }), {
        status: 401,
        headers: { ...corsHeaders, "content-type": "application/json" },
      });
    }
    const { data: me } = await sb.from("users").select("ai_features").eq("user_id", user.id).maybeSingle();
    if (!me?.ai_features) {
      return new Response(JSON.stringify({ error: "AI features are not turned on for this account" }), {
        status: 403,
        headers: { ...corsHeaders, "content-type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "ANTHROPIC_API_KEY secret not set" }), {
        status: 500,
        headers: { ...corsHeaders, "content-type": "application/json" },
      });
    }

    const engine = (Deno.env.get("DIAGRAM_ENGINE") ?? "v2").toLowerCase();
    // A revision always uses v2: it is a change to a description only v2 makes.
    const run = async () => {
      const result = engine === "legacy" && !revision && !drawing && !sport
        ? await legacyConvert(apiKey, image_base64, media_type)
        : await sceneConvert(apiKey, image_base64 || null, media_type || null, revision, notes, drawing, sport, extra);
      if ("error" in result) return result.error;
      const { xml, gameName, suggestedCodes, scene } = result;
      return { xml, game_name: gameName, suggested_codes: suggestedCodes, scene: scene ?? null };
    };
    // Long thinking can pass the gateway's 150s idle limit, so the answer is streamed with a space
    // every 10s first (JSON.parse ignores them). Errors from here on come back as { error } with 200.
    const enc = new TextEncoder();
    const stream = new ReadableStream({
      async start(ctrl) {
        const beat = setInterval(() => { try { ctrl.enqueue(enc.encode(" ")); } catch (_) { /* closed */ } }, 10000);
        try { ctrl.enqueue(enc.encode(JSON.stringify(await run()))); }
        catch (e: any) { ctrl.enqueue(enc.encode(JSON.stringify({ error: e?.message ?? "Unexpected error" }))); }
        finally { clearInterval(beat); ctrl.close(); }
      },
    });
    return new Response(stream, { headers: { ...corsHeaders, "content-type": "application/json" } });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message ?? "Unexpected error" }), {
      status: 500,
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  }
});
