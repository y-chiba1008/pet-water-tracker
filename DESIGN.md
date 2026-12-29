---
name: Warm Watercare
colors:
  canvas: "#FAF7F2"
  surface: "#FFFFFF"
  surface-chrome: "#fff8f5"
  surface-subtle: "#F5EFEB"
  surface-subtle-hover: "#eae1da"
  surface-cell: "#fcf2eb"
  border: "#E7DFD8"
  text: "#292524"
  text-muted: "#78716C"
  text-faint: "#A8A29E"
  primary: "#0EA5E9"
  primary-hover: "#0284C7"
  primary-deep: "#006591"
  primary-soft: "#E0F2FE"
  on-primary: "#FFFFFF"
  accent-cyan: "#38BDF8"
  accent-terracotta: "#EA580C"
  breakdown-bowl-1: "#0284C7"
  breakdown-bowl-2: "#7C3AED"
  breakdown-bowl-3: "#059669"
  breakdown-bowl-other: "#A8A29E"
  breakdown-individual: "#EA580C"
  preset: "#eaeef4"
  preset-hover: "#e4e8ee"
  warning: "#F59E0B"
  warning-soft: "#FEF3C7"
  danger: "#ba1a1a"
  danger-hover: "#93000a"
  danger-soft: "#ffdad6"
typography:
  amount-input:
    fontFamily: Geist Variable
    fontSize: 32px
    fontWeight: "700"
    lineHeight: 38px
  stat:
    fontFamily: Geist Variable
    fontSize: 28px
    fontWeight: "700"
    lineHeight: 36px
  heading:
    fontFamily: Geist Variable
    fontSize: 16px
    fontWeight: "600"
    lineHeight: 24px
  body:
    fontFamily: Geist Variable
    fontSize: 14px
    fontWeight: "400"
    lineHeight: 20px
  caption:
    fontFamily: Geist Variable
    fontSize: 11px
    fontWeight: "500"
    lineHeight: 14px
rounded:
  lg: 0.625rem
  xl: 0.875rem
  2xl: 1.125rem
  full: 9999px
spacing:
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
  space-2xl: 3rem
---

## Brand & Style

This design system is crafted for a focused feline hydration tracking application, where meticulous health monitoring meets the tenderness of domestic pet care. Daily water logging is an act of affection and vigilance, especially critical for feline kidney and urinary health. The interface removes all clinical coldness, adopting a clean, warm, and gentle aesthetic that blends soft domestic warmth with clear, medical-grade clarity.

### Personality & Emotional Tenor

- **Caring & Attentive:** Soothing, gentle, and non-intrusive. It turns repetitive daily recording (measuring bowl volume, logging direct syringe drinks) into a calm, reassuring routine.
- **Trustworthy & Accurate:** Numbers, millilitre scales, timestamps, and charts are presented with rigorous precision and zero visual ambiguity.
- **Domestic & Organic:** Soft cream backgrounds, white cards with warm beige panels, and quiet terracotta accents echo natural ceramics, wooden floorboards, and sunlit living spaces.

### Design Movement

**Soft Organic Minimalism with Tactile Comfort:** The design pairs clean modern functionalism with organic warmth. Instead of harsh hospital whites or hyper-dense spreadsheet tables, the interface uses generous breathing room, smooth pill badges, rounded ceramic-like cards, and soft ambient drop shadows that evoke physical ceramic bowls resting on a clean surface.

## Colors

The palette balances hydration clarity (crisp sky & cyan water tones) against domestic comfort (creams, warm stones, and soft terracotta).

### Color Logic

- **Primary (`#0EA5E9` / Hydration Blue):** Primary action buttons, today's date and amount in the calendar, and the today summary card. Hover state is `#0284C7`.
- **Primary Hover / Water Text (`#0284C7`):** Also used for water-related text and icons on light backgrounds: the "設置中" status, field icons, and text links.
- **Primary Deep (`#006591`):** The active bottom navigation item, icons in the bowl management screens, and the avatar fallback.
- **Primary Soft (`#E0F2FE`):** Backgrounds for water badges, icon circles, and the intake preview.
- **Calming Cyan (`#38BDF8`):** The pulse of the active status dot.
- **Warm Terracotta (`#EA580C`):** A small accent: the remaining-amount icon, the monthly average icon, Sundays, and the required mark in the bowl name field. The one larger use is the individual-record series in the intake breakdown (see Intake Breakdown Colors).
- **Neutral (`#292524` / `#78716C` / `#A8A29E`):** Main text, secondary text, and faint text (placeholders, disabled controls, unrecorded days).
- **Danger (`#ba1a1a`):** Destructive buttons, logout, and required marks. Hover state is `#93000a`, soft background is `#ffdad6`. Error text uses the shadcn `text-destructive` token.
- **Warning (`#F59E0B` on `#FEF3C7`):** The intake preview while the entered amount is abnormal.

