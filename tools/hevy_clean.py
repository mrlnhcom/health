"""Normalize a Hevy workout_data.csv export before importing it.

Hevy weights were logged inconsistently. This converts every set to the real
load lifted, as confirmed by the owner (Dec 20, 2026):

- Bench Press (Barbell): usually logged as plates on each side. Values under
  100 lb become 2 x side + 45 lb bar. Values of 100 lb or more were already
  the full bar total and are kept.
- Bench Press (Smith Machine): logged per side, so doubled. The Smith bar's
  own weight is unknown and not added.
- Romanian Deadlift (Dumbbell): normally per hand. Values over 100 lb were
  both dumbbells added together, so they are halved to per hand.
- Pull Up (Weighted): logged as body weight plus added weight. Kept as is and
  marked load_includes_bodyweight.

Adds three columns: weight_lbs_logged (the original value), correction (why it
changed, empty if not) and load_includes_bodyweight.

Usage: python hevy_clean.py <hevy workout_data.csv> <output.csv>
Personal data: never write the output inside this repository.
"""
import csv
import sys

BAR_LB = 45


def correct(exercise, weight):
    """Return (corrected weight, note) for one set."""
    if weight is None:
        return weight, ''
    if exercise == 'Bench Press (Barbell)' and weight < 100:
        return weight * 2 + BAR_LB, 'per side -> 2x + 45 lb bar'
    if exercise == 'Bench Press (Smith Machine)':
        return weight * 2, 'per side -> 2x (Smith bar not added)'
    if exercise == 'Romanian Deadlift (Dumbbell)' and weight > 100:
        return weight / 2, 'both dumbbells -> per hand'
    return weight, ''


def main(src, dst):
    with open(src, encoding='utf-8-sig', newline='') as f:
        reader = csv.DictReader(f)
        rows = list(reader)
        fields = reader.fieldnames + ['weight_lbs_logged', 'correction', 'load_includes_bodyweight']
    changed = 0
    for r in rows:
        raw = r['weight_lbs']
        w = float(raw) if raw not in ('', None) else None
        new, note = correct(r['exercise_title'], w)
        r['weight_lbs_logged'] = raw
        r['correction'] = note
        r['load_includes_bodyweight'] = 'true' if r['exercise_title'] == 'Pull Up (Weighted)' else ''
        if note:
            r['weight_lbs'] = f'{new:g}'
            changed += 1
    with open(dst, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)
    print(f'{len(rows)} sets read, {changed} corrected -> {dst}')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
