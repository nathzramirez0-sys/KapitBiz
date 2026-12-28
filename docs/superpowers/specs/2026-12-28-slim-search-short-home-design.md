# Slimmer Directory search, shorter home page

Date: 2026-12-28. Items 5 and 6 of the agreed list of improvements.

## Why

- On phones the search filled half of the Directory page, so the first business started at 607px of a
  740px screen.
- The home page was about 10 phone screens long and showed the categories twice in a row: the strip
  and the tiles.

## Directory search (up to 767px wide)

- Two lines: what, then where with an icon button for Search beside it. One line from 640px.
- The field labels, the "Sort by" label and the word Search are still there for screen readers. The
  labels use `font-size: 0`, so each one still makes its whole field the tap target.
- No intro line, a smaller title. Filter chips come first, then the count and the sort on one line.
  When nothing is found there is no sort.
- The place suggestions run on under the button, so names are not squeezed.
- From 768px nothing changes.

## Home page

- Categories once: the tiles stay, because all 14 show at once with their full names. The sticky
  strip is now only on the Directory, where it is the category filter.
- "More to discover": three rows without descriptions on phones (up to 699px), and still the tile to
  the full directory. Wider screens keep five.
- "How it works": one short list on phones, no illustrations; two cards in a row from 640px, all four
  in one row from 1200px.
- The "Want your business listed?" band has no illustration on phones (up to 519px).

## Considered and not done

- Keeping the strip and dropping the tiles: shorter still, but a phone shows only 5 of 14 categories
  in the strip until you swipe.
- Hiding the search behind a button: slimmer still, but it adds a tap to the main thing people do here.

## Result (phone, 375 × 740)

| | Before | After |
|---|---|---|
| Directory: first business starts at | 607px | 377px |
| Home page length | 7,532px (10.2 screens) | 5,606px (7.6 screens) |