These colors are written as Tailwind arbitrary values (e.g., `bg-[#0EA5E9]`). The shadcn theme variables in `src/index.css` remain the default grayscale, so `bg-primary` is not Hydration Blue.

### Intake Breakdown Colors (v2)

Used where intake is split by source: the stacked bar chart, and the breakdown bar, legend, and row icons of the daily record list.

- **Bowls:** `#0284C7`, `#7C3AED`, `#059669`, assigned to the existing (not deleted) bowls in registration order.
- **Other bowls (`#A8A29E`):** The fourth and later bowls and deleted bowls, combined as "その他の水皿" in the chart. Their row icons use `#78716C`.
- **Individual records (`#EA580C`):** Always on top of the bowls in a stacked bar.

Do not add more bowl hues. With individual records, every pair stays distinguishable with typical color vision and under protanopia and deuteranopia. Under tritanopia, the first and third bowl colors look almost the same. Color is never the only cue: show the bowl name in the legend, the tooltip, or the row.

### Background & Surface Hierarchy

- **Canvas (`#FAF7F2`):** The page background inside the app shell.
- **Chrome (`#fff8f5`):** The header (80% opacity with blur), bottom navigation, account menu, and the login page background.
- **Surface Card (`#FFFFFF`):** Containers on the canvas.
- **Surface Subtle (`#F5EFEB`):** Input backgrounds, neutral badges, cancel buttons, and panels inside cards. Hover state is `#eae1da`.
- **Calendar Cell (`#fcf2eb`):** The background of day cells.
- **Border Gentle (`#E7DFD8`):** The few places that need a line, such as dividers, graph grid lines, and outlined buttons.

## Typography

All text, including headings and numbers, uses **Geist Variable** (`--font-sans` in `src/index.css`; `--font-heading` points to the same font). Hierarchy comes from size and weight, not from a second typeface.

### Japanese & Cross-Platform Pairing

Japanese glyphs fall back to the platform's sans-serif font:
`font-family: "Geist Variable", sans-serif;`

### Numeric & Measurement Typography

Daily totals, the monthly average, calendar amounts, and the intake preview use tabular numbers (`tabular-nums`) in semibold or bold, so that digits align without jitter.

## Layout & Spacing

Hydration recording is fundamentally mobile-first, intended to be operated with one hand next to a sink or kitchen counter, yet refined when viewed on desktop and tablet dashboards.

### Layout Philosophy

- **Container Constrained:** Because this is an intimate 2-user shared household tool, dashboards and forms do not stretch into endless wide horizontal bands. The header, content, and bottom navigation of every screen are centered with a max-width of `768px` (`max-w-screen-md`). The login page is limited to `390px`.
- **Rhythm & Grid:** Built on an 8px base rhythm (`space-xs` = 4px, `space-sm` = 8px, `space-md` = 16px, `space-lg` = 24px, `space-xl` = 32px, `space-2xl` = 48px).

### Responsive Adaptation

- **All widths:** Single-column stack with `1rem` (16px) side padding. Only the two summary cards on the home screen sit side by side. The header (64px) and the 4-item bottom navigation (64px) are fixed.
- **Mobile (< 640px):** The bowl form dialog opens as a sheet fixed to the bottom edge.
- **Tablet & Desktop (≥ 640px):** The bowl form dialog moves to the center of the screen. The delete confirmation dialog widens from `max-w-xs` to `max-w-sm`, and its icon and text change from centered to left-aligned. The login heading grows from 22px to 28px. Other layouts stay the same.

## Elevation & Depth

Visual hierarchy uses **tonal layering** reinforced by **gentle warm ambient diffusion**. Harsh, pitch-black shadows are avoided in favor of warm stone-tinted drop shadows that simulate sunlight on clean ceramic.

