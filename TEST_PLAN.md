# Identity Shifter test plan

Every feature, in the order you meet it. Each case says what to do and what you should see.
Columns: **Auto** = covered by a script in `e2e/`, **Result** = filled in after each full run.
Run on a phone-size window (390x844) first, then desktop (1280x800).

## A. Account and access
| ID | Case | Expected |
|---|---|---|
| A1 | Sign up with name, email, password | Lands on dashboard |
| A2 | Sign in with correct details | Lands on dashboard |
| A3 | Sign in with wrong password | Clear error, stays on sign-in |
| A4 | Open /dashboard while signed out | Redirected to sign-in |
| A5 | Reload while signed in | Still signed in |
| A6 | Sign out | Back to sign-in; /dashboard redirects again |
| A7 | Account settings page | Shows your name and session list |
| A8 | Export data | Downloads a JSON file with your logs |
| A9 | Another user cannot see your data | Second account sees an empty dashboard |

## B. Yearly plan (planning wizard)
| ID | Case | Expected |
|---|---|---|
| B1 | Open Planning with no plan | Wizard offers to start |
| B2 | Step through every step | Next/Back work, nothing lost |
| B3 | Leave mid-way and return | Resumes at the same step with your text |
| B4 | Complete and sign | Plan marked completed, view page shows it |
| B5 | Edit a goal afterwards | Change is saved |

## C. Yearly review
| ID | Case | Expected |
|---|---|---|
| C1 | Open /review | Wizard or completed review |
| C2 | Rate wheel of life, add wins, complete | Review shows at /review/YEAR |
| C3 | Edit a completed review | Change is saved |

## D. Sprint and promises (pacts)
| ID | Case | Expected |
|---|---|---|
| D1 | Launch sprint: name, dates, 1 goal, 1 daily promise | Sprint appears as active |
| D2 | Launch with no goal selected | Clear message, no crash |
| D3 | Select a 4th goal | Blocked with message (max 3) |
| D4 | Add weekly promise with target 3 | Saved with "3 times a week" |
| D5 | Launch with a goal but no promise | Clear message |
| D6 | Edit a running sprint (rename, add promise) | Changes saved |
| D7 | Close sprint | No longer active; promises leave the daily audit |
| D8 | Delete sprint | Removed, confirm dialog shown first |
| D9 | Sprint metrics page | Loads with numbers or empty state |
| D10 | Two sprints running | Both listed; daily audit shows both sets of promises |

## E. Daily audit
| ID | Case | Expected |
|---|---|---|
| E1 | Tick promise, set energy, save | "Log secured", dashboard updated |
| E2 | Reopen same day | Previous ticks and energy are shown |
| E3 | Change energy and save again | Updated, no duplicate row |
| E4 | Pick a blocker | Saved and shown in weekly entries |
| E5 | Note longer than 140 characters | Cut off at 140 |
| E6 | Past day via ?date=YYYY-MM-DD | Form for that day, saves to that day |
| E7 | No active sprint | Clear message pointing to Sprint |
| E8 | Delete today's log | Gone from dashboard and weekly |
| E9 | Weekly promise ticked | Counts toward weekly target |
| E10 | Submit button reachable on a phone | Tappable above the bottom nav |

## F. Weekly review
| ID | Case | Expected |
|---|---|---|
| F1 | Numbers match the logs | Promises kept, days logged, avg energy correct |
| F2 | Pick one change and save | Saved choice shown, form gone |
| F3 | Reload | Saved choice persists |
| F4 | Review history | Past reviews listed |
| F5 | No active sprint | Message, no form |
| F6 | Alerts | Shown when fewer than 5 days logged |

## G. Monthly mirror
| ID | Case | Expected |
|---|---|---|
| G1 | Stats match logs | Promises kept, days logged, streak, energy |
| G2 | Heatmap | Logged days coloured |
| G3 | Save reflection with alignment and one change | Saved; reload shows the same |
| G4 | Switch to a past month | Data for that month |
| G5 | Integrity mirror slider | Moves and saves with the reflection |

## H. Dashboard and navigation
| ID | Case | Expected |
|---|---|---|
| H1 | Header date, week, sprint count | Correct for today |
| H2 | Log status card | Ready before logging, secured after |
| H3 | Commitments tile | Counts targets met in last 7 days |
| H4 | Consistency grid and calendar | Logged days highlighted |
| H5 | Every nav link (phone bar and desktop sidebar) | Opens the right page |
| H6 | Audit page | Loads without errors |
| H7 | Unknown URL | Friendly 404 |

## I. Quality across the app
| ID | Case | Expected |
|---|---|---|
| I1 | Every page at 390 px wide | No sideways scrolling, nothing cut off |
| I2 | Every page at 1280 px | Layout holds |
| I3 | No browser console errors on any page | Clean (dev-only warnings noted) |
| I4 | Double-click a save button | One record, not two |
| I5 | Typecheck, lint, 160+ unit tests | All green |
