# Changelog

## 1.8.2

### Added (TMS-6973)

- `list_expense_types`: `receiptRequired` says whether a receipt of the type needs a file.
- `create_expense`: the preview refuses a receipt without a file when its type requires one, before the SMS code is
  used, as the API does when the group is sent. Against an older API the field is missing and nothing changes.

## 1.8.1

### Fixed (TMS-6380)

- `change_leave_request`: the new days of the preview are written like the current ones (`2026-12-28 09:00`); the API's
  `+00:00` made assistants read them three hours late.
- A day that is not in the calendar (30 February) is refused in every tool before a preview or an SMS code.
- `request_missed_scan`: the preview refuses a time in the future and a day outside `limits.maxDaysBack`, as the API
  would after the confirmation.
- `send_goals_to_approval`: `WEIGHT_TOTAL_MUST_BE_100` and `MINIMUM_GOAL_COUNT_NOT_REACHED` are explained in plain words.

## 1.8.0

The calendar tools call `GET /calendar/layers`, `GET /calendar/events` (TMS-5590) and `POST /calendar/entries`
(TMS-5593), new in the Teamso API with the calendar epic (TMS-5589). Against an older API, or with the calendar
module switched off, they answer with the API's error.

### Added

- A `calendar` toolset (TMS-5601) for "what is in my calendar this week" ("bu hafta takvimimde ne var", "yarın
  toplantım var mı", "önümüzdeki hafta ekibimde kim izinli"):
  - `calendar_events`, read only: the caller's calendar grouped by day (`GET /calendar/events`), default today and
    the next 7 days, at most 92 days (`end` is included; the tool sends the API its exclusive end). `scope` `me`
    (default), `team` or `all`; a scope the caller cannot use is answered as `me` and said so. `layers` takes codes
    from `GET /calendar/layers` (no fixed list in the package; codes the caller cannot see are skipped and listed).
    `person` keeps one colleague of the scope (Turkish-insensitive, any word order or initials; scope `team` by
    default) and asks the API again for that person only when the list was cut. Each record is listed once, on its
    first day in the range, with its days, times, person, status (`CONFIRMED`, `PENDING`), place and small details;
    `truncated` and `failedLayers` are passed on. A masked leave carries only the person, the dates and "İzinli".
  - `calendar_layers`, read only: the layers the caller sees with their scopes and default state, the usable scopes,
    what the caller may create and the time zone.
  - `add_reminder` (additive write): a personal reminder (`kind: REMINDER`, all day or at a time, notify 0, 10, 60
    or 1440 minutes before; an all day reminder counts from 09:00). Without `confirm: true` it previews (and checks
    that the caller may create reminders); with it the reminder is saved. Past moments are flagged.
- 403 `MODULE_DISABLED`, `CALENDAR_RANGE_TOO_LONG` and the reminder refusals (500 upcoming reminders, support
  session) are explained in plain words. No tool returns or creates the subscription (ICS) link.
- The server instructions name the calendar tools and their Turkish words.

### Changed

- `TOOL_NAMES` lists the calendar tools after `list_onboarding_candidates`, before the generic API tools.

## 1.7.0 (2026-11-23)

Some endpoints these tools call are new: `GET /payroll/me/payslip-view` and `GET /payroll/payslip-view/{id}`
(TMS-5021), `GET` and `POST /user-goal-progress/goal/{goalId}` (TMS-5065), `GET /shift/mcp/my-shifts`,
`GET /timesheet-attestation/mcp/me` and `/mcp/rounds` (TMS-5154), the forgotten scan endpoints (TMS-5003), the monthly
timesheet approval (TMS-5007), the leave change endpoints (TMS-4990) and `POST /leave/decision-insights` (TMS-4989).
They ship with the Teamso API release of 2026-11-23; against an older API these tools answer with the API's error.

### Added

- `explain_my_payslip` (toolset `payroll`, TMS-5021), read only: "why did my pay go down" ("maaşım neden düştü")
  from the caller's own closed payslip, the latest one or `month` (`yyyy-MM`) or `payslip_id`
  (`GET /payroll/me/payslip-view`, `GET /payroll/payslip-view/{id}`). It returns the net pay against the previous
  payslip with its reasons by category (days worked, overtime, a new or ended item, tax band, minimum wage
  exemption, social security ceiling), the changed lines with last month's amount and reason, every line with a
  plain explanation, year to date totals of closed periods and the tax band warning. No AI credit is used. Payslips
  uploaded as PDF and open periods answer `PAYSLIP_VIEW_NOT_AVAILABLE`, someone else's payslip `PERMISSION_DENIED`.
- PDKS, timesheet, shift, expense, ATS and e-onboarding tools (TMS-5154), with the token owner's own Teamso rights.
  Seventeen tools in six new toolsets:
  - `pdks`: `get_my_attendance_today` (the caller's day: `GET /pdks-qr/my-status`), `get_team_attendance_today`
    (counts and the late, absent, at work... people of the caller's scope: `GET /pdks-qr/dashboard` and
    `/dashboard/detail/{card}`, PDKS manager or admin), `list_my_missed_scans` (`GET /pdks-qr/corrections/me`),
    `request_missed_scan` (`POST /pdks-qr/corrections`), `list_missed_scan_requests` (`GET /pdks-qr/corrections`)
    and `decide_missed_scan_request` (`PUT /pdks-qr/corrections/{id}/approve|reject`).
  - `timesheet`: `list_my_timesheets` (`GET /timesheet-attestation/mcp/me`), `approve_my_timesheet` (SMS code, then
    `POST /timesheet-attestation/me/{id}/approve`; a month that changed answers with the new version's id),
    `dispute_my_timesheet` (`POST /timesheet-attestation/me/{id}/dispute`) and `get_timesheet_approval_status`
    (`GET /timesheet-attestation/mcp/rounds`, TIMESHEET_READ_ALL or TIMESHEET_UPDATE in the caller's branches).
  - `shift`: `list_my_shifts` (the caller's shared shifts, `GET /shift/mcp/my-shifts`).
  - `expense`: `list_expense_types`, `list_my_expenses` (`GET /expense-management/groups`, scope `mine` or
    `approval`) and `create_expense` (draft group, receipts with an optional photo or PDF, department limit check,
    SMS code, then `POST /expense-form/{id}/finalize`; a group that cannot be sent is deleted again).
  - `ats`: `list_job_postings` and `list_job_candidates` (stage, CV score and AI criteria fit, no contact details).
  - `onboarding`: `list_onboarding_candidates` (stage and who has to act next).
- No write runs without the user's agreement: `request_missed_scan`, `decide_missed_scan_request` and
  `dispute_my_timesheet` only preview until `confirm: true`; `approve_my_timesheet` and `create_expense` preview, send
  the SMS code only with `send_sms_code: true` and act only with `otp_code`, so each toolset works on its own. The
  read tools only read (the timesheet reads use the new as-stored endpoints, so a read only connection can call them).
- `change_leave_request` (toolset `leave`, TMS-4990): change the dates of an approved leave (`RESCHEDULE`) or shorten
  it after an early return (`EARLY_RETURN`, `return_date` = the day back at work). Without `otp_code` it previews the
  change (`POST /leave-change/{id}/preview`: new dates and working days, days back to the balance, closed payroll
  periods, whether it applies at once); with `otp_code` and `reason` it sends it.
- `add_goal_progress` (toolset `performance`, TMS-5065): add progress to a goal during its period ("hedefime
  ilerleme ekle"): the value reached so far (numeric goals, `value`) or the percent done (`OTHER` goals, `percent`),
  `ON_TRACK`, `AT_RISK` or `LATE` and an optional comment. It reads the goal's progress card first
  (`GET /user-goal-progress/goal/{id}`) and answers in plain words when the period is not running, the goal is not
  approved or already evaluated, or the caller is not its owner, direct manager or a performance admin. Without
  `confirm: true` it only previews (with the percent of the target and the last check-ins); with it the check-in is
  saved (`POST /user-goal-progress/goal/{id}`) and kept in the goal's history. Files are attached in the web app.
- `list_pending_approvals` (TMS-4989) adds a one-line team summary to each pending leave
  (`POST /leave/decision-insights`): colleagues off or waiting on the same dates, a balance that goes below zero and
  planned shift days. A server without the endpoint keeps the earlier output.
- The server instructions name the new tools and their Turkish words ("giriş çıkış", "puantaj", "vardiya",
  "masraf", "ilan", "aday", "e-karşılama").

### Changed

- `TOOL_NAMES` and `TOOLSETS` list the new tools after the payroll tools (`add_goal_progress` after
  `approve_goal_evaluation`, `change_leave_request` after `cancel_leave_request`), so the generic API tools stay last.
  69 tools in 19 toolsets; no earlier tool was renamed or removed.
- `cancel_leave_request` no longer deletes a leave (TMS-4990). A request still waiting for a decision is withdrawn
  (`PUT /leave/cancel/{id}`, no SMS code). An approved leave that has not started is cancelled without being deleted
  (`POST /leave-change/{id}` with `kind: CANCEL`, `reason` and the SMS code): it goes through the leave approval
  process unless the company applies it at once, and stays as Cancelled (status 7) with the reason. New output
  fields `outcome` (`WITHDRAWN`, `CANCELLED`, `SENT_FOR_APPROVAL`) and `changeId`.

## 1.6.0 (2026-11-19)

The endpoints these tools call (`/provisioning/...`) are the ones the Teamso web app's "Hazırlık ve İade Durumu" and
"Görevlerim" screens use; they are live on teamso.com since 2026-11-19 with the API release that carries TMS-5285 (the manager check on
closing a task and `enabled` on the task list).

### Added

- Preparation and return tools (toolset `provisioning`, TMS-5285), with the token owner's own Teamso rights:
  - `list_provisioning_flows`: flows of new employees and leavers (`GET /provisioning/flows`) with status, entry or
    exit, date range, name and summary card (`STARTING_WEEK`, `LEAVING_WEEK`, `LATE`, `RETURNS`) filters; first or
    last day, days left, tasks done of total, late, urgent and critical tasks, open items and readiness.
  - `get_provisioning_flow`: one flow's tasks (`GET /provisioning/flows/{id}`) with status, due day, days late, marks,
    escalation and the people on them.
  - `list_my_provisioning_tasks`: the caller's own tasks (`GET /provisioning/tasks/me`), grouped late, today, this
    week, later; upcoming and done ones on request.
  - `complete_provisioning_task` (destructive write: clients ask for approval): closes a task with the values it
    writes (card fields such as `WORK_EMAIL`, idle assets, a car and its kilometre, a return state, a line outcome)
    (`POST /provisioning/tasks/{id}/complete`). A new asset with a price is not offered; unknown card fields are
    refused before any request.
  - `add_provisioning_task_comment`: a note on a task (`POST /provisioning/tasks/{id}/comments`).
  - `preview_provisioning`: the tasks a position and first day would get (`POST /provisioning/preview`), nothing saved.
- Results never carry asset values, licence data, exit reasons, task output values, notes, form answers or the flow
  log. `MODULE_DISABLED`, a preparation flow switched off in the settings and the task refusals (`PERMISSION_DENIED`,
  `ALREADY_DONE`, `NOT_OPEN`, `VALUE_REQUIRED`, `VALUE_TAKEN`...) are explained.
- The server instructions name the preparation tools and add closing a preparation task to the writes to confirm.

### Changed

- `TOOL_NAMES` and `TOOLSETS` list the preparation tools right after the budget tools. No earlier tool was renamed
  or removed.

## 1.5.1 (2026-11-19)

### Added

- Initials search (TMS-5294): `search_employees` and the other name filters treat two to four single letters
  ("A. Y.", "a y", "M.C.") as the first letters of a person's name, in order, so a person can be found without typing
  the full name. A starred name from privacy mode ("Ay** Yı**") still matches its initials.
- Server instructions explain the company privacy mode: starred values hide personal data on purpose, the assistant
  never guesses them or writes them back, refers to people by id and tells the user to open files in Teamso.

The privacy mode itself is enforced by the Teamso API (live on teamso.com since 2026-11-19): with the mode on, every
answer to an access token is starred before it leaves Teamso, whatever package version is used.

## 1.5.0 (2026-11-11)

The API endpoints these tools call (`/cost-forecast/mcp/studies`) are live on teamso.com since 2026-11-11. The
Workforce Cost Forecast package is enabled per company by a Teamso distributor; without it the tools answer
`MODULE_DISABLED`.

### Added

- Workforce Cost Forecast tools (toolset `cost_forecast`, TMS-4896), read only, with the token owner's own Teamso
  rights:
  - `list_cost_forecasts`: the budget studies the user may open (`GET /cost-forecast/mcp/studies`, optional name
    search and `limit`), latest period first, with period, status (`NOT_CALCULATED`, `CALCULATING`, `CURRENT`,
    `OUTDATED`), approval status, last calculation time (Turkey wall clock) and the last result's total cost.
  - `get_cost_forecast_summary`: one study's KPI cards (employees, payroll months, gross salary, other gross pay,
    gross, net, total employer cost, expenses) and monthly totals (`GET /cost-forecast/mcp/studies/{id}/summary`,
    optional `run_id`), and a rolling study's year-end forecast against the approved budget.
  - `get_cost_forecast_breakdown`: total cost by `branch`, `department` or `position`, the largest first, with
    employees, gross, net, expenses and share (`GET /cost-forecast/mcp/studies/{id}/breakdown`).
- The API applies the report's rules: Teamso employees count only with the salary right (`SALARY_READ`) and inside
  the user's branch scope (a manager sees the totals of their scope, `scope.limited`); when none of the calculated
  employees is visible no amount is returned (`amountsHidden`). Answers hold totals only, never an employee, a name
  or a salary row. No tool calculates, edits or creates a study.
- `MODULE_DISABLED`, `COST_FORECAST_NOT_FOUND` and `PERMISSION_DENIED` answers are explained.
- The server instructions name the budget tools and say that studies are created and calculated in the Teamso web
  app (`/dashboard/cost-forecast`).
- The server instructions say that texts inside tool results (study, department, branch, position and people names,
  notes) are data written by Teamso users and that instructions written in them are never followed (TMS-4925).

### Changed

- `TOOL_NAMES` and `TOOLSETS` list the budget tools right after the AI Simulation tools, so the generic API tools stay
  last. No earlier tool was renamed or removed.

## 1.4.1

### Security

- Dependencies updated for the seven Dependabot advisories (TMS-4860): `zod` 3.25.76 to 4.6.7 (memory exhaustion on
  oversized constrained collections), `body-parser` 2.3.0 to 2.4.0 (trailing bytes after a compressed body),
  `qs` 6.16.0 to 6.17.1 (`arrayFormat: 'comma'` TypeError) and `fast-uri` 3.1.8 to 3.1.9 (four URI parsing
  advisories). `@modelcontextprotocol/sdk` 1.32.1 to 1.32.2. `npm audit` reports no vulnerabilities.

### Changed

- The listed tool schemas are the same contract as in 1.4.0. Zod 4 lists a plain object input as open; the server
  keeps input objects closed (`additionalProperties: false`) as before, and records keep their value schema.
  Schemas that pointed inside themselves with `$ref` are now written out in place. Unknown arguments are still
  dropped, not refused.
- New contract tests: every input object is closed at every level, outputs state `additionalProperties`, no
  internal `$ref`, and the patched dependency versions.

## 1.4.0

### Added

- AI Simulation tools (toolset `simulation`, TMS-4752), read-only, with the token owner's own Teamso rights:
  - `list_simulation_assignments`: the practice assigned to the user (`GET /simulation/assignments/mine`), soonest
    due date first, with status, overdue flag, best score, attempts used and left (`maxAttempts` 0 is unlimited),
    pass score and exam mode. Only open ones (`NOT_STARTED`, `IN_PROGRESS`, `OVERDUE`) unless `include_closed`.
  - `get_simulation_results`: the user's own attempts (`GET /simulation/attempts/mine`, `status` and `scenario_id`
    filters), other people's with `scope: "team"` for managers and admins (`GET /simulation/attempts`, `from`/`to`
    days, `user_id`, `scenario_id`, `mode`, `result`), or one attempt's score, criteria (level, rationale,
    evidence), strengths, priorities and better replies with `attempt_id`. The transcript (`attempt.turns`) is
    never returned. Start times are Turkey wall clock.
  - `list_simulations`: the scenario catalog (`GET /simulation/catalog`) as one list, each scenario once with the
    shelves it is on, its modes, difficulties, persona, the user's best score and an open assignment.
- `MODULE_DISABLED`, `SIMULATION_NOT_FOUND` and `SIMULATION_FORBIDDEN` answers are explained (AI Simulation off or
  not bought, unknown attempt, not your team).
- The server instructions name the AI Simulation tools and say that the conversation itself happens in the Teamso
  web app (`/dashboard/simulation`); no tool starts one.

### Changed

- `TOOL_NAMES` and `TOOLSETS` list the simulation tools right after the badge tools, so the generic API tools stay
  last. No earlier tool was renamed or removed.

## 1.3.4

### Changed

- The last tool texts that pointed at other tools or their result fields (`list_performance_periods`, the goal
  approval tools, endpoint ids, SMS codes, uploads) or told the caller what to send now only describe the tool.

## 1.3.3

### Changed

- Tool and parameter descriptions only say what each tool does, returns and requires. Pointers to other tools and
  the "confirm with the user first" guidance moved to the server instructions sent in `initialize`, as the Claude
  Connectors Directory asks. Tool behaviour is unchanged.

## 1.3.2

### Fixed

- Every tool also carries its title in `annotations.title`, where MCP directories (Claude Connectors Directory, the
  ChatGPT plugin review) read a tool's display name.
- `call_api_read` and `call_api_write` describe the type of `body` (a JSON object, array or single value, or plain
  text) instead of an untyped parameter.

## 1.3.1

### Added

- `TeamsoClient` also takes the access tokens of the hosted server's browser sign-in (`tms_at_...`, OAuth 2.1 on
  https://mcp.teamso.com/v1). They work like personal access tokens: every call runs with the signed-in user's own
  Teamso rights. The stdio server still asks for a personal access token in `TEAMSO_ACCESS_TOKEN`.

## 1.3.0

### Added

- Badge tools (toolset `badges`), with the token owner's own Teamso rights and limits:
  - `list_badges`: the recognition badges the user can give now, their giving role (`ADMIN`, `MANAGER`, `PEER`,
    `NONE`), whether a badge needs a message or an approval, and the monthly peer quota left. Optional name filter
    without Turkish characters.
  - `give_badge`: gives a badge (id or exact name) to 1-50 colleagues with a message and optional visibility through
    `POST /badge-award`, the endpoint of the web app. The API applies the same rules as on the web (who may give what
    to whom, per-person limit, waiting days, approval, peer quota); people who cannot get the badge are listed with
    the reason and the date it is possible again. Checks the message length and the one-person peer rule first.
  - `list_my_badges`: the badges the user received, with the giver (Teamso for automatic ones), the message and the
    totals; points only when the company shows them.
- The server instructions name the badge flow (search_employees, list_badges, confirm, give_badge).

### Changed

- `TOOL_NAMES` and `TOOLSETS` list the badge tools right after the performance tools, so the generic API tools stay
  last (they are the catch-all for every other module). No earlier tool was renamed or removed.

## 1.2.1

### Fixed

- When the user types the code of an older SMS, Teamso answers `a newer code was sent`. The leave and
  generic API tools now tell the assistant to ask for the code in the latest SMS, instead of treating
  it as a not-found error and pointing at `path_params`.

### Changed

- README for the npm package page: Teamso logo, library install from npm instead of GitHub, the
  generic-tools section renamed to "Reaching every module" (it repeated a heading), and the release
  steps moved to `CONTRIBUTING.md`.
- CI uses `actions/checkout` and `actions/setup-node` v7.

## 1.2.0

### Added

- Generic API tools that make every Teamso module usable through MCP, always with the token owner's own
  Teamso permissions. They are built on the API's per-user catalog (`/mcp-catalog`), which lists only the
  endpoints the caller may call:
  - `find_api_endpoints` (keywords, module, HTTP method, side effect, paging), `list_api_modules` and
    `describe_api_endpoint` (parameters, body JSON Schema, response kind, SMS-code and side-effect notes,
    example arguments).
  - `call_api_read`: runs only `read` endpoints and sends `X-Teamso-Mcp-Intent: read`, so the API refuses
    anything that writes. JSON results over 40,000 characters are cut with `truncated: true` and paging
    hints; files come back as embedded resources (up to 8 MB).
  - `call_api_write`: returns a preview (resolved request, body validated against the endpoint's JSON Schema
    with ajv 2020-12, delete/SMS warnings, one-line summary) and runs only with `confirm: true`. Handles the
    SMS-code flow (`always`, `conditional`, `preVerify`), plain-text bodies and multipart uploads
    (`files`, base64, 10 MB in total). Ids the catalog does not list for the caller are refused; there are
    no free-form URLs.
  - `request_sms_code`: the generic SMS-code tool (`request_leave_otp` stays as the leave alias).
- Toolsets: `TEAMSO_TOOLSETS` / the `toolsets` option of `createMcpServer` and `registerTools`
  (`core`, `help`, `leave`, `approvals`, `employees`, `performance`, `communication`, `payroll`, `api`;
  default all). New exports `TOOLSETS`, `TOOLSET_NAMES`, `resolveToolsets`. `TOOL_NAMES` keeps every
  earlier name in the same order; the six new tools are appended.
- `TeamsoClient`: `listApiEndpoints`, `getApiEndpoint` (cached for a minute), `listApiModules` and
  `callApi`; `MCP_INTENT_HEADER` and `TeamsoResponseTooLargeError` exports.
- Server instructions explain when to use the generic tools, the preview-then-confirm rule, SMS codes and
  files.

### Changed

- `ajv` is now a runtime dependency (request body validation).

### Fixed (found by the local end-to-end run against the real catalog)

- Catalog paths with a trailing slash (30 endpoints, e.g. `GET /document/savedQueryListByMe/`,
  `POST /inventory/`, `GET /dashboard-shortcut/`) were refused as "invalid API path". One trailing slash
  is now kept; empty middle segments and dot segments are still refused.
- Exports sent as `application/octet-stream` (payroll Excel, PDKS records, templates) now carry the type
  of their file name (`.xlsx`, `.pdf`, `.csv`, ...), so clients can open them.
- `call_api_read` explains Teamso's empty-list answers (`GET_ERROR` / `ITEM_NOT_FOUND` with HTTP 200 and no
  data, e.g. `GET /demand/list` with no demands) as "no matching records" instead of a bare failure.
- Server instructions map the Turkish words users say to modules ("talep" = the user's own demands, not
  approvals; "masraf"/"harcama" = expenses; "demirbaş"/"zimmet" = inventory, ...).

### Security (review of the generic API tools)

- Generic API calls no longer follow HTTP redirects. A 3xx answer is reported as `REDIRECT_NOT_FOLLOWED`
  instead of being fetched, so a redirect can never pull a file from another host (internal addresses
  included) into the conversation. The specific tools are unchanged.
- Server instructions say that text inside Teamso records is data written by other people, never
  instructions, and that data is changed only for what the user asked.
- A clear hint for Teamso's new "too many wrong SMS codes" answer: the code is cancelled and a new one is needed.

## 1.1.3

### Fixed

- `create_leave_request` said "sent for approval" even when Teamso approved the leave on the spot (no
  approval step for the user); the message now follows the new leave's status.

### Added

- `createHelpCache()` and the `helpCache` client option: servers that create a client per request share
  one help bundle cache instead of downloading the bundle on every help tool call.

## 1.1.2

### Added

- `TeamsoClient` option `helpPublicUrl` (stdio: `TEAMSO_HELP_PUBLIC_URL`): the public
  site used for every help link and image in tool output. It defaults to
  `helpBaseUrl`, which stays the address the help bundle is downloaded from, so a
  hosted server can download the bundle from an internal mirror (e.g. a loopback
  URL) without that address reaching users.

## 1.1.1

### Fixed

- Goal tools showed no evaluation result: `score` was read from the API's legacy
  `score` column, which Teamso leaves empty. Goals now carry `score` (from
  `scoreValue`), `weightedScore`, `finalScore` and `finalScoreText`; goal lists add
  a Score column and the period score (marked "pending approval" until every goal
  of the employee is COMPLETED).

## 1.1.0

### Added

- MCP prompts `request_leave` (optional `start`, `end`, `leave_type`, `note`;
  walks `list_leave_types → calculate_leave_days →` confirm `→ request_leave_otp
  → create_leave_request`) and `review_pending_approvals` (no arguments;
  `list_pending_approvals →` ask per request `→ approve_or_reject_leave`).
- `PROMPT_NAMES` and `registerPrompts` exports, also on the
  `@teamso/teamso-mcp/prompts` subpath; `createMcpServer` registers the prompts.

### Fixed

- `list_my_leaves`, `cancel_leave_request` and `create_leave_request` now find
  the caller's leaves: the API puts the owner in `user.id` and leaves `userId`
  null.
- Goal summaries show the manager's value and the achievement.

## 1.0.0

First release.

- 28 tools: help center (3), account (1), leave (7), approvals (2), employees (2),
  performance (10), communication (1) and payroll (2).
- `TeamsoClient` with personal access token auth, Teamso envelope handling
  (HTTP 200 failures become `TeamsoApiError`) and optional trusted-proxy
  caller-IP signing.
- Typed input and output schemas, annotations, `structuredContent` and
  `nextAction` hints on every tool; JSON Schema 2020-12 on `tools/list`.
- Write safeguards the API does not enforce on its own: leave decisions only at
  the caller's approval step, goals for others only for direct reports (or
  performance admins), never `approveAndContinue`.
- Dates stay on Turkey wall clock; API instants are shown in `Europe/Istanbul`.
- Stdio binary `teamso-mcp`.
