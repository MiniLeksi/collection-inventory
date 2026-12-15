# ADR 0002: One entry per manga volume

- Status: accepted
- Date: 2026-12-15

## Context

Manga is sold in numbered volumes, and the usual duplicate is a volume, for example buying volume 7 again. The brief listed no volume field.

## Options considered

- **One entry per series with ticked volume numbers:** less typing, and the missing volumes are easy to show. But there is only one cover per series, and volumes cannot have their own details.
- **One entry per volume:** each volume has its own cover, year and notes. More typing, but every volume can be seen and found separately.

## Decision

One entry per volume, with a `Volume` field. The owner wants to see every volume and its cover separately.

## Consequences

- Volumes of the same series are linked through the Series association, so the series page can list them in order and show any missing numbers.
- Adding many volumes at once will be tedious, so the add form should offer a fast way to add the next volume of a series (details to be settled in the spec).
- Search results must tell volumes apart, for example "Jujutsu Kaisen, vol. 7".
