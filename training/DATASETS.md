# Dice datasets

Allowed licences: public domain, CC0 and CC BY. Not allowed: non-commercial, no-derivatives or
unknown. A source is only used after its status below says **accepted**.

## Sources

Roboflow blocks automated reading, so nothing here is confirmed from the pages themselves yet. The
licences come from search results and are **not verified**. They are checked against the page (by the
owner, when downloading) and against the files inside each download.

| Folder          | Source                                                                                 | Licence, unverified | Why                                             | Status   |
| --------------- | -------------------------------------------------------------------------------------- | ------------------- | ----------------------------------------------- | -------- |
| `roboflow-dice` | [6 Sided Dice](https://universe.roboflow.com/roboflow-gw7yv/dice)                      | Public domain       | 359 images according to the search results      | to check |
| `bubble-craps`  | [Bubble Craps AI dice](https://universe.roboflow.com/bubble-craps-ai/dice-e6f20)       | Public domain       | Dice in a craps machine; check the camera angle | to check |
| `ycg-six-point` | [Six point dice detect](https://universe.roboflow.com/ycg/six-point-dice-detect-lwrsh) | CC BY 4.0           | On the original list                            | to check |
| `gameaids`      | [gameaids dice](https://universe.roboflow.com/gameaids/dice-sw1we)                     | CC BY 4.0           | Classes 1 to 6                                  | to check |
| `dice-tracker`  | [Dice Tracker D6](https://universe.roboflow.com/bbdicetracker/dice-tracker-d6)         | CC BY 4.0           | Classes are pip counts                          | to check |
| `mso3255`       | [DiceDetection](https://universe.roboflow.com/mso3255/dicedetection-a70dv)             | CC BY 4.0           | Classes are named `dice1`, `dice2` and so on    | to check |

Not used: `yolo-dice` by S003 (non-commercial licence), and the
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
