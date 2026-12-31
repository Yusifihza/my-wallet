# My Wallet Design System (DESIGN.md)

## Design Read & Dials

Reading this as: Personal finance web app for Indonesian mobile and desktop users tracking wallets, daily expenses, budgets, and shared goals, in a tactile retro-playful teal-gold-coral style adapted from `flip7-card-game-DESIGN.md`, dial **ENERGY 2 / RHYTHM 2 / MOTION 1**.

- **Dial:** `ENERGY 2 / RHYTHM 2 / MOTION 1`
- **Default Theme:** Light Mode (`data-theme="light"`), with a fully functional Dark Mode toggle in the header and Settings (R-21, R-34).
- **Conflict Resolutions (R-37, owner-confirmed 2026-12-31):**
  - K1 (Colored glow on every interactive element): Dropped, follow R-13 and R-12 (selective elevation only).
  - K2 (Every button pill-shaped): Dropped, follow R-11 (tiered radius hierarchy).
  - K3 (Colored left stripe on every card): Dropped, follow R-01 and R-31 (state-only left stripe for active navigation or over-budget warnings).
  - K4 (Emoji in section titles and labels): Dropped, follow R-04 and R-36 (no decorative emoji in UI copy).
  - K5 (Infinite bounce and pulse loops): Dropped, follow R-19 and R-39 (tactile hover/press states and brief <= 200ms transitions, full `prefers-reduced-motion` support).

## Identity & Purpose Decisions (R-31)

- **Why this color palette:** Airy teal (`#EFF8F7`) and crisp white (`#FFFFFF`) cards paired with warm cream (`#FFF8E7`) input wells make daily financial logging feel calm and tangible like stationery, while one deliberate Warm Gold (`#FFD23F` with `#0F2B2A` ink, 10.39:1 contrast) marks the primary action without competing with red/coral expense signals.
- **Why this dark mode:** Deep ocean-teal slate (`#0B191B` base, `#122427` surface, `#1A3135` recessed well) preserves the same teal-gold-coral identity at night while keeping every text and button pair at or above WCAG AA 4.5:1.
- **Why this typography:** `Plus Jakarta Sans` (weights 400 to 800) with `tabular-nums` gives extra-bold 800 tactile headlines and clean aligned Indonesian Rupiah figures without relying on AI-default monospace (`JetBrains Mono` removed).
- **Why this layout:** Beranda leads with one focal point (the Net Worth card), paired with an asymmetric Cashflow + Savings summary instead of four identical stat cards, followed by dashed-header sections so each visual group reflects the decision the user makes there.
- **Why this spacing and elevation:** Cards stay grounded with a crisp 1.5px structural border instead of floating shadows everywhere; elevation shadow is reserved for layers that physically float above content (the Floating Chat Bar, toast, and modals).
- **Why these icons:** Standard UI icons are chosen for direct functional meaning (Wallet, Camera, Compass, MessageSquarePlus, ScanLine) and generic AI sparkle glyphs and decorative emoji are removed.

## Color System (WCAG AA >= 4.5:1 Verified)

### Light Mode (Default)

