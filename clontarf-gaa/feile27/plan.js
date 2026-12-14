// Clontarf Girls 2012 · Féile 2027 diary: the plan itself.
// Team sessions and matches live in TEAM below for now. Later they come from
// CoachSmart events (see loadTeamEvents in diary.js) and everything else on a
// day is filled in around them.
window.FEILE = (function () {
  // CoachSmart team code: Clontarf Girls 2012.
  const TEAM_CODE = 'TMA47A5';

  // The planned week, used for any week with no events set up in CoachSmart.
  const TEAM = {
    // Weekly pattern: 1 = Monday ... 7 = Sunday.
    weekly: [
      { dow: 1, start: '19:10', end: '20:10', kind: 'team', title: 'Football training', detail: 'Formal training with the coaches' },
      { dow: 2, start: '19:00', end: '20:00', kind: 'snc', title: 'Group S&C', detail: 'Strength and conditioning with the group' },
      { dow: 3, start: '20:10', end: '21:10', kind: 'team', title: 'Camogie training', detail: 'Formal training with the coaches' }
    ],
    // No team sessions on these dates: the only one in the week of 14 Dec is
    // Wed 16 Dec, then the Christmas break (training resumes Tue 5 Jan).
    off: [['2026-12-14', '2026-12-15'], ['2026-12-17', '2027-01-04']],
    // Sunday fixtures (times to confirm) and other one-off team days.
    matches: [
      { date: '2026-11-29', start: '11:00', title: 'Match' },
      { date: '2027-02-07', start: '11:00', title: 'Match' },
      { date: '2027-02-21', start: '11:00', title: 'Match' },
      { date: '2027-02-28', start: '11:00', title: 'Match' },
      { date: '2027-03-07', start: '11:00', title: 'Match' },
      { date: '2027-03-14', start: '10:00', title: 'Féile-style home blitz', detail: 'Several short games, like Féile day' },
      { date: '2027-03-21', start: '11:00', title: 'Match' },
      { date: '2027-04-04', start: '11:00', title: 'Match', detail: 'Last tune-up before Féile football' },
      { date: '2027-04-25', start: '11:00', title: 'Match' },
      { date: '2027-05-02', start: '11:00', title: 'Match', detail: 'Last tune-up before Féile camogie' }
    ],
    camps: [
      { from: '2027-03-30', to: '2027-04-01', start: '10:00', end: '13:00', title: 'Easter camp', detail: 'Mornings with the coaches' }
    ]
  };

  // Féile is two separate weekends of equal importance, one per code.
  // Dates from the coaches' key dates sheet (Saturday given; Sunday assumed).
  const WEEKENDS = [
    { code: 'football', name: 'Féile football', from: '2027-04-10', to: '2027-04-11' },
    { code: 'camogie', name: 'Féile camogie', from: '2027-05-08', to: '2027-05-09' }
  ];
  const FEILE_START = WEEKENDS[0].from;
  const FEILE_END = WEEKENDS[WEEKENDS.length - 1].to;
  // The girls' prep programme begins Wed 25 Nov (key dates sheet).
  const PLAN_START = '2026-11-25';
  const VIEW_START = '2026-11-25';

  const PHASES = [
    { key: 'foundation', name: 'Foundation', from: '2026-11-25', to: '2026-12-13', aim: 'Learn every exercise properly and make wall ball a habit.' },
    // The Christmas block, one theme a week (all key 'christmas').
    { key: 'christmas', name: 'Finish the term strong', from: '2026-12-14', to: '2026-12-20', aim: 'Last team session on Wednesday. Hand-eye, quick feet, the club wall and the first team parkrun.' },
    { key: 'christmas', name: 'Christmas week', from: '2026-12-21', to: '2026-12-27', aim: 'A light week: the club wall twice, a jog and some hand-eye. 24 to 27 Dec fully off.' },
    { key: 'christmas', name: 'Keep it ticking over', from: '2026-12-28', to: '2027-01-03', aim: 'Short and fun: a family jog, the wall twice and a benchmark check on Saturday.' },
    { key: 'christmas', name: 'Back in', from: '2027-01-04', to: '2027-01-10', aim: 'Team training is back on Tuesday. Team parkrun Saturday, New Year walk Sunday.' },
    { key: 'build', name: 'Build', from: '2027-01-11', to: '2027-02-28', aim: 'More rounds, harder intervals, skills from longer range.' },
    { key: 'sharp', name: 'Competition prep', from: '2027-03-01', to: '2027-03-28', aim: 'Match-shaped running and skills when tired.' },
    { key: 'taper', name: 'Football peak', from: '2027-03-29', to: '2027-04-09', aim: 'Less work, same speed. Arrive fresh for Féile football.' },
    { key: 'feile', name: 'Féile football', code: 'football', from: WEEKENDS[0].from, to: WEEKENDS[0].to, aim: 'Enjoy it. Everything is done.' },
    { key: 'sharp', name: 'Reset for camogie', from: '2027-04-12', to: '2027-04-25', aim: 'Easy days first, then hurley in hand: sharp touches and match-shaped running.' },
    { key: 'taper', name: 'Camogie peak', from: '2027-04-26', to: '2027-05-07', aim: 'Less work, same speed. Arrive fresh for Féile camogie.' },
    { key: 'feile', name: 'Féile camogie', code: 'camogie', from: WEEKENDS[1].from, to: WEEKENDS[1].to, aim: 'Enjoy it. Everything is done.' }
  ];

  const HOLIDAYS = [
    { from: '2026-10-26', to: '2026-10-30', name: 'Halloween midterm' },
    { from: '2026-12-21', to: '2027-01-05', name: 'Christmas holidays' },
    { from: '2027-02-15', to: '2027-02-19', name: 'February midterm' },
    { from: '2027-03-22', to: '2027-04-02', name: 'Easter holidays' }
  ];

  const BENCHMARKS = ['2027-01-02', '2027-02-27', '2027-04-03'];

  // ---- Christmas block, 15 Dec to 10 Jan ----
  // A fixed day-by-day plan on days with no team session. Nothing is done
  // every day: each day is a different mix, and about 2 club wall sessions a
  // week that the girls arrange themselves in small groups (no coach there).
  // Codes: HE hand-eye ladder, QF quick feet, WALL club wall, J20 jog,
  // J30 family jog, PR team parkrun, WALK New Year walk, test, off, rest.
  const BLOCK_START = '2026-12-14';
  const BLOCK = {
    '2026-12-15': ['HE', 'QF'], '2026-12-17': ['J20', 'HE'], '2026-12-18': ['WALL'], '2026-12-19': ['PR'], '2026-12-20': ['WALL'],
    '2026-12-21': ['WALL'], '2026-12-22': ['J20', 'HE'], '2026-12-23': ['WALL'],
    '2026-12-24': ['off'], '2026-12-25': ['off'], '2026-12-26': ['off'], '2026-12-27': ['off'],
    '2026-12-28': ['J30'], '2026-12-29': ['WALL'], '2026-12-30': ['HE', 'QF'], '2026-12-31': ['WALL'],
    '2027-01-01': ['rest'], '2027-01-02': ['test'], '2027-01-03': ['J20', 'HE'],
    '2027-01-04': ['WALL'], '2027-01-07': ['WALL'], '2027-01-08': ['HE', 'QF'], '2027-01-09': ['PR'], '2027-01-10': ['WALK']
  };
  const _p = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const _dow = d => (new Date(_p(d)).getUTCDay() + 6) % 7 + 1;
  const _hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  // Week of the block, 1 to 4 (clamped), for the hand-eye and juggling levels.
  const blockWeek = d => Math.max(1, Math.min(4, Math.floor((_p(d) - _p(BLOCK_START)) / 864e5 / 7) + 1));

  // The block's day: [{ code, t }]. Holidays and weekends start mid-morning,
  // school days in the evening; the club wall on a school day goes straight
  // after school while it is still bright. Parkrun is 09:30.
  function blockDay(d) {
    const list = BLOCK[d];
    if (!list) return null;
    const free = _dow(d) >= 6 || HOLIDAYS.some(h => d >= h.from && d <= h.to);
    let at = free ? 630 : 1110;
    return list.map(code => {
      const t = code === 'PR' ? '09:30' : code === 'WALL' && !free ? '16:00' : ['off', 'rest', 'WALK'].includes(code) ? 'Any time' : _hm(at);
      const s = session(code, 'christmas', d);
      if (s && /^\d/.test(t)) { const [h, m] = t.split(':'); at = Math.max(at, Math.ceil((+h * 60 + +m + s.mins + (s.kind === 'run' ? 10 : 5)) / 5) * 5); }
      return { code, t };
    });
  }

  // Hand-eye ladder: a sliotar for the feel of it; a tennis ball only for the
  // eyes-closed step. One level a week.
  const HE_LEVELS = {
    one: ['Level 1: throw and catch with your right hand 20 times, then your left 20',
      'Level 2: throw with one hand, catch with the other. 20 each way',
      'Level 3: the same, standing on one foot. Switch feet every 10',
      'Level 4: from 4 m out, alternate hands every throw. 30 throws'],
    extra: ['Level 1: weaker hand only. Longest streak?',
      'Level 2: alternate hands as fast as you can for 30 s',
      'Level 3: clap once before every catch. 20 throws',
      'Level 4: spin around before the catch, one bounce allowed. Then 10 throws with a tennis ball, eyes closed as you throw, open to catch']
  };
  function handEye(level) {
    const i = Math.max(1, Math.min(4, level)) - 1;
    return { title: 'Hand-eye ladder', mins: 15, note: 'A sliotar against a wall, 2 to 3 m out. Soft hands, watch it all the way in.', items: [
      { n: 'Two-hand catches', d: '20 throws and catches, step back 1 m, 20 more' },
      { n: 'One-hand catches', d: HE_LEVELS.one[i] },
      { n: 'Extra challenge', d: HE_LEVELS.extra[i] },
      { n: 'Best streak', d: 'Count your best run of clean catches and write it down. Beat it next time' }
    ] };
  }
  const QUICKFEET = { title: 'Quick feet', mins: 12, note: 'A small space is fine. Soft, quiet landings and full rest between sets.', items: [
    { n: 'Line hops', d: '3 x 20 s forward and back, then side to side' },
    { n: 'Fast feet on the spot', d: '3 x 10 s as fast as you can, 30 s rest' },
    { n: 'Drop and catch', d: 'Someone holds a tennis ball at shoulder height and lets go. Catch it before the second bounce. 10 tries' },
    { n: 'Mirror drill', d: 'Someone moves side to side, you copy them. 4 x 15 s' },
    { n: 'Star touches', d: '4 markers 2 m from the middle: touch each and back. 3 rounds, time the best' },
    { n: '5 m get-up sprints', d: 'Lie face down, get up and sprint 5 m. 5 reps, walk back' }
  ] };
  const WALL_FOOTBALL = { title: 'Football', mins: 10, note: 'Go with one or two teammates and tell a parent where you are. Daylight only.', items: [
    { n: 'Hand passes, both fists', d: '30 in a row with each fist' },
    { n: 'Kick and catch, both feet', d: '10 each foot from 10 m' },
    { n: 'Points at the target', d: 'Hits out of 10, each foot' }
  ] };
  const WALL_CAMOGIE = { title: 'Camogie', mins: 10, note: 'Helmets on.', items: [
    { n: 'First-time ground strikes', d: '30 in a row, both sides' },
    { n: 'Strike and catch', d: 'Target 30 in a row' },
    { n: 'Points, both sides', d: 'Hits out of 10 on each side' }
  ] };
  function jog(m, family) {
    return { title: 'Jog', mins: m + 6, note: 'Talking pace: you can chat the whole way. Walk breaks are fine.', items: [
      { n: 'Brisk walk and leg swings', d: '3 minutes to loosen up' },
      { n: `${family ? 'Family jog' : 'Jog'}, ${m} minutes`, d: family ? 'Bring someone from home and chat the whole way' : 'Talking pace. A park loop is perfect' },
      { n: 'Calf and hamstring stretch', d: '45 s each side' }
    ] };
  }
  const PARKRUN = { title: 'parkrun', mins: 45, note: "St Anne's Park, Saturdays at 9:30. Free: register once on parkrun.ie and bring your barcode.", items: [
    { n: 'Get there by 9:15', d: 'Meet the team at the start' },
    { n: 'parkrun, 5 km', d: 'Run, jog or walk it together. Talking pace is perfect' },
    { n: 'Calf and hamstring stretch', d: '45 s each side' }
  ] };
  const WALK = { title: 'Sponsored New Year walk', detail: 'Bull Island and the Prom, with the team and families. Bring your sponsorship card.' };

  // Challenge of the day: a different one every day of the block, each with a
  // score to beat. None on the days off.
  const CHALLENGES = {
    start: '2026-12-15',
    days: [
      'Keepy-uppy with a football, feet only. What is your best streak?',
      'Sliotar taps on the hurl for 60 s, swapping faces of the bas each tap. How many?',
      'Hand passes off a wall in 30 s, weaker fist only. Count them.',
      'Stand on one leg with your eyes closed. Longest hold on each leg?',
      'Parkrun day: write down your time. It is the one to beat on 9 Jan.',
      'Toe taps on a ball for 30 s. Count every touch.',
      'Walk 20 m bouncing the sliotar on the hurl. Fewest drops wins.',
      'Plank with shoulder taps: how many taps in 30 s?',
      'Ten kicks at a target from 10 m, five each foot. Hits out of 10?',
      null, null, null, null,
      'Teach someone at home the hand pass. Then see who gets more catches in a row.',
      'First-time ground strikes off a wall for 60 s. Count the clean ones.',
      'Ruler drop: someone lets go of a ruler, you catch it. Best of 5, in cm.',
      'Last one of 2026: solo 20 m and back with a football. Fastest clean time?',
      'Write one skill you want to own by Féile and stick it on the fridge.',
      'Benchmark day: beat one of your scores from November.',
      'Throw a sliotar at the wall, catch with your weaker hand. Clean catches out of 20?',
      'Jab lifts on the move: fewest tries to get 10 in a row, each side.',
      'Wall sit: longest hold.',
      'Kick-pass to a wall or a friend from 15 m. Hits out of 10 on each foot.',
      'Skipping, with a rope or without: most skips in 60 s.',
      'Scatter 5 balls or rolled-up socks around you. Bring them back one at a time. Fastest time?',
      'Parkrun: beat your 19 Dec time, or run all the way without stopping.',
      'Count your steps on the New Year walk.'
    ]
  };
  function challengeOf(d) {
    const i = Math.round((_p(d) - _p(CHALLENGES.start)) / 864e5);
    return i >= 0 && i < CHALLENGES.days.length ? CHALLENGES.days[i] : null;
  }

  const WARMUP = {
    title: 'Warm-up', mins: 7, items: [
      { n: 'Skip or jog on the spot', d: '2 minutes' },
      { n: 'Leg swings', d: '10 each way, each leg' },
      { n: 'Walking lunge with a twist', d: '8 each leg' },
      { n: 'Inchworms', d: '5' },
      { n: 'Glute bridges and clams', d: '10 bridges, 10 clams each side' },
      { n: 'Pogo hops then 3 quick 5 m sprints', d: '20 hops, sprint and turn' }
    ]
  };

  const COOLDOWN = {
    title: 'Cool-down', mins: 5, items: [
      { n: 'Hip flexor stretch, half kneeling', d: '45 s each side' },
      { n: 'Hamstring stretch', d: '45 s each side' },
      { n: 'Calf stretch on a step', d: '45 s each side' }
    ]
  };

  const MOBILITY = {
    title: 'Mobility', mins: 10, items: [
      { n: "World's greatest stretch", d: '5 each side' },
      { n: 'Hip flexor stretch, half kneeling', d: '45 s each side' },
      { n: 'Hamstring stretch', d: '45 s each side' },
      { n: 'Thoracic rotations on all fours', d: '8 each side, helps striking' },
      { n: 'Calf stretch on a step', d: '45 s each side' },
      { n: 'Wrist and forearm circles', d: '30 s, helps hurl grip' }
    ]
  };

  function strength(p) {
    const build = p === 'build', sharp = p === 'sharp' || p === 'taper';
    return {
      title: 'Strength circuit', mins: 14,
      note: build || sharp ? '4 rounds, 40 s work and 20 s rest' : '3 rounds, 40 s work and 20 s rest',
      items: [
        { n: 'Squat', d: sharp ? 'Jump squats, soft landings' : build ? 'Slow: 3 seconds down' : 'Bodyweight squat to a chair' },
        { n: 'Split squat', d: build || sharp ? 'Rear foot on the bottom stair' : 'Hands on hips' },
        { n: 'Push-up', d: build || sharp ? 'Floor push-ups' : 'Hands on a step or table' },
        { n: 'Glute bridge', d: build || sharp ? 'One leg, 2 s hold at the top' : 'Both legs' },
        { n: 'Plank', d: build || sharp ? 'With shoulder taps' : 'Forearm plank, 30 s' },
        { n: 'Side plank', d: build || sharp ? 'Full side plank, add a leg lift' : 'Knees down, 20 s each side' },
        { n: 'Hamstrings', d: build || sharp ? 'Assisted Nordic, someone holds your ankles, 4 to 6' : 'Bridge walk-outs, 6' },
        { n: 'Single-leg balance', d: sharp ? 'Catch a ball while balancing' : build ? '30 s eyes closed, each leg' : '30 s each leg' }
      ]
    };
  }

  function speed(p) {
    if (p === 'taper') return { title: 'Speed, short and sharp', mins: 8, note: 'Full rest between reps. Quality only.', items: [
      { n: '10 m sprints', d: '4 reps, walk back' },
      { n: 'Reactive sprint', d: '3 reps, someone points left or right' }
    ] };
    return { title: 'Speed and agility', mins: 12, note: 'Walk back between reps. Speed only counts when fresh.', items: [
      { n: '10 m sprints, different starts', d: '6 reps: standing, lying, side-on' },
      { n: '5-10-5 shuttle', d: '4 reps, cones 5 m apart' },
      { n: 'Footwork on a ladder or chalk line', d: '6 patterns x 2' },
      { n: 'Reactive sprint', d: '3 reps, someone points left or right' },
      { n: 'Jump and stick landing', d: '3 x 5, knees over toes, soft and quiet' }
    ] };
  }

  // Aerobic base: two runs a week of their own, built up a little each week.
  // Thursday is the shorter run, Saturday the longer one. Easy means chat
  // pace: high-level dual players get their hard running at team sessions,
  // so the base comes from easy minutes, not from more sprints.
  const EASY = 'Chat pace: you can talk in full sentences. Effort 5 out of 10. Walk breaks are fine';
  function run(day, p, week) {
    const w = Math.max(0, week);
    const pick = list => list.at(Math.min(w, list.length - 1));
    const plan = {
      thu: {
        foundation: () => ({ mins: pick([15, 15, 18, 18, 20, 20, 20]), main: { n: 'Easy run', d: EASY } }),
        christmas: () => ({ mins: 20, main: { n: 'Easy run', d: EASY } }),
        build: () => ({ mins: 22, main: { n: 'Fartlek run', d: '8 min easy, then 6 x 1 min steady (effort 7) with 1 min easy, then 2 min easy' } }),
        sharp: () => ({ mins: 24, main: { n: 'Match-shaped running', d: '8 min easy, then 2 x 8 min of 15 s sprint, 15 s jog, 30 s walk. 3 min easy between' } }),
        taper: () => ({ mins: 15, main: { n: 'Easy run', d: 'Relaxed and smooth. Finish feeling fresh' } })
      },
      sat: {
        foundation: () => ({ mins: pick([20, 22, 24, 26, 28, 30, 30]), main: { n: 'Long easy run', d: EASY } }),
        christmas: () => ({ mins: 30, main: { n: 'Long easy run', d: 'Chat pace. A park loop, a parkrun or a run with family' } }),
        build: () => ({ mins: pick([30, 32, 35, 35, 38, 40, 30]), main: { n: 'Long easy run', d: EASY } }),
        sharp: () => ({ mins: 30, main: { n: 'Progression run', d: '20 min easy, then 10 min steady (effort 7). Still in control at the end' } }),
        taper: () => ({ mins: pick([20, 15]), main: { n: 'Easy run', d: 'Relaxed. Shorter than usual on purpose' } })
      }
    }[day];
    const r = (plan[p] || plan.foundation)();
    const items = [
      { n: 'Brisk walk and leg swings', d: '3 minutes to loosen up' },
      { n: `${r.main.n}, ${r.mins} minutes`, d: r.main.d },
      { n: '4 strides of 60 m', d: 'Build to about 80% speed, walk back' },
      { n: 'Calf and hamstring stretch', d: '45 s each side' }
    ];
    const note = week >= 0 && p === 'foundation' && day === 'sat' && w > 0 && w < 6 ? `Week ${w + 1}: 2 minutes longer than last week.` : 'Grass or a park path where you can, in proper runners. Sore shins, knees or heels: stop and tell a coach.';
    return { code: 'R', name: r.main.n, sub: `${r.mins} min${r.main.n.startsWith('Long') || r.main.n === 'Easy run' ? ' at chat pace' : ''}`, mins: r.mins + 6,
      blocks: [{ title: 'Run', mins: r.mins + 6, note, items }] };
  }

  function football(p) {
    const far = p === 'build' || p === 'sharp';
    return { title: 'Football wall ball', mins: 13, note: 'Weak side gets double reps. Log your best score.', items: [
      { n: 'Hand-pass wall', d: '3 m out, alternate fists. Target 50 in a row each hand' },
      { n: 'High catch', d: 'Kick high off the wall, jump, catch above the head. 20 clean' },
      { n: 'Kick and catch', d: far ? 'From 15 m, 10 each foot' : 'From 8 to 10 m, 10 each foot' },
      { n: 'Solo run', d: 'Slalom 4 cones and back. 5 runs each foot' },
      { n: 'Toe pick-up on the run', d: '10 each foot' },
      { n: 'Shoot at the chalk square', d: far ? 'From 15 m: hits out of 10 each foot' : 'From 12 m: hits out of 10 each foot' }
    ] };
  }

  function camogie(p) {
    const far = p === 'build' || p === 'sharp';
    return { title: 'Camogie wall ball', mins: 13, note: 'Helmet on. Left and right grip every drill.', items: [
      { n: 'Ground strike to wall', d: 'First time back. Target 30 in a row, both sides' },
      { n: 'Pull and catch', d: 'Strike from the hand, catch. Target 50 in a row' },
      { n: 'First-time overhead pull', d: '20 in a row' },
      { n: 'Jab lift and roll lift', d: '10 each side on the move' },
      { n: 'Solo, sliotar on the hurl', d: 'Carry 20 m, bounce to hand after 4 steps. 5 runs' },
      { n: 'Point shooting', d: far ? 'From 20 m: hits out of 10, both sides' : 'From 15 m: hits out of 10, both sides' }
    ] };
  }

  const WALL21 = { title: 'Wall 21', mins: 10, note: 'Alone or with a sibling.', items: [
    { n: 'Alternate a football kick and a camogie strike at the chalk target', d: 'A hit scores 1, a clean catch after scores 1 more. First to 21' }
  ] };

  const TEST = { title: 'Benchmark test', mins: 25, note: 'Write your scores on the card on the fridge. Only beat your own last score.', items: [
    { n: 'Plank hold', d: 'Max time, cap 2 minutes' },
    { n: 'Standing broad jump', d: 'Best of 3, in cm' },
    { n: '5-10-5 shuttle', d: 'Best of 2, in seconds' },
    { n: 'Football wall ball', d: 'Hand passes in a row in 60 s' },
    { n: 'Camogie wall ball', d: 'Pull and catch in a row in 60 s' }
  ] };

  const MATCHPREP = { title: 'Match prep touches', mins: 15, note: 'Light. Leave the legs fresh for tomorrow.', items: [
    { n: 'Hand passes and high catches off the wall', d: '5 minutes' },
    { n: 'Ground strikes and pull and catch', d: '5 minutes' },
    { n: 'Free-kick and point routine', d: '5 each, full routine every time' }
  ] };

  function session(code, p, d) {
    const s = {
      HE: { name: 'Hand-eye ladder', sub: 'A sliotar and a wall', blocks: [handEye(d ? blockWeek(d) : 1)] },
      QF: { name: 'Quick feet', sub: 'Reaction and agility in a small space', blocks: [QUICKFEET] },
      WALL: { name: 'Club wall with friends', sub: 'Suggested day, or any day that suits your group', blocks: [WALL_FOOTBALL, WALL_CAMOGIE, WALL21] },
      J20: { name: 'Jog at talking pace', sub: '20 minutes', kind: 'run', blocks: [jog(20)] },
      J30: { name: 'Family jog', sub: '30 minutes at talking pace', kind: 'run', blocks: [jog(30, true)] },
      PR: { name: 'Team parkrun', sub: "St Anne's Park, 5 km", kind: 'run', blocks: [PARKRUN] },
      A: { name: 'Home session A', sub: 'Strength + football', blocks: [WARMUP, strength(p), football(p), COOLDOWN] },
      B: { name: 'Home session B', sub: 'Speed + camogie', blocks: [WARMUP, speed(p), camogie(p), COOLDOWN] },
      C: { name: 'Home session C', sub: 'Dual skills after the run', blocks: [WALL21, COOLDOWN] },
      M: { name: 'Mobility', sub: '10 minutes, easy', blocks: [MOBILITY] },
      T: { name: 'Taper sharpener', sub: 'Short, fast, fresh', blocks: [WARMUP, speed('taper'), MATCHPREP] },
      P: { name: 'Match prep', sub: 'Light touches', blocks: [MATCHPREP] },
      test: { name: 'Benchmark test', sub: 'See how far you have come', blocks: [WARMUP, TEST] }
    }[code];
    if (!s) return null;
    s.code = code;
    s.kind = s.kind || 'home';
    s.mins = s.blocks.reduce((t, b) => t + b.mins, 0);
    return s;
  }

  // Development groups. Coaches put each girl in one or more groups per code
  // (on her card); she taps the same ones under My groups in the diary, saved
  // on her phone only. The diary never knows who is in which group.
  // Each group has a few 10-minute drills that take turns week by week.
  // Football groups show on football home nights (sessions A and F), camogie
  // groups on camogie home nights (B and C).
  const GROUPS = [
    { id: 'ball', name: 'Ball skills', about: 'Clean catching, passing and striking off both sides' },
    { id: 'speed', name: 'Speed & power', about: 'Quick first steps and strong, safe landings' },
    { id: 'score', name: 'Scoring', about: 'Turning chances into scores' },
    { id: 'win', name: 'Winning the ball', about: 'Tackling, hooking and blocking to win it back' }
  ];
  const G = (title, note, items) => ({ title, mins: 10, note, items: items.map(([n, d]) => ({ n, d })) });
  const DRILLS = {
    football: {
      ball: [
        G('Two-touch wall work', 'Other side first, then your favourite side.', [['Hand-pass wall, other fist', '30 in a row'], ['Kick and catch, other foot', '15 from 10 m'], ['Bounce and solo on the spot', '20 touches, swap feet each time'], ['Catch above the head', '10 high balls off the wall, two-foot landing']]),
        G('Quick hands', 'Fast and clean beats hard and wild.', [['Hand-pass wall from 2 m', '60 s, count clean catches'], ['Ball drop and pick-up', '10 toe pick-ups each foot, walking then jogging'], ['Turn and pass', 'Back to the wall, turn on the call, pass. 10 each way']]),
        G('Pass on the move', 'Look up before every pass.', [['Kick-pass to a target', '10 each foot, 15 m, on the move'], ['Solo, bounce, hand-pass', '5 runs of 20 m'], ['Catch, turn, kick', '10 off the wall, turning both ways']])
      ],
      speed: [
        G('First three steps', 'Full rest between reps. Quality only.', [['Falling starts', '6 x 10 m, walk back'], ['Side shuffle and go', '4 each way: shuffle 3 m, sprint 10 m'], ['Jump and stick landing', '2 x 5, knees over toes, soft and quiet']]),
        G('Bounce and react', 'Light and quick feet.', [['Line hops', '3 x 20 s forward-back, then side to side'], ['Reactive sprint with a ball', '5 reps: someone calls a side, pick up and go'], ['Single-leg hop and hold', '5 each leg, hold 2 s']]),
        G('Change of direction', 'Low hips into the turn, push off hard.', [['5-10-5 shuttle', '4 reps'], ['Zig-zag with a ball in hand', '4 runs through 5 cones'], ['Skips for height', '2 x 20 m']])
      ],
      score: [
        G('Five from five angles', 'Write down your score out of 10.', [['Set up', 'Five markers in a fan, 13 m out'], ['Shoot', 'Two from each marker, one each foot'], ['Score', 'How many of 10? Beat it next week']]),
        G('Score on the run', 'Pick your spot before you strike.', [['Solo and shoot', '5 runs from 25 m, shoot from 15 m'], ['Point from the hand', '10 each foot from 13 m'], ['Pressure kick', 'One kick to end the session. Make it count']]),
        G('Free-kick routine', 'Same routine every single time.', [['Routine', 'Steps back, breath, pick a target'], ['Frees', '10 from 13 m, then 5 from 20 m'], ['Score', 'Write down how many went over']])
      ],
      win: [
        G('Shadow tackling', 'Feet first: get side-on before you tackle.', [['Jockey', 'Stay low and side-on, 4 x 15 s'], ['Near-side shoulder', 'Walk-through with a partner, 10 each side'], ['Flick the ball', 'Partner bounces, you flick it away, 10 each hand']]),
        G('Stay with your player', 'Eyes on the ball, body between her and goal.', [['Mirror drill', 'Partner moves, you mirror, 4 x 20 s'], ['Back-pedal and turn', '4 x 10 m'], ['Block down', 'Partner kicks slowly, hands up to block, 10 reps']]),
        G('Win it back', 'Go hard for 5 seconds after losing the ball.', [['Recover run', 'Sprint 10 m to get goal-side, 6 reps'], ['Hook the hand-pass', 'Partner hand-passes, you get a hand in, 10 reps'], ['Pick-up under pressure', '10 loose balls, toe pick-up, partner chasing']])
      ]
    },
    camogie: {
      ball: [
        G('Two-side wall ball', 'Helmet on. Other grip first.', [['Ground strike to wall', '30 in a row, left grip then right'], ['Pull and catch', '30 in a row'], ['Bounce on the hurl', '60 s on both faces of the bas']]),
        G('Clean lifts', 'Hands soft, eyes on the sliotar.', [['Jab lift on the move', '10 each side'], ['Roll lift', '10 each side'], ['Lift and strike', '10 to the wall, left then right']]),
        G('First-time touch', 'Let the hurl do the work.', [['First-time overhead pull', '20 in a row'], ['Ground stroke both sides', '20 each side'], ['Catch above the head', '10 high balls, hand protected']])
      ],
      speed: [
        G('First three steps', 'Full rest between reps. Quality only.', [['Falling starts, hurl in hand', '6 x 10 m, walk back'], ['Side shuffle and go', '4 each way: shuffle 3 m, sprint 10 m'], ['Jump and stick landing', '2 x 5, knees over toes, soft and quiet']]),
        G('Bounce and react', 'Light and quick feet.', [['Line hops', '3 x 20 s forward-back, then side to side'], ['Reactive sprint to a sliotar', '5 reps: someone calls a side, lift and go'], ['Single-leg hop and hold', '5 each leg, hold 2 s']]),
        G('Change of direction', 'Low hips into the turn, push off hard.', [['5-10-5 shuttle', '4 reps, hurl in hand'], ['Solo through cones', '4 runs through 5 cones'], ['Skips for height', '2 x 20 m']])
      ],
      score: [
        G('Five from five angles', 'Write down your score out of 10.', [['Set up', 'Five markers in a fan, 15 m out'], ['Strike', 'Two from each marker, both sides'], ['Score', 'How many of 10? Beat it next week']]),
        G('Score on the run', 'Pick your spot before you strike.', [['Solo and strike', '5 runs from 30 m, strike from 20 m'], ['Point from the hand', '10 each side from 15 m'], ['Pressure point', 'One strike to end the session. Make it count']]),
        G('Free routine', 'Same routine every single time.', [['Routine', 'Lift, settle, pick a target'], ['Frees', '10 from 15 m, then 5 from 25 m'], ['Score', 'Write down how many went over']])
      ],
      win: [
        G('Hook and block', 'Get your hurl in first, keep it safe.', [['Hook', 'Partner swings slowly, you hook from behind, 10 each side'], ['Block', 'Partner strikes slowly, hurl up to block, 10 each side'], ['Jockey', 'Stay low and side-on, 4 x 15 s']]),
        G('Stay with your player', 'Eyes on the sliotar, body goal-side.', [['Mirror drill, hurl in hand', '4 x 20 s'], ['Back-pedal and turn', '4 x 10 m'], ['Flick the sliotar off the hurl', 'Partner solos, you flick, 10 reps']]),
        G('Win it back', 'Go hard for 5 seconds after losing the ball.', [['Recover run', 'Sprint 10 m to get goal-side, 6 reps'], ['Ground ball battle', 'Lift a loose sliotar first, 10 reps with a partner'], ['Shoulder to shoulder', 'Walk-through, fair side-on contact, 10 each side']])
      ]
    }
  };
  // What a girl does for one of her groups on day d, or null.
  function groupDrill(code, id, week) {
    const list = DRILLS[code] && DRILLS[code][id];
    return list ? list[((week % list.length) + list.length) % list.length] : null;
  }

  // Habits take turns: two a day, and none two days in a row, so nothing is
  // the same every day. Juggling moves up a level each week of the block.
  const JUGGLE = ['One ball: throw it in an arc from hand to hand at eye height. 30 clean throws',
    'Two balls: first in one hand, then swapping hand to hand. 20 clean swaps',
    'Three balls: throw, throw, throw, catch. Count your clean catches',
    'Three-ball juggle: how many catches in a row? Beat your best'];
  const HABITS = [
    { id: 'water', n: 'Water bottle with you all day', d: 'Sip through the day and refill' },
    { id: 'juggle', n: 'Juggling', d: JUGGLE[0], v: 'https://www.youtube.com/results?search_query=' + encodeURIComponent('learn to juggle 3 balls for beginners') },
    { id: 'sleep', n: '9 hours sleep', d: 'Sleep is when you grow and recover. Phone out of the bedroom helps' },
    { id: 'breakfast', n: 'Breakfast to fuel the day', d: 'Something to eat before you head out, even on a day off' },
    { id: 'stretch', n: '5-minute stretch before bed', d: 'Hips, hamstrings, calves' }
  ];
  function habitsFor(d) {
    const n = Math.round(_p(d) / 864e5);
    return [n % 5, (n + 2) % 5].map(i => HABITS[i]).map(h => h.id === 'juggle' ? { ...h, d: JUGGLE[blockWeek(d) - 1] + '. Tennis balls or rolled-up socks' } : h);
  }

  // "Watch" links for each exercise and drill. Where the GAA's own Activate
  // warm-up videos cover it, link those; otherwise a YouTube search worded to
  // find a good demo (GAA coaching channels, physios), so links never go dead.
  const ACTIVATE = {
    run: 'https://ulster.gaa.ie/activate/training-videos/phase1/',
    strength: 'https://ulster.gaa.ie/activate/training-videos/phase2/',
    agility: 'https://ulster.gaa.ie/activate/training-videos/phase3/'
  };
  const WATCH = {
    'Leg swings': { u: ACTIVATE.strength, by: 'GAA Activate' },
    'Squat': { u: ACTIVATE.strength, by: 'GAA Activate' },
    'Split squat': { u: ACTIVATE.strength, by: 'GAA Activate' },
    'Plank': { u: ACTIVATE.strength, by: 'GAA Activate' },
    'Plank hold': { u: ACTIVATE.strength, by: 'GAA Activate' },
    'Side plank': { u: ACTIVATE.strength, by: 'GAA Activate' },
    'Hamstrings': { u: ACTIVATE.strength, by: 'GAA Activate' },
    'Jump and stick landing': { u: ACTIVATE.run, by: 'GAA Activate' },
    'Footwork on a ladder or chalk line': { u: ACTIVATE.agility, by: 'GAA Activate' },
    'Skip or jog on the spot': { q: 'skipping rope basics for beginners' },
    'Walking lunge with a twist': { q: 'walking lunge with rotation exercise demo' },
    'Inchworms': { q: 'inchworm exercise how to' },
    'Glute bridges and clams': { q: 'glute bridge and clamshell exercise physio' },
    'Pogo hops then 3 quick 5 m sprints': { q: 'pogo hops exercise youth athletes' },
    'Push-up': { q: 'incline push up to full push up progression' },
    'Glute bridge': { q: 'single leg glute bridge exercise physio' },
    'Single-leg balance': { q: 'single leg balance exercise ACL prevention' },
    '10 m sprints, different starts': { q: 'acceleration sprint starts drill youth' },
    '10 m sprints': { q: 'acceleration sprint technique youth' },
    '5-10-5 shuttle': { q: '5-10-5 pro agility shuttle how to' },
    'Reactive sprint': { q: 'reactive agility drill youth athletes' },
    'Standing broad jump': { q: 'standing broad jump test how to' },
    "World's greatest stretch": { q: "world's greatest stretch how to" },
    'Hip flexor stretch, half kneeling': { q: 'half kneeling hip flexor stretch physio' },
    'Hamstring stretch': { q: 'hamstring stretch physio demo' },
    'Calf stretch on a step': { q: 'calf stretch on a step' },
    'Calf and hamstring stretch': { q: 'calf and hamstring stretch after running' },
    'Thoracic rotations on all fours': { q: 'quadruped thoracic rotation exercise' },
    'Wrist and forearm circles': { q: 'wrist mobility warm up' },
    'Brisk walk and leg swings': { q: 'leg swings dynamic warm up runners' },
    'Easy run': { q: 'easy running pace talk test explained' },
    'Long easy run': { q: 'easy running pace talk test explained' },
    'Fartlek run': { q: 'fartlek run explained beginners' },
    'Progression run': { q: 'progression run explained' },
    'Match-shaped': { q: 'GAA conditioning repeated sprint drill' },
    'Match-shaped running': { q: 'GAA conditioning repeated sprint drill' },
    '4 strides of 60 m': { q: 'running strides drill explained' },
    'Hand-pass wall': { q: 'gaelic football hand pass technique wall' },
    'High catch': { q: 'gaelic football high catch technique' },
    'Kick and catch': { q: 'gaelic football kicking drill against wall' },
    'Solo run': { q: 'gaelic football solo run technique' },
    'Toe pick-up on the run': { q: 'ladies gaelic football toe pick up technique' },
    'Shoot at the chalk square': { q: 'gaelic football shooting technique kick pass' },
    'Hand passes and high catches off the wall': { q: 'gaelic football wall drills' },
    'Free-kick and point routine': { q: 'gaelic football free kick routine technique' },
    'Ground strike to wall': { q: 'camogie ground strike drill wall' },
    'Pull and catch': { q: 'hurling wall ball strike and catch drill' },
    'First-time overhead pull': { q: 'hurling overhead pull technique' },
    'Jab lift and roll lift': { q: 'camogie jab lift roll lift technique' },
    'Solo, sliotar on the hurl': { q: 'camogie solo run technique' },
    'Point shooting': { q: 'camogie point scoring technique from hand' },
    'Ground strikes and pull and catch': { q: 'hurling wall ball drills' },
    'Football wall ball': { q: 'gaelic football hand pass technique wall' },
    'Camogie wall ball': { q: 'hurling wall ball strike and catch drill' },
    'Two-hand catches': { q: 'wall ball catching drill hand eye coordination' },
    'One-hand catches': { q: 'one hand wall ball catching drill hand eye coordination' },
    'Extra challenge': { q: 'hand eye coordination wall ball drills progression' },
    'Line hops': { q: 'line hops agility drill' },
    'Fast feet on the spot': { q: 'fast feet drill on the spot' },
    'Drop and catch': { q: 'ball drop reaction drill' },
    'Mirror drill': { q: 'mirror drill agility partner' },
    'Star touches': { q: 'star agility drill cones' },
    '5 m get-up sprints': { q: 'get up and sprint drill' },
    'Hand passes': { q: 'gaelic football hand pass technique wall' },
    'Points at the target': { q: 'gaelic football point kicking technique' },
    'First-time ground strikes': { q: 'camogie ground strike drill wall' },
    'Strike and catch': { q: 'hurling wall ball strike and catch drill' },
    'Points': { q: 'camogie point scoring technique from hand' },
    'Jog': { q: 'easy running pace talk test explained' },
    'Family jog': { q: 'easy running pace talk test explained' },
    'parkrun': { q: 'parkrun first time what to expect' },
    'Alternate a football kick and a camogie strike at the chalk target': { q: 'GAA wall ball skills at home' }
  };
  function watch(name) {
    const w = WATCH[name] || WATCH[name.split(',')[0]];
    if (!w) return null;
    return w.u ? { url: w.u, by: w.by } : { url: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(w.q), by: 'YouTube' };
  }

  // Eating well: principles, not menus. No dieting language.
  const EATING = [
    { t: 'Eat regularly', d: 'Three meals and a couple of snacks. Breakfast matters most on school days.' },
    { t: 'Fuel before you play', d: 'Have a meal or a snack in the few hours before training or a match.' },
    { t: 'Refuel after', d: 'Eat something within about an hour of finishing. A normal dinner counts.' },
    { t: 'Build a mixed plate', d: 'Some carbs for energy, some protein to repair, and plenty of colour from fruit and veg.' },
    { t: 'Drink water', d: 'Through the day, and bring a bottle to every session. Energy drinks are not for under-16s.' },
    { t: 'Iron and calcium', d: 'Girls your age need lots of both: meat, eggs, beans and greens for iron; milk, yogurt and cheese for calcium.' },
    { t: 'Plenty of fuel', d: 'You play two codes, so you need plenty of fuel every day. Every food has its place. Any questions or worries about food? Talk to a parent or coach.' }
  ];

  const FOOD_TIPS = [
    'Big training week? You need more fuel, so listen to your hunger.',
    'Have a water bottle with you all day today.',
    'Try to get a colourful plate at dinner.',
    'A snack after school makes evening training feel easier.',
    'Some protein at breakfast keeps you going until lunch.',
    'Eat something within an hour of finishing training.',
    'Sleep and food are when you get fitter. Training is just the start.',
    'Fruit is the easiest snack there is. Grab one on the way out.'
  ];

  return { TEAM_CODE, TEAM, GROUPS, groupDrill, WEEKENDS, FEILE_START, FEILE_END, PLAN_START, VIEW_START, PHASES, HOLIDAYS, BENCHMARKS, BLOCK, blockDay, blockWeek, handEye, QUICKFEET, WALL_FOOTBALL, WALL_CAMOGIE, WALL21, jog, PARKRUN, WALK, CHALLENGES, challengeOf, HABITS, habitsFor, EATING, FOOD_TIPS, session, run, watch };
})();
