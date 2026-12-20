# Identity Shifter test plan

Every feature, in the order you meet it. Each case says what to do and what you should see.
Columns: **Result** = outcome of the full run on 20 Dec 2026 (real browser, phone size first, then desktop, on a copy of the database).
Run on a phone-size window (390x844) first, then desktop (1280x800).

## A. Account and access
| ID | Case | Expected | Result |
|---|---|---|---|
| A1 | Sign up with name, email, password | Lands on dashboard | Pass |
| A2 | Sign in with correct details | Lands on dashboard | Pass |
| A3 | Sign in with wrong password | Clear error, stays on sign-in | Pass |
| A4 | Open /dashboard while signed out | Redirected to sign-in | Pass |
| A5 | Reload while signed in | Still signed in | Pass |
| A6 | Sign out | Back to sign-in; /dashboard redirects again | Pass |
| A7 | Account settings page | Shows your name and session list | Pass |
| A8 | Export data | Downloads a JSON file with your logs | Pass |
| A9 | Another user cannot see your data | Second account sees an empty dashboard | Pass |

## B. Yearly plan (planning wizard)
| ID | Case | Expected | Result |
|---|---|---|---|
| B1 | Open Planning with no plan | Wizard offers to start | Pass |
| B2 | Step through every step | Next/Back work, nothing lost | Pass after #16 (finishing failed if step 3 wheel untouched) |
| B3 | Leave mid-way and return | Resumes at the same step with your text | Pass (resumed at step 4/9 and 9/9 with text kept) |
| B4 | Complete and sign | Plan marked completed, view page shows it | Pass after #16 |
| B5 | Edit a goal afterwards | Change is saved | Pass |

## C. Yearly review
| ID | Case | Expected | Result |
|---|---|---|---|
| C1 | Open /review | Wizard or completed review | Pass |
| C2 | Rate wheel of life, add wins, complete | Review shows at /review/YEAR | Pass after #15 (Continue was dead on step 1) |
| C3 | Edit a completed review | Change is saved | Pass |

## D. Sprint and promises (pacts)
| ID | Case | Expected | Result |
|---|---|---|---|
| D1 | Launch sprint: name, dates, 1 goal, 1 daily promise | Sprint appears as active | Pass |
| D2 | Launch with no goal selected | Clear message, no crash | Pass |
| D3 | Select a 4th goal | Blocked with message (max 3) | Pass |
| D4 | Add weekly promise with target 3 | Saved with "3 times a week" | Pass |
| D5 | Launch with a goal but no promise | Clear message | Pass |
| D6 | Edit a running sprint (rename, add promise) | Changes saved | Pass |
| D7 | Close sprint | No longer active; promises leave the daily audit | Pass (confirm shown; closing after confirm checked once) |
| D8 | Delete sprint | Removed, confirm dialog shown first | Pass (confirm dialog, then removed) |
| D9 | Sprint metrics page | Loads with numbers or empty state | Pass after #21 (counted a log from before the sprint) |
| D10 | Two sprints running | Both listed; daily audit shows both sets of promises | Fixed in #14: second sprint is now refused (its promises used to vanish from the daily audit) |

## E. Daily audit
| ID | Case | Expected | Result |
|---|---|---|---|
| E1 | Tick promise, set energy, save | "Log secured", dashboard updated | Pass |
| E2 | Reopen same day | Previous ticks and energy are shown | Pass |
| E3 | Change energy and save again | Updated, no duplicate row | Pass |
| E4 | Pick a blocker | Saved and shown in weekly entries | Pass |
| E5 | Note longer than 140 characters | Cut off at 140 | Pass |
| E6 | Past day via ?date=YYYY-MM-DD | Form for that day, saves to that day | Pass |
| E7 | No active sprint | Clear message pointing to Sprint | Pass |
| E8 | Delete today's log | Gone from dashboard and weekly | Pass |
| E9 | Weekly promise ticked | Counts toward weekly target | Pass |
| E10 | Submit button reachable on a phone | Tappable above the bottom nav | Pass (fixed in #7) |

## F. Weekly review
| ID | Case | Expected | Result |
|---|---|---|---|
| F1 | Numbers match the logs | Promises kept, days logged, avg energy correct | Pass after #13 (counted days before the sprint) |
| F2 | Pick one change and save | Saved choice shown, form gone | Pass |
| F3 | Reload | Saved choice persists | Pass |
| F4 | Review history | Past reviews listed | Pass (no way to change the saved choice, by design) |
| F5 | No active sprint | Message, no form | Pass |
| F6 | Alerts | Shown when fewer than 5 days logged | Pass |

## G. Monthly mirror
| ID | Case | Expected | Result |
|---|---|---|---|
| G1 | Stats match logs | Promises kept, days logged, streak, energy | Pass after #13 (said 2/62, now 2/19) |
| G2 | Heatmap | Logged days coloured | Pass |
| G3 | Save reflection with alignment and one change | Saved; reload shows the same | Pass |
| G4 | Switch to a past month | Data for that month | Pass after #21 (month list only had current month) |
| G5 | Integrity mirror slider | Moves and saves with the reflection | Pass after #21 (rating was lost on reload) |

## H. Dashboard and navigation
| ID | Case | Expected | Result |
|---|---|---|---|
| H1 | Header date, week, sprint count | Correct for today | Pass |
| H2 | Log status card | Ready before logging, secured after | Pass |
| H3 | Commitments tile | Counts targets met in last 7 days | Pass (wording fixed in #12) |
| H4 | Consistency grid and calendar | Logged days highlighted | Pass |
| H5 | Every nav link (phone bar and desktop sidebar) | Opens the right page | Pass (phone bar and More menu) |
| H6 | Audit page | Loads without errors | Pass |
| H7 | Unknown URL | Friendly 404 | Pass |

## I. Quality across the app
| ID | Case | Expected | Result |
|---|---|---|---|
| I1 | Every page at 390 px wide | No sideways scrolling, nothing cut off | Pass (10 pages, no overflow) |
| I2 | Every page at 1280 px | Layout holds | Pass (10 pages) |
| I3 | No browser console errors on any page | Clean (dev-only warnings noted) | Pass after the hydration fix (#17); one dev-only CSP warning remains |
| I4 | Double-click a save button | One record, not two | Pass (one row) |
| I5 | Typecheck, lint, 160+ unit tests | All green | Pass |


## Summary of the 20 Dec 2026 run
- 5 real bugs found and fixed after the baseline: #13 honest weekly/monthly numbers, #14 one running sprint, #15 yearly review wheel step, #16 planning completion, #17 hydration errors.
- Second round (3 parallel test agents): B5, C3, D9, F4, F6, G2, G4, G5 now covered. Fixed: #19 phone layout and disabled-button hints, #20 dashboard crash (my regression from #17, caught by a test agent), #21 monthly and metrics fixes.
- Open, not fixed: no password reset; 'Dynamic Access Code' sign-in probably fails (magic-link endpoint returns 404); heatmap cell can read above 100% when a weekly promise is ticked; weekly alerts show raw tokens like VISIBILITY_GAP; old February sprint still shows active in real data.
