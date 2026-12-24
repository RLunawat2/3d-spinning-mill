# 3D Cotton Spinning Mill
Walkable 3D mill that teaches a learner how each machine works inside.
Ring spinning, 30s Ne cotton, ginned bale to cone. Toggle: carded / combed.

## Stack
Vite + three.js, plain JS, runs locally. No other libraries without asking.
- src/core/: scene, controls, UI, shared parts (roller, can, sliver, bobbin)
- src/machines/<name>.js: geometry + animation only
- src/data/<name>.json: all text, speeds, defects, sources, quiz
Reuse core parts; never duplicate them. Instance repeated parts. Load
internals only when a machine is opened.

## Every machine has
- Exterior, plus a cutaway/explode slider
- Correct rotation directions and speed ratios, slow-motion control, real
  speeds shown as numbers
- Visible fibre flow through the machine
- Clickable parts: name, job, what fails if it's faulty
- Panel: purpose, input, output, principle, settings, defects, waste

## Internals that must be visible
- blowroom: bale plucker, beaters, grid bars, mixing chambers, ducts
- card: licker-in, cylinder, flats, doffer, web to sliver, coiler
- drawframe: slivers in, roller pairs at rising speed, autoleveller
- comber (+ lap former): nippers, circular comb, top comb, detaching
  rollers, noil
- speedframe: drafting, flyer, bobbin, roving twist
- ringframe: drafting, spinning triangle, ring, traveller, spindle,
  balloon, cop build-up. Yarn drags the traveller; its lag behind the
  spindle winds the yarn.
- autoconer: unwinding, clearer, splicer, cone
- packing: conditioning, packing

## Accuracy
Max 4 web lookups per machine. Source URL for each number in the JSON.
Mark anything unverified or simplified; never invent figures.

## UI
Walk, orbit, jump-to-machine menu, mini-map. Mouse, keyboard, touch.
Light/dark, text size, reduced motion. Smooth on an ordinary laptop.

## Working rules (save tokens)
- Spec is settled: skip brainstorming, planning docs, TDD, worktrees and
  subagents.
- text-to-cad:cad only for ring, traveller, spindle, flyer and comber
  nippers, exported as small GLB. One attempt each, then use three.js.
- Don't use mojulo.
- Read only the files the stage needs. Edit; don't rewrite whole files.
- Check: build passes, no console errors, max 3 screenshots per machine.
- Finish with 5 lines or fewer: done, simplified, unsure. Tick the stage,
  then stop.

## Stages
- [x] 1. Core + floor with labelled placeholder boxes + full ringframe
- [x] 2. blowroom, card
- [x] 3. drawframe, comber
- [x] 4. speedframe, autoconer, packing
- [x] 5. Fibre tour (bale to cone), before/after view, quizzes
- [x] 6. Experiments: draft, twist, spindle speed -> count, strength, end
      breaks (labelled as simplified models)

## Notes
- Laptop only (1366x768 and up): skip phone and touch work.
- Use current machine models; name the model in the JSON "basis" field.
- Shared machine parts live in src/core/parts.js: check there before building.
- src/dev/check.js (dev only) has audit() and sheet(); run audit() after changes.
- Commit ce51e24 on main is mid-Stage 4 and does not build; stage-4 does.
- Weak sources: conditioning (one 2008 blog); vacuum and moisture are assumed.
- Ring frame figures come from search summaries, a few from the G 37.
- Card flat speed and gaps are from an older card; roller sizes are assumed.
- Insides of comber heads, lap belt path and autoconer units are assumed.
- Tour stops: data/tour.json. Before/after: data/compare.json. Quiz: in each
  machine's JSON, first option is the right one. check.js has auditTour(),
  auditCompare() and auditQuiz().
- Tour, before/after and quiz wording is general knowledge, not sourced.
- Experiment (ring frame): model in core/experiment.js, constants and sources in
  data/experiment.json, check with auditLab(). How strongly breaks and strength
  react is assumed; sources were read from search summaries only.
- Hindi: English stays the source text; data/hi.json maps it to Hindi through tr()
  in core/i18n.js. New or changed text needs a new entry there: auditHindi() lists
  what is missing. Translated by Claude, not checked by a textile specialist.
- Hosted on GitHub Pages: every push to main builds and publishes the page
  (.github/workflows/pages.yml). The repository is public.
  Settings > Pages > Source must stay on GitHub Actions: Deploy from a branch
  serves the unbuilt source and the page goes blank.
