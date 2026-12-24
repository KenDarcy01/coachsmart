# CoachSmart — AI Session Briefing

## Branding
| Token | Hex |
|---|---|
| Green (primary accent) | `#87c232` |
| Black (dark background) | `#14181b` |
| Black (card/surface) | `#1e222b` |
| White (text/foreground) | `#f1f4f8` |
| Grey (muted text) | `#a1a1a2` |

## What This App Is
CoachSmart is a **GAA (Gaelic Athletic Association) coaching management app** for ~1,000 active users. It manages events, attendance, car pools, match squads, match reports, team rosters, notifications, and payments for GAA clubs across Ireland.

## Two App Surfaces
| Surface | Tech | Status |
|---|---|---|
| Native iOS | FlutterFlow → TestFlight | Active dev / latest build |
| PWA | FlutterFlow web build → deployed directly from FlutterFlow | Months behind; being updated |

The **website** (not PWA) is deployed automatically when code is pushed to `main` via `.github/workflows/firebase-deploy.yml` — it deploys `website/` and `webviews/` to Firebase Hosting (project: `coach-smart-new-mpqa5l`). The PWA is deployed separately and directly from FlutterFlow.

## Git Workflow — AGREED PROCESS (do not change without discussion)

### How it works
Claude commits to the dev branch, then merges directly to `main` via git commands. There is **no GitHub Actions workflow that does the merge** — Claude does it manually. Once code lands on `main`, two path-triggered workflows fire automatically based on *which files changed*:

| Workflow | File | Triggers when |
|---|---|---|
| Firebase deploy | `firebase-deploy.yml` | `website/**`, `webviews/**`, `clontarf-gaa/**` |
| Supabase deploy | `deploy-supabase-functions.yml` | `supabase/functions/**`, `supabase/migrations/**` |

If only Supabase files changed, only the Supabase workflow runs. If only website files changed, only Firebase runs. **Never both unless both paths changed.**

### Merge commands (run in Claude Code session)
Always pass `-m` with a descriptive message — this becomes the GitHub Actions workflow run title, so it must summarise what changed (not just say "Merge branch …").

```bash
git checkout main
git pull origin main
git merge origin/claude/review-coachsmart-repo-HHk5i -m "describe the change here"
git push origin main
git checkout claude/review-coachsmart-repo-HHk5i
```

### Rules — DO NOT BREAK THESE
- **Never create a GitHub Actions workflow to automate the merge** — this was tried on 2026-08-19 (`merge-and-deploy.yml`) and caused Firebase to deploy on every push regardless of what changed. It was removed. The merge is Claude's job, not a workflow's.
- **Never add `--include-all` to `supabase db push`** — this re-runs already-applied migrations and causes duplicate key errors on `schema_migrations`.
- **Migration file timestamps must not collide** with existing files in `supabase/migrations/`. Always check for a file with the same timestamp prefix before creating a new migration. New migrations should use today's date (format: `YYYYMMDDNNNNNN`).
- **Develop on**: `claude/review-coachsmart-repo-HHk5i`
- **Deploy via**: `main`

## Merging to Main from Codespace
The Claude Code environment and the Codespace are separate — branches created here don't exist locally in the Codespace. When merging from the Codespace, always use `origin/` to reference the remote branch:

```bash
git pull origin main
git merge origin/claude/review-coachsmart-repo-HHk5i
git push origin main
```

Then apply migrations:
```bash
supabase db push
```

## Branch Structure — IMPORTANT
| Branch | Owner | Contents |
|---|---|---|
| `main` | Us | `supabase/`, edge functions, migrations, `website/`, `webviews/` |
| `flutterflow` | FlutterFlow | Flutter project at **root** — `lib/`, `ios/`, `pubspec.yaml` etc. This is the authoritative Flutter source |

**Rules:**
- FlutterFlow pushes to `flutterflow` branch — never delete this branch
- Custom Dart code lives at `lib/custom_code/` on the `flutterflow` branch
- The `flutterflow/` subfolder on `main` is unused — not part of any deploy pipeline
- Supabase migrations and edge functions are committed to `main` only
- **NEVER push custom widget/action Dart code to the `flutterflow` branch** — FlutterFlow owns that branch and overwrites it. When custom Dart code changes, print the updated code in the chat and the user pastes it directly into FlutterFlow's custom widget/action editor. Keep a copy of the current code in `lib/custom_code/` on `main` for reference only.
- **ALWAYS print the FULL Dart file in chat after any change to a custom action or widget** — even a one-line fix. The user cannot see diffs; they need the complete code to paste into FlutterFlow. Never just describe the change or show a snippet.