| Token | Value | Role | Contrast Check |
|---|---|---|---|
| `--mw-bg` | `#EFF8F7` | Page canvas (Flip7 Surface Base) | `#0F2B2A` text = 13.89:1 |
| `--mw-surface` | `#FFFFFF` | Grounded card surface | `#0F2B2A` text = 15.01:1 |
| `--mw-surface-2` | `#E4F3F1` | Soft teal tint for secondary surfaces | `#0F2B2A` text = 13.10:1 |
| `--mw-cream` | `#FFF8E7` | Warm cream well for form inputs | `#0F2B2A` text = 14.17:1 |
| `--mw-text` | `#0F2B2A` | Primary deep teal-ink | 15.01:1 on white |
| `--mw-text-muted` | `#3D5B59` | Secondary labels and descriptions | 7.40:1 on white |
| `--mw-text-dim` | `#4F6E6C` | Tertiary captions and metadata | 5.56:1 on white, 5.25:1 on cream |
| `--mw-primary` | `#147A75` | Structural brand teal for text & borders | 5.16:1 on white, 4.53:1 on soft |
| `--mw-primary-fill` | `#147A75` | Solid teal buttons with white label | 5.16:1 white on teal |
| `--mw-accent` | `#FFD23F` | Deliberate Gold accent for focal CTAs | `#0F2B2A` ink = 10.39:1 |
| `--mw-income` | `#167845` | Income figures | 5.52:1 on white |
| `--mw-expense` | `#B5351A` | Expense figures and over-budget alerts | 6.23:1 on white, 5.41:1 on `#FEF0EC` soft |
| `--mw-saving` | `#186FA3` | Saving and goal progress | 5.47:1 on white |
| `--mw-transfer` | `#425866` | Transfer entries | 7.45:1 on white |
| `--mw-warn` | `#9A5B00` | Warning states | 5.43:1 on white |

### Dark Mode

| Token | Value | Role | Contrast Check |
|---|---|---|---|
| `--mw-bg` | `#0B191B` | Deep ocean-teal canvas | `#EFF8F7` text = 16.63:1 |
| `--mw-surface` | `#122427` | Grounded card surface | `#EFF8F7` text = 14.87:1 |
| `--mw-surface-2` | `#1A3135` | Recessed secondary well | `#EFF8F7` text = 12.67:1 |
| `--mw-cream` | `#182C2E` | Warm-tinted dark input well | `#EFF8F7` text = 13.40:1 |
| `--mw-text` | `#EFF8F7` | Primary light teal-white ink | 14.87:1 on surface |
| `--mw-text-muted` | `#A5C4C1` | Secondary labels | 8.62:1 on surface |
| `--mw-text-dim` | `#89ABA7` | Tertiary metadata | 6.46:1 on surface, 5.50:1 on surface-2 |
| `--mw-primary` | `#4FD1C5` | Structural teal text & active icons | 8.61:1 on surface |
| `--mw-primary-fill` | `#147A75` | Solid teal buttons with white text | 5.16:1 white on teal |
| `--mw-accent` | `#FFD23F` | Deliberate Gold focal CTA | `#0F2B2A` ink = 10.39:1 |
| `--mw-income` | `#5CE19E` | Income figures | 9.73:1 on surface |
| `--mw-expense` | `#FF8A6A` | Expense figures | 6.96:1 on surface |
| `--mw-saving` | `#6BC2F2` | Saving figures | 8.13:1 on surface |
| `--mw-warn` | `#FFD23F` | Warnings | 11.12:1 on surface |

## Radius & Elevation Hierarchy

- `8px` (`rounded-lg`): compact inline tags, keyboard shortcuts, progress bars.
- `12px` (`rounded-xl`): form inputs, secondary buttons, nav rows.
- `18px` (`rounded-2xl`): standard content cards, modals interior blocks.
- `24px` (`rounded-3xl`): Hero Net Worth card and top-level modal containers.
- `999px` (`rounded-full`): reserved for Floating Chat Bar capsule and compact status chips.
- Elevation: grounded cards have zero drop shadow (`1.5px solid var(--mw-border)`); only floating overlays (FloatingChatBar, Toast, Modals/Drawers) cast `--mw-elevated-shadow`.

## Identity Motifs

1. Warm cream input surfaces (`#FFF8E7` in Light Mode) paired with crisp 1.5px borders.
2. Dashed section dividers (`border-b-2 border-dashed border-[var(--mw-border)]`) framing major content bands.
3. Tactile 2px bottom button ledge on primary Gold CTA buttons with subtle downward press (`active:translate-y-[1px]`).
4. Retro cream-gold label tag inside the deep-teal Hero Net Worth card.
