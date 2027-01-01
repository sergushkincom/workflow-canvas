# Project

A support-triage workflow builder. The canvas is at `/experiments/workflow-canvas`, and `/` opens the same screen.

Hosting is Cloudflare Pages at https://workflow.sergushkin.dev. Static export only. Build command `npm run build`, output directory `out`. The old https://denys-workflow-canvas.vercel.app URL stays up for now. No server code.

## Copy link

Copy link writes the current canvas into the URL hash: the nodes, the edges between them, and the viewport (how far the canvas is scrolled). The payload is JSON, compressed with lz-string.

Opening that URL restores the canvas. A hash that is invalid, or a link longer than 8,000 characters, is ignored and the editor starts fresh. Copying shows a short toast, including when the link could not be copied or opened.

## Saved workflow

The browser keeps one workflow in `localStorage`, under `workflow-canvas.saved-workflow`, and updates it on every change. It holds the steps, their settings, and the ask-me line, not run results. The next visit opens it in the editor, and the chip beside the title reads "Draft · saved in this browser". If storage is blocked, the chip says only "Draft".

Home offers Continue and Start over. Start over asks once, then deletes it. Starting another template replaces it, because there is one slot. A workflow opened from someone else's link or from `?flow=` is not saved and does not replace yours.

## Action steps

Send email, Update ticket field, Assign to queue, and Draft reply ask you before they act. Look up customer, Fetch order history, and Summarise thread run on their own. Each of those steps can be switched, and the top bar sets none, some, or all of them. The classify confidence slider is separate.

In a test run, a step that asks you pauses. Approve records the result as confirmed by you. Send it back with a reason and the result reads `Plan changed: … · you said …`. Route to a human still ends the run. The seeded demo includes a Send email step so that pause is part of the sample ticket.

## Step count

The top bar and the template cards count the steps the canvas draws: the trigger, the flow's steps, and the "Classify intent" step that closes every flow. When a plan or a stopped run leaves that last step out, the top bar leaves it out too.

## Narrow screens

Below 768px the template picker is a sheet beside the sidebar, above the site footer. Search, filters, and the footer stay clear of the cards. Each step sizes to the canvas column, and Test run and the node palette sit on a bar at the bottom. The top bar keeps the title, the draft badge, and the step count; “Controls” opens the rest (Ask me below, Action steps, Help me build, Copy link). The minimap starts closed behind “Map”. From 768px to 1023px the picker stays a centered dialog: the search has its own row, and the footer wraps onto two rows. At 1024px and wider the picker is the single-row dialog.

## Plan change

`?state=plan-changed` opens the canvas on a revised plan. The caption reads `Plan changed: …`. Changed, added, and removed steps are marked, and Before / After switches the two plans. `&compare=before` opens the earlier one. “See a plan change” in the template picker and on the canvas goes to the same place.