## Drill pictures and animations
Before drawing or animating any game, read `website/drills/DRILL-RULES.md` (Ken's standing rules: receivers never stop, always run through the pass; no hurleys; club colour v white; set-up pictures without arrows).

## Voice input rule (Ken, 2026-12-24)
Anywhere a user talks to the app, the words go through Gemini (`tidy-speech`) before they read them back. The words are tidied while they are still speaking (`V3LiveTidy`, Ken 2026-12-24). In v3 always use `showV3VoiceSheet` (or `V3VoiceBar` for a one-line chat input) with a `V3SpeechTidy` context; never open the mic directly from a screen. The score keeper is the one exception: `score-voice` turns speech into scores to confirm.

## Stack
- **Frontend**: FlutterFlow (Dart/Flutter) — source in `flutterflow/`
- **Backend**: Supabase (PostgreSQL + Auth + Storage)
- **Edge Functions**: 20 Deno/TypeScript functions in `supabase/functions/`
- **Hosting**: Firebase Hosting (website + PWA)
- **Migrations**: `supabase/migrations/` — apply with `supabase db push` from Codespace

## Key Integrations
- **Stripe**: Payments for club events (`create-checkout-session`, `stripe-webhook-listener`, `create_stripe_payment_intent`)
- **Firebase FCM**: Push notifications (`send-push-notification`, `cron_push_batch_notifications`, `trigger-push-notification`)
- **Google Sheets**: Export match squads (`create_google_sheet_squads`, `get-google-token`)
- **Email**: Event reminders + match reports + attendance change alerts (`event_email_reminder`, `event_match_report_email`, `send-email`, `send-change-of-attendance`)
- **pg_cron**: Scheduled notification dispatch (`check_and_send_notifications` → `cron_batch_notification_send`)

## Database Schema (Key Tables)
```
users ──< user_member_link >── members ──< member_team_link >── teams ──< clubs
                                                 │
                                    member_team_role_link → roles
                                    member_squad_link → squads
                                                 │
teams ──< events ──< event_attendance (member responses)
events ──< match_squads ──< match_squad_details
events ──< car_pool ──< car_pool_detail
events ──< match_reports ──< match_scores
users ──< notifications
```

Codes: `clubs ──< club_code_link >── event_codes`. A `club_code_link` row with `team_id` NULL applies to every team at the club; with `team_id` set it applies to that team only (e.g. S&C). A player's squad is stored per code in `member_squad_link.code_id`.

Sports (multi-sport, 2026-11-13): `sport` is 1 GAA, 2 Soccer, 3 Rugby; a club has one sport (`clubs.sport_id`) and each code has one (`event_codes.sport_id`, NULL for "-" and S&C, which suit any sport). v3 reads sport settings (score style, wording, later score types, lineups, games) from `app/lib/v3/sport/v3_sport.dart`; unknown falls back to GAA. Games have a sport too (`games.sport_id`, default 1, set on insert by trigger `games_set_sport` from the codes or the club); a RESTRICTIVE select policy `games_sport_visible` shows soccer/rugby games only to members of a club of that sport, so GAA (v2) lists are unchanged. v2 never reads the sport columns.

Full table list: `clubs`, `teams`, `events`, `event_types`, `event_codes`, `event_attendance`, `event_response_type`, `members`, `users`, `user_member_link`, `member_team_link`, `member_team_role_link`, `roles`, `squads`, `member_squad_link`, `car_pool`, `car_pool_detail`, `notifications`, `reminders`, `match_squads`, `match_squad_details`, `match_reports`, `match_scores`, `match_scores_details`, `match_score_types`, `games`, `game_ages`, `invitations`, `legacy_users`, `event_user_payment`, `event_user_member_payment`, `sport`, `team_roles_link`, `club_code_link`.

Club lotto (web first, 2026-10-18): `lotto_clubs`, `lotto_admins`, `lotto_players`, `lotto_tickets`, `lotto_payments`, `lotto_draws`, `lotto_entries`, `lotto_winners` (RLS on, no policies; only the `lotto` and `lotto-webhook` edge functions touch them). Public page `website/lotto/index.html` at coachsmart.app/lotto/<slug>, admin at coachsmart.app/lotto/admin.html. Money goes straight to the club's Stripe Connect account in `clubs.stripe_account_id`, which is shared by all club payments (membership will use it too); helpers in `supabase/functions/_shared/stripe-connect.ts`.

Scouting reports (2026-10-18, reworked 2026-10-19): `webviews/scouting.html` + `scouting` edge function build an opposition report from the season store (`gaa_games`). The page opens on a picker for the opposition only: club, then age, code, division and team (no our-team step); a match event is optional (FlutterFlow passes `eventId`, the browser needs none). Managers (role 100+) only; gated by `teams.scouting` (default off) or `users.ai_features`. A side is a team in one competition (LGFA lists every team of a club under one name), so the division pick identifies the team; a "Results to include" choice (`scouting_reports.scope`) then covers either just that competition or the whole year: that league division plus every cup, shield, championship and knockout competition, never another league division, a championship or cup naming a division number counts only when it matches the picked division's number, and one with no number only when two thirds of its sides play in that division. Sections: season tiles, last 5, home/away, AI short version, margin chart, scored v conceded chart, goals v points, every game (with competition), same opponents v our club, their games v us, a table per competition, coach notes; match reports are left out for now (Ken, 2026-10-19). `scouting_reports` is one row per our club + opposition side (`pair_key`, `comp_id`, optional `event_id`, shared coach notes, cached AI summary), RLS on, no policies; `our_team`/`our_comp_id` are legacy and unused. `clubs.gaa_club_id` links a club to `gaa_clubs`. FlutterFlow opens `/webviews/scouting.html?token=<jwt>&eventId=<id>`; in a browser coachsmart.app/webviews/scouting.html signs in with the CoachSmart login.

## Role System
Roles have a `role_level` and `role_grade`. Grade 100 = admin/management, grade 10 = player/athlete. `role_level` determines what data a user can see within the team hierarchy.

## RPC Functions (31 total — all SECURITY DEFINER)
All functions have `SET search_path = 'public'` pinned (migration `20260521140722`).

**Actively called from app:**
`get_user_home_events`, `get_user_event_details`, `get_team_members_by_role`, `get_user_notifications`, `get_event_car_pools`, `get_user_event_create_detail`, `get_event_attendance_by_role`, `get_event_attendance_by_role_v2`, `get_event_attendance_summary_by_role_and_squad_v2`, `get_event_attendance_summary_by_role`, `get_events_list`, `get_full_car_pool_details`, `get_event_admin_detail`, `get_user_team_summary`, `get_user_event_edit_detail`, `get_updated_event_code`

**Infrastructure only (pg_cron / triggers / RLS):**
`check_and_send_notifications`, `handle_new_user`, `notify_admins_attendance_change`, `is_owner_of_member_team_role`

**Called from edge functions:**
`get_unresponded_events`, `get_unresponded_events_v2`

**Candidate for removal (wrapper defined, never invoked):**
`get_user_clubs (parameterised)`, `get_event_attendance_summary_by_role_and_squad`, `get_event_attendance_details`, `get_event_context_and_next_code`, `get_single_user_event`, `create_match_squad_from_attendance`, `create_new_member_by_code`, `populate_event_notifications`, `get_member_match_stats`, `get_member_match_stats_detail`

## Security Work In Progress (pre-App Store)
| # | Fix | Status |
|---|---|---|
| 1 | Pin `search_path` on all SECURITY DEFINER functions | **Done** (migration `20260521140722`) |
| 2 | Enforce `auth.uid()` on 13 "my data" RPC functions | **Rolled back** — PWA doesn't send JWT. Re-apply after PWA update (`20260521160000`). Rollback is `20260521170000`. |
| 3 | Team-membership guard on event-based RPCs | Pending |
| 4 | JWT validation on 9 HIGH-risk edge functions | Pending |
| 5 | Drop 30 unused DB views | Pending |
| 6 | Replace `view_match_squads` in 3 export edge functions + drop | Pending |

## Known Issues / Deferred
- Hardcoded `service_role` JWT in `check_and_send_notifications()` — deferred by owner
- `send-email` edge function is an open relay (no auth check)
- `get-google-token` accessible without authentication

## Important Constraints
- **Production app with ~1,000 users** — all migrations must be safe and non-breaking
- PWA is months behind native app — any change that relies on JWT auth breaks PWA until it is republished
- Goal: **no DB views** (31 exist; only `view_match_squads` is in active use)
- Goal: **clean RLS** before App Store submission
