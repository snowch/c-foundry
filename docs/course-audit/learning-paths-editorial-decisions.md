# Named learning paths in Course contents (#13)

## Scope and provenance

- [Owner acceptance specification](https://github.com/snowch/c-foundry/issues/13#issuecomment-7370666087).
- [Published gap reproduction](https://github.com/snowch/c-foundry/issues/13#issuecomment-7371227124): actual Pages deployment 8249233797, served commit `ae685d0485672bef1bc2c9204cb0bd86591baf87`, fresh and same-context reload at 390 and 820 pixels showed the SIMD foundation chapters but no named standalone architecture links.
- [Independent prerequisite acceptance](https://github.com/snowch/c-foundry/issues/13#issuecomment-7375028476): all seven SIMD chapters are now present on main `cce5c299f30a62e0a4b5d7f5f681e9baf6aa466e`.

## Editorial and navigation decisions

The compact numbered parts remain the primary C curriculum. The map and Contents share a single generated learning-path renderer. The architecture path groups actual accepted model metadata into C source/data/instructions, CPU execution, memory hierarchy/virtual addresses, and multicore. Each of the 16 standalone slices has its actual embedded C prerequisite; the introduction and multicore overview are also explicit destinations. The three multicore models name their respective embedded C lessons. The chapter outline and part overview expose meaningful model names for the relevant original chapters. The Part 10 summary describes both foundations and applications; the seven chapters remain in the normal registry.

The TinyDB path links directly to the eight existing checkpoint headings, using their actual IDs and text, rather than inventing a new curriculum or an additional completion field. Route navigation focuses the existing heading and rejects unknown checkpoint destinations. Model navigation and project shortcuts are not lesson or practice marks, do not initialize a runtime or overwrite a draft, and do not represent mastery. No additional lesson or practice IDs were registered.

The shared hub and navigation inventories cover the new named links, headings, prerequisites, route-specific open/current states and breadcrumbs. Baseline original values and rationale remain unchanged for all surviving keyed audit rows. Some changed/added positional fields and the generated order account for the larger JSON diff. The current source remains the generator input, not the generated ledger.

## Acceptance and limits

The browser test uses independent expected route, label and anchor inventories and checks them against the built site's actual model registry, Contents, full map, and seven Part 10 chapters. It navigates the real model and checkpoint links, verifies focus/current state, independent progress and disclosure retention, keyboard/touch at four viewport widths and two themes, and current-version offline navigation. It is included in the existing hub gate; required native, guest and hosted CI checks are not removed. No new C examples or native mirrors are authored in this navigation package.

Post-deployment acceptance is intentionally separate: only after the exact-head independent review, required CI, merge and main Pages deployment, compare the actual deployment commit to the served release manifest; repeat phone/tablet Contents tests in isolated fresh and reloaded current-version browser contexts, verify named links and Part 10/checkpoint destinations, and record the actual release identity. Local built-site verification is not proof of a deployed release or use on physical devices.
