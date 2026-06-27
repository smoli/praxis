# Question Bank

A reservoir of probing questions, organized by topic. Don't fire these like a
checklist — pull the two or three that fit the current thread, ask them, listen,
and let the answers steer the next ones. Their job is to break vagueness, not to
fill out a form.

## Problem & motivation

- What can't you do today that this would let you do?
- How are you (or others) working around the problem right now?
- How often does this pain occur, and what does it cost when it does?
- Who has complained about this — or is it a hunch?
- What happens if we build nothing? Why is now the right time?

## Goals & non-goals

- If this is a success in six months, what's observably different?
- What's the one thing it absolutely has to nail to be worth doing?
- What are you explicitly _not_ trying to do here?
- Which tempting adjacent features are we consciously leaving out of v1?
- How will we measure whether it worked?

## Users & stakeholders

- Who is the primary user? Walk me through their day where this fits.
- How technical are they? What tools do they already live in?
- Who else is affected — reviewers, admins, downstream systems?
- Who gets to decide the requirements when people disagree?
- Is the user the same person as the buyer / the maintainer?

## Domain & vocabulary

- List the core "nouns" of this system. Define each in one sentence.
- When you say "<term>", what exactly is and isn't one?
- What's the lifecycle of a <entity> — created how, changed how, deleted how?
- Which entities relate to which, and with what cardinality (one/many)?
- Are there terms you and your users use differently?

## Behavior & journeys

- Walk me through the single most common task, step by step.
- At this step, what exactly does the user see and do next?
- What's the very first thing a brand-new user encounters (empty state)?
- Where does data come from, and where does it end up?
- What should happen when two things happen at once?
- What's the slowest/largest realistic case, and is that flow still OK?

## Unhappy paths & edge cases

- What happens when the input is empty? Enormous? Malformed?
- What happens when an operation fails halfway through?
- What's the behavior offline / when a dependency is down?
- Can two users (or two processes) touch the same thing simultaneously?
- What's irreversible here, and should it be?
- What does "deleted" actually mean — gone, hidden, archived?

## Constraints

- What's fixed and non-negotiable (stack, platform, deadline, budget)?
- What existing systems must this fit into or talk to?
- Where must the data live, and are there privacy/regulatory limits?
- Who's building and maintaining this, and how much time do they have?
- What's the deployment/runtime target (desktop, server, browser, embedded)?

## Quality attributes (make them numeric)

- How fast is "fast enough" for the key operation, at what data size?
- How many users / documents / events at peak? At the 10x case?
- What's the tolerance for downtime or data loss?
- What are the security and access-control expectations?
- Accessibility, localization, offline — in or out?

## Assumptions & risks

- What are we taking on faith that, if wrong, breaks the whole thing?
- What's the riskiest part technically — what could we fail to build?
- What depends on something outside our control?
- What's the most likely reason this gets abandoned or rewritten?

## Critical / challenge prompts

- I notice X and Y seem to conflict — which one wins?
- This sounds simple, but consider <edge case>. Still simple?
- You described a solution (<X>); what's the underlying need it serves?
- If we cut this feature entirely, what actually breaks?
- What would a skeptic on your team push back on hardest here?
- Is this requirement, or a preference? How do we know if we got it wrong?

## Convergence checks

- Is every must-have flow defined end to end, including failures?
- Does every key term have one agreed definition?
- Are the open questions all either resolved or safely deferred?
- Could a developer who wasn't in this conversation build from the spec?
- Is anything in here actually a design/implementation decision we should defer?