### Surface Tiers

1. **Background Layer (Level 0):** Canvas background (`#FAF7F2`).
2. **Resting Container Layer (Level 1):** Main content cards (`#FFFFFF`, no border, shadow `0 2px 8px -2px rgba(120, 113, 108, 0.06)`).
3. **Floating Layer (Level 2):** The account menu (`#fff8f5` with shadow `0 8px 24px rgba(120, 113, 108, 0.16)`) and the graph tooltip (`#FFFFFF` with shadow `0 8px 20px -4px rgba(120, 113, 108, 0.12)`, shown as a panel below the chart).
4. **Modal / Action Sheet Layer (Level 3):** The bowl form and confirmation dialogs (`#FFFFFF` with shadow `0 16px 36px -6px rgba(41, 37, 36, 0.16)`).

### Atmospheric Glow

Primary action buttons utilize a very subtle tinted halo: `box-shadow: 0 4px 14px 0 rgba(14, 165, 233, 0.25)`.

## Shapes

The design system uses clearly rounded corners for a soft, approachable feel. The radii come from `--radius: 0.625rem` in `src/index.css`, so they differ from the Tailwind defaults.

### Corner Radii Guidelines

- **Calendar Cells, Status Rows in Cards:** `rounded-lg` (10px)
- **Cards, Inputs, Panels, Bowl Selector Items, Account Menu:** `rounded-xl` (14px)
- **Dialogs, Bottom Sheets:** `rounded-2xl` (18px). The mobile sheet uses it for the top corners; its bottom corners are `rounded-xl` (14px).
- **Buttons, Status Pills, Preset Chips, Segmented Controls:** `rounded-full`

### Border Treatment

Cards and inputs have no border; separate them with background color and shadow. Where a line is needed (dividers, outlined buttons, the login card), use a 1px line in `#E7DFD8`, or `#F5EFEB` for a divider inside a form. The selected bowl uses `#0EA5E9` at 20% opacity. Never use hard borders or stark black outlines.

## Motion

Repeating animations (the dot of an active bowl and the login redirect message) stop when the OS "reduce motion" setting is on (`motion-reduce:animate-none`). The dot and the text stay visible.

## Components

### 1. Buttons

- **Primary Action:** Pill-shaped (`rounded-full`), background `#0EA5E9`, white semibold text, shadow `0 4px 14px rgba(14, 165, 233, 0.25)`, hover background `#0284C7`. Height is 48px; the "水皿を追加" button in the list header is 40px.
- **Cancel / Neutral Action:** Pill-shaped, 48px high, background `#F5EFEB`, semibold text `#78716C`, hover background `#eae1da`. The "再読み込み" button adds a `#E7DFD8` border.
- **Destructive Confirmation:** Pill-shaped, 48px high, background `#ba1a1a`, white semibold text, hover background `#93000a`.
- **Subtle / Ghost:** Transparent background, text `#78716C`, hover background `#F5EFEB`. Used for month steppers and icon buttons. The delete icon button turns `#ba1a1a` on a light `#ffdad6` background on hover.
- **Google Login:** Pill-shaped, 56px high, white background, border `#E7DFD8`, text `#292524`.

### 2. Form Inputs & Number Fields

- Built specifically for quick entry of water amounts (`ml`) and times.
- Background `#F5EFEB`, no border, `rounded-xl`, text color `#292524`.
- Amount fields show a centered 32px bold number with an `ml` suffix fixed at the right side in semibold `#78716C`. On focus, the background turns white with `shadow-md`.
- The bowl name field turns white on focus with a 3px ring in `#0EA5E9` at 40% opacity.
- Amount fields have preset chips below them (`#eaeef4`, hover `#e4e8ee`, semibold 12px text).
- Named presets (v2) are a second row of chips on the individual record form: background `#E0F2FE` (hover `#bae6fd`), the name in `#292524` and the amount in `#0284C7`. A text link to the preset screen sits below them.
- The water content calculator in the preset dialog is a `#fcf2eb` panel with white inputs.
- Date-time fields have a "現在時刻にする" text link in `#0284C7` next to the label. On focus, the field behaves like the amount fields: the background turns white with `shadow-md`.

