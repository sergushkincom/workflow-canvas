[![CI](https://github.com/sergushkincom/workflow-canvas/actions/workflows/ci.yml/badge.svg)](https://github.com/sergushkincom/workflow-canvas/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/github/license/sergushkincom/workflow-canvas)](https://github.com/sergushkincom/workflow-canvas/blob/main/LICENSE)
[![Live](https://img.shields.io/badge/Live-demo-0E8A16)](https://denys-workflow-canvas.vercel.app/experiments/workflow-canvas)

# Workflow canvas

**TL;DR.** A support-triage workflow builder. A trigger and condition steps on a canvas,
then a Test run against one sample ticket. The AI step reaches 62% confidence, states
what it is unsure about, and waits for a person — it doesn't count down or auto-confirm.
[Live demo →](https://denys-workflow-canvas.vercel.app/experiments/workflow-canvas)

![Demo, 13 s loop: a test run reaches the AI step, which stops at 62% confidence, says why, and waits until a person confirms Billing dispute](docs/demo.webp)

**The question:** what does an interface look like when a system is honest about
not knowing, and hands the decision back to a person?

[Live demo →](https://denys-workflow-canvas.vercel.app/experiments/workflow-canvas)

![The canvas: a trigger and a condition step, with an incomplete marker in the node footer](./preview-build.png)

*Build — conditions you can add, reorder and delete. Nothing is styled as an error until you try to run it.*

![The AI step stopped at 62% confidence, stating why and offering two classifications](./preview-run.png)

*Run — the AI step reaches 62%, says what it is unsure about, and waits.*

## What it is

A support-triage workflow builder with two halves.

**Build.** A trigger and condition steps on a dotted canvas. Add, edit, reorder and
delete conditions. Each step reports whether it is complete, and the flow cannot run
until every step is. A ✦ button on each condition opens an assistant that helps you
write it — more on that below.

**Run.** A Test run mode that executes the flow against one sample ticket in real
elapsed time. Conditions evaluate. An AI step reads the ticket and streams its
reasoning as it goes. Then it reaches 62% confidence — and stops.

It doesn't count down. It doesn't auto-confirm. It states what it is unsure about in
plain sentences, offers two classifications, and waits as long as it takes. The rest
of the flow is visibly blocked until a human answers.

## The decision moment

Most products treat uncertainty as a threshold to cross silently: above the line the
model acts, below it the step fails or falls back. The user sees neither. They find
out what the system decided after it has already decided — usually when something
went wrong downstream.

This prototype designs the other version. At 62% the AI step says why:

> Two other tickets from this customer this month were about a failed integration,
> and I can't tell if this is the same problem. I'm not confident enough to decide
> alone.

A percentage on its own is a number, not a reason. Both proposed labels are visible
without interaction, because the person is comparing — not picking from a menu.

## Four decisions I'd defend

**1. Two colour languages, strictly separated.**
Soft type tints say what a step *is* — trigger, condition, AI step. One saturated
accent says what the system is *doing* — selection, focus, progress, uncertainty.
Neither borrows from the other. By the twelfth node type, a palette that codes both
has stopped meaning anything.

**2. The conjunction belongs to the node, not the row.**
Letting people mix `and` / `or` inside one flat list produces logic whose meaning
depends on precedence rules nobody can see. Set once per node, the logic a user reads
is the logic that runs.

**3. Incomplete is not an error.**
A half-built condition is a normal state of a flow being built, so it isn't styled as
a failure. No red borders, no warning icons while someone is mid-thought — a quiet
marker in the node footer and a count in the top bar. Errors are for when you try to
run it.

**4. The system doesn't take credit for a decision it refused to make.**
Whatever the person chooses is recorded as theirs: *"Classified as Billing dispute ·
confirmed by you."* An interface that asks for help and then quietly absorbs the
outcome teaches people that asking was theatre.

## What I found by building it

The waiting state turned out to be the only looping animation in the whole prototype.
Everything else has a start and an end. The one state with no deadline is the only one
that never stops moving. I didn't plan that — a static comp could not have shown it to
me. That stayed true until someone asked what happens after five minutes —
see "What the comments changed" below.

## Deliberately not built

Zoom · minimap · true If/Else branching with two outgoing paths · multiple triggers ·
persistence · real model calls · dark mode · a properties panel.

Each of those is a real feature. None of them helps answer the question above, and the
list of things I chose not to build is part of the work.

## What I'd test next

The line between deciding alone and asking is a control on the canvas now. Ask me
below a percentage you set. On this ticket the classify step still reaches 62%. At
or above your line it classifies and continues. Under it, it stops and says why. Each
step shows whether it will run alone or ask, and Copy link keeps the percentage with
the canvas. The default is 80%, so this ticket still waits.

I still don't know whether a team sets that number once and never looks again. The
badges are there so the choice stays on the flow.

Steps that send or change something — send email, update a field, assign a queue,
draft a reply — ask before they act. Lookups and a summary run on their own. The
top bar can set none, some, or all of those. In a test run, approving one is still
recorded as confirmed by you. Sending it back with a reason shows
`Plan changed: … · you said …`. Route to a human still ends the run. The sample
flow includes a send email step, so the pause is there without adding one.

[DENYS: the paragraph above is the place to put this in your own words.]

## The assistant — honest at build time too

The AI step is honest at run time. The same question applies earlier: when an
assistant helps you *build* the flow, does it guess, or does it ask?

![The condition assistant beside a condition step: a plain-language read-back, a suggested row shown as a dashed draft, and what it would do to the sample ticket](./preview-assistant.png)

*Build — the assistant reads the condition back in plain words and shows a suggestion as a draft, with its effect on the sample ticket, before anything changes.*

Click ✦ on a condition step. The assistant:

- **Reads the condition back in plain words** — *"Runs when the ticket channel is
  Email and the customer's lifetime value is greater than 5,000"* — and says whether
  the sample ticket would pass.
- **Asks instead of guessing.** "Only VIP customers" could mean lifetime value or plan.
  It says it can't tell which one you mean, and asks.
- **Shows consequences before anything changes.** Suggestions appear as drafts and are
  never applied silently. Pick "Plan is Enterprise" and it warns you the sample ticket
  won't pass anymore.
- **Says when it can't help.** Ask for something it has no field for, and it lists the
  fields it knows instead of inventing one.
- **Leaves the authorship with you.** When you add a suggestion, it says *Added by
  you* — not "I added".

It sits next to the step it's about and moves with it, rather than living in a side
panel. On a canvas, position carries meaning: a floating window covers the work and
fights the pan.

The assistant is scripted — a keyword matcher, not a model. The point is the
behaviour, not the language understanding.

## The palette — what a flow can be made of

A canvas with a single "add step" button hides its own vocabulary: you can only learn
what a flow is made of by building one. The palette makes that visible — node types
grouped by what they do, searchable, and draggable onto the flow.

![The node palette open beside the canvas: Triggers, Logic, AI steps, Actions and Data](./preview-palette.png)

*Build — the palette lists what a flow can be made of, grouped and searchable, before you add a step.*

Groups: **Triggers** · **Logic** · **AI steps** · **Actions** · **Data**. The names are
deliberately generic. This prototype is about a class of problem, not a copy of any
product.

Two decisions carried over from the rest of the canvas:

- **A new node arrives unconfigured, and that is not an error.** A step with no
  scripted result still says *Not configured yet*, counts toward the incomplete total
  in the top bar, and blocks the run — with no red borders. Same rule as a half-built
  condition. Send email blocks until an account is chosen. The steps that send, change,
  or only read have a scripted result in this demo, so a finished one can run.
- **A refusal is a sentence, not silence.** Drag a second trigger onto a flow that
  already has one and it says so, instead of quietly rejecting the drop.

Click a card to append it, or drag it to choose where it lands; an insertion line shows
the gap it will fill. Cards are focusable and can be added from the keyboard.

## What the comments changed

I posted this on LinkedIn and people pushed on it. Two changes so far.

**The wait goes still.** Someone asked whether "waiting for you" still reads that way after five minutes, or starts to feel broken. I had never let it run past one. My guess was that motion has a shelf life, so now, after a minute, the pulse stops and the step says *Waiting since 14:02* instead. Stillness reads as patience. Movement reads as stuck.

Building it turned up a second moving thing I hadn't counted: the step's timer, ticking every tenth of a second. That had to stop too. So the only looping animation in the prototype now has an end as well.

**Mobile.** On a phone the template picker is a sheet in the column beside the sidebar. Search, the filters, and the footer each keep their own space, so the cards are not cut off by the buttons underneath. A step sizes to that column, and Test run sits on a bar at the bottom. A tablet keeps the centered picker, with the search on its own row and a footer that wraps instead of colliding.

**Next.** One blocked flow waiting for a person is honest. Forty of them is a queue nobody looks at. That's the next experiment.

## First run

A blank canvas is where a new user stalls: there is nothing to edit, and no
sense of what a finished workflow looks like. The prototype opens on a home
screen instead, with the template picker already up. Search, filter by category
or node, sort, and the one you choose opens on the canvas immediately — ready
to change, with no preview in between. Start from scratch is a blank canvas
with the same editor.

![First run: the template picker open over an empty canvas](./preview-first-run.png)

## Running it

```bash
npm install
npm run dev
# → http://localhost:3000/experiments/workflow-canvas
npm test
```

`npm test` runs the unit checks for flow editing, the run state machine, and the assistant's duplicate-condition rules.

Add `?still=5` to the URL to make the waiting state go still after 5 seconds instead of 60 — handy for recording.

Open [`?state=plan-changed`](https://denys-workflow-canvas.vercel.app/experiments/workflow-canvas?state=plan-changed) to see a plan the agent revised. Added, changed, and removed steps are marked on the canvas, with the caption `Plan changed: …` and a Before / After toggle. The same screen is linked as “See a plan change” in the template picker and on the canvas. Add `&compare=before` to open the earlier plan.

[DENYS: say this in your own words if you want the plan change next to the rest of the story.]

Built in my own time. Fake data throughout, no production code and nothing proprietary
— just enough to feel the interaction.
