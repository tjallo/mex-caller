# Dice datasets

Allowed licences: public domain, CC0 and CC BY. Not allowed: non-commercial, no-derivatives or
unknown. A source is only used after its status below says **accepted**.

## Sources

Checked on 2026-12-24 from the downloaded files: licence and classes in `data.yaml` and the README
files, counts and copies by script, labels by looking at samples of each source.

### Accepted

| Folder          | Source                                                                                                      | Licence       | Usable photos | Why                                                                                               |
| --------------- | ----------------------------------------------------------------------------------------------------------- | ------------- | ------------- | ------------------------------------------------------------------------------------------------- |
| `roboflow-dice` | [6 Sided Dice](https://universe.roboflow.com/roboflow-gw7yv/dice), version 3, by Roboflow                   | Public domain | 359           | Several dice colours, on a white table and on a Catan board, slanted view. Labels on the top face |
| `mso3255`       | [DiceDetection](https://universe.roboflow.com/mso3255/dicedetection-a70dv), version 2, by mso3255           | CC BY 4.0     | 153           | Closest to our use: two white dice on green felt, seen from above. Labels on the top face         |
| `dice-tracker`  | [Dice Tracker D6](https://universe.roboflow.com/bbdicetracker/dice-tracker-d6), version 1, by bbdicetracker | CC BY 4.0     | 73            | Black and white dice in a tray, dim light. Labels on the top face                                 |

What the conversion has to handle:

- `roboflow-dice` holds every photo twice, at 4032 and at 2048 pixels: keep one.
- `mso3255` lists its classes as five, four, one, six, three, two: map by name, not by number. Its
  images were stretched to a square.
- `dice-tracker` has up to three altered copies of 96 photos: keep one of each. Its six is a logo
  instead of pips, so drop the 23 photos that show it. Its labels are polygons.
- All 1,567 labelled dice were looked at on contact sheets (`contact_sheet.py`). `excluded.csv` lists
  the images left out: one wrong label, and dice with digits instead of pips.

### Dropped

| Folder         | Source                                                                                 | Why                                                                                           |
| -------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `bubble-craps` | [Bubble Craps AI dice](https://universe.roboflow.com/bubble-craps-ai/dice-e6f20)       | A copy of `roboflow-dice`, with 194 photos turned sideways so that their labels no longer fit |
| `gameaids`     | [gameaids dice](https://universe.roboflow.com/gameaids/dice-sw1we)                     | Labels on side faces, some with a wrong value; grey, noisy images of long wooden dice         |
| -              | [Six point dice detect](https://universe.roboflow.com/ycg/six-point-dice-detect-lwrsh) | Not usable according to the owner                                                             |

Not used either: `yolo-dice` by S003 (non-commercial licence), and the
[Edge Impulse dice set](https://docs.edgeimpulse.com/datasets/image/dice) (one class `dice`, without
the value, and its BSD licence is not on the allowed list).

## Before accepting a source

- The licence on its page and in its files is on the allowed list, and the two agree.
- It has a class for each face, 1 to 6.
- Labels are on the **top** face. Sources that label side faces are dropped.
- The image count, and whether the images are copies from another source on this list.
- For CC BY: the author, title and link for the credits.

## Download

For each source, in a browser with a free Roboflow account:

1. Open the link and look at the licence. If it is not Public Domain, CC0 or CC BY, skip the source
   and note what it says.
2. Click **Dataset** in the left sidebar. If there are several versions, take one without
   augmentations; otherwise the newest.
3. Choose the export format **YOLOv8** and **Download ZIP**. Don't use the download code: it contains
   your API key.
4. Unpack it into `training/data/raw/<folder>/`, with the folder name from the table. Leave all files
   as they are, including `data.yaml` and the `README` files.

The result looks like this, and git ignores all of it:

```
training/data/raw/
  roboflow-dice/
    data.yaml
    README.dataset.txt
    README.roboflow.txt
    train/images/  train/labels/
    valid/ ...     test/ ...
```

## The owner's photos

95 photos made on 2026-12-24 with a phone: red and cream dice on a mat, a dark table and two wooden
tables, in daylight. They stay in `training/data/raw/own/`, outside the repository. The agent labelled
89 of them. Left out: photos with a die that is cut off, hidden in a hand or lying in a bag.

They are divided per table. The cream dice on the brown wooden table are only used for testing.

## Synthetic images

`synthesize.py` renders 1,500 images, used only for training: coloured dice, wood, felt and printed
tables, dim light, glare, hands and cups.