### 3. Cycle Status Cards (Water Bowl Status)

- **設置中 (active cycle):** Badge with background `#E0F2FE` and text `#0284C7`.
- **待機中 (no active cycle):** Badge with background `#F5EFEB` and text `#78716C`. On a `#F5EFEB` panel, the badge background is white.
- **Bowl selector (record screen):** Horizontally scrolling 140px cards with the bowl name, status badge, and the start time and amount. Unselected cards are 60% opaque.
- **Status panel (record form):** A `#F5EFEB` panel at the top of the form. While a cycle is active, it shows the start time, start amount, and elapsed time. While waiting, it shows when the last cycle ended. A round white icon button at the right opens a menu (edit, delete, undo) styled like the account menu.
- **Bowl list (management screen):** One card per bowl with edit and delete icon buttons and a status row. The dot in the status row pulses while the bowl is active.
- **Intake preview:** Shown once a remaining amount is entered: the calculation (`{start}ml − {end}ml`) and the resulting amount in 24px bold `#0284C7` on `#E0F2FE`, updated as the user types.

### 4. Validation Errors

- Show input errors (such as `終了容量 > 開始容量` or an inconsistent time) as small red text (`text-destructive`) directly below the field, not as a separate banner. The exception (v2) is an error that involves more than one field in the record edit dialog (start after end, or overlapping periods): show it once, below the fields and above the save button.
- While the entered amount is abnormal, the intake preview box switches to background `#FEF3C7` with the value in `#F59E0B`.

### 5. Hydration Calendar Cell

- Fixed height of 56px, `rounded-lg`, background `#fcf2eb`. Days outside the month are 35% opaque.
- Top: Small day number (12px). Weekdays are `#78716C`, Sundays `#EA580C`, and Saturdays `#0284C7`.
- Center: Amount in 11px semibold (e.g., `185ml`). Unrecorded days show a quiet dash `—` in `#A8A29E`.
- Today: Background `#E0F2FE` at 70% opacity, with the number and amount in bold `#0EA5E9` and a small dot at the top right.

- Days of the displayed month up to today are buttons. The selected day has a 2px inset ring in `#0284C7` on a white background (today keeps `#E0F2FE`). Other days cannot be selected.

### Preset List and Help (v2)

- The preset screen has a count card with a 40px add button, then one white card with a row per preset (name, amount in 16px bold, edit and delete icon buttons), separated by `#F5EFEB` lines. The 20-preset limit notice is `#006591` text on `#E0F2FE`.
- The help screen shows the package label as an inline SVG, without real product names, logos, or photos. The two values to read are outlined in `#0284C7` and numbered.

### Daily Record List

- Shown below the calendar for the selected day: a white card with a heading (date and total) and one row per record, separated by `#F5EFEB` lines.
- Under the heading, a 6px pill-shaped ratio bar (2px gaps) and the name and amount of each bowl and of individual records, each with an 8px square in its breakdown color.
- Rows have a 32px round icon, the details, and the day's amount in 16px bold. Bowl records use a water icon in the bowl's breakdown color on a 14% tint of it (see Intake Breakdown Colors); individual records use a cup icon (`#EA580C` on `#fff0e8`).
- Each row is a button with a faint pencil icon (`#A8A29E`) at the end. It opens the record edit dialog.

### 6. View Switcher (Segmented Control)

- Switches between "カレンダー" and "グラフ", each with an icon.
- Pill container (`#F5EFEB`, padding `4px`, inner shadow).
- The active item is a white pill (shadow `0 2px 6px rgba(0, 0, 0, 0.06)`, text `#292524`); the inactive item has text `#78716C`. Both are semibold 14px.

### Record Edit Dialog

- A bottom sheet on mobile and a centered dialog from 640px, like the preset dialog. Fields are the same as on the record screens.
- A note that a neighboring record also changes is `#006591` text on `#E0F2FE` with a link icon.
- "この記録を削除" is a 40px ghost button in `#ba1a1a` below the cancel and save buttons.

### 7. Daily Intake Chart

- A stacked bar chart of the last 30 days, one bar per day, in the Intake Breakdown Colors. A 1px white line separates the segments.
- The legend above the chart lists the bowls with records in the period and "個別給水".
- Tapping (or hovering over) a bar shows the date, the total, and each amount in a panel below the chart.
