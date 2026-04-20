# Matchday Automator for Photoshop

A powerful and user-friendly ExtendScript plugin for Adobe Photoshop that automates the generation of matchday graphics. Designed to speed up repetitive tasks like updating lineups, team logos, match details (date, time, venue), and match graphics dynamically!

## Features

- **Automated Text Updates:** Seamlessly handles Name, Date, Time, Venue, and Lineup updates across multiple layers.
- **Dynamic Logo Placement:** Automatically places and scales team and tournament logos inside predefined boxes.
- **Dynamic Match Colors:** Automatically swaps shape colors based on whether the team is playing "Home" or "Away".
- **Dynamic Tournament Management:** Manage an unlimited number of tournaments! Assign custom logos, IDs, and full competition names via the script's UI. Toggles specific layer elements per competition.
- **Lineup Subsystem:** Easily toggle patches (Captain, GK), parse lineups quickly from WhatsApp texts.
- **Automatic Alignment:** Horizontally aligns match info details seamlessly regardless of their length.

## Installation

1. Download or specifically clone this repository.
2. Place the `MatchdayAutomator.jsx` file in any directory or directly in Photoshop’s Scripts folder:
    - **Windows:** `C:\Program Files\Adobe\Adobe Photoshop 202X\Presets\Scripts\`
    - **Mac:** `Applications > Adobe Photoshop 202X > Presets > Scripts >`
3. Restart Photoshop (Optional if running from `File > Scripts > Browse...`).

## Usage

1. Open your Matchday template PSD in Photoshop.
2. Run the script:
   - Go to `File > Scripts > Browse...` and select `MatchdayAutomator.jsx`.
3. Use the Matchday Generator UI to input all match details:
   - Set match settings (Our Logo, Opponent Logo, Date, Time, Venue).
   - Enter your Lineup manually or paste text from messaging apps into the "Quick Paste" box and click **Parse**.
   - Select Captains and Goalkeepers.
   - Configure custom Team Paths and full Tournament details in the **Settings** and **Tournaments** tabs.
4. Click **Update PSD**. The script will automatically scan your document and update all corresponding layers!

## Layer Naming Convention

For the script to magically update your template, your Photoshop layers **must** be named exactly as follows. The script searches for these specific strings (case-insensitive for some, but sticking to exact cases is highly recommended!).

### Text Elements
- `Text_Date`: The date of the match.
- `Text_Time`: The time of the match.
- `Text_Venue`: The match venue.
- `Text_Subs`: Substitute players list.
- `Text_Tournament`: The full name of the competition.

### Lineup Details
- `Lineup_Num_1` through `Lineup_Num_11`: Player jersey numbers.
- `Lineup_Name_1` through `Lineup_Name_11`: Player names.
- `Patch_Captain`: Group/Layer identifying the Captain's prefix (dynamically auto-positioned).
- `Patch_GK`: Group/Layer identifying the Goalkeeper prefix (dynamically auto-positioned).

### Layout Elements
- `Group_Time`: Used as the central anchor for horizontal alignment.
- `Group_SeparatorLogo`: Keeps layout anchored and spaced correctly.
- `ColorBlock_Home`: Shape layers that change to Home team hex colors dynamically.
- `ColorBlock_Away`: Shape layers that change to Away team hex colors dynamically.

### Toggles / visibility (Show/Hide)
- `Scorers_Home` & `Scorers_Away`: Toggled based on "Home" vs "Away" selection.
- `Tournament_YOURCOMP`, `Logo_YOURCOMP`, `Comp_YOURCOMP`: Toggled based on the active Tournament Name/ID (E.g., `Logo_ISL`).

### Smart Logo Placement Boxes
Create simple rectangle layers (solid or placeholder) naming them exactly as follows. The script places logos tightly into these boxes, keeping aspect ratios intact:
- `Box_TournamentLogo` (Standard padding)
- `Box_TournamentLogo_SPECIAL` (Half padding)
- `Box_HomeLogo`
- `Box_AwayLogo`
- `Box_HomeLogo_Lineup` (Twice the padding specifically for lineup screens)
- `Box_AwayLogo_Lineup`

## Data Persistence

The script automatically generates a `matchday_data.json` config file inside the directory it's run from! All paths, tournaments, and last-entered details will seamlessly load the next time you open the Automator.

## Author & Contributions

Feel free to open issues or submit pull requests with improvements!
