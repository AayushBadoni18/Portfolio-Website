# 06-carousel

Achievements: the living cards on an endless 3D ring (motion after pmndrs' "cards with border radius").

## How it behaves

- **Scroll:** the section pins and scrolling through it turns the ring half a turn (all eight cards). The ring eases after the scroll like a flywheel.
- **Arriving:** the ring unfolds from a fan and rises into place as the section comes up (and folds back scrolling up).
- **Cursor:** the camera leans after it; the card under it lifts and its glass catches the light.
- **Drag / swipe:** throw the ring; it coasts. Idle, it drifts slowly.
- **Click / tap:** the card comes out to the left (phones: the top), the ring blurs, and its story comes in on the right (phones: a sheet from the bottom). The open card tilts toward the cursor. ← → or the buttons spin it round to the next card. Esc, the glass cross or a click outside closes it.
- **Keyboard:** Tab reaches one button per card (shown only when focused); focusing turns that card to the front, Enter opens it.

## Files

| File | What |
|------|------|
| `carousel.js` | `mountCarousel(section)`: the ring (Three.js), scroll, cursor, drag, open/close |
| `carousel.css` | Layout: pinned panel, story panel, glass cross, hint, phone sheet |
| `cards-art.js` | The cards: living canvas art, logos, the liquid-glass case |
| `achievements.js` | Heading text and each card's story. **Edit the stories here.** |
| `logos/_src/` | Official logos |

## Notes

- 16 slots: each of the 8 cards twice, opposite each other. Ring art is drawn at under half size; the open card at full size.
- Stories are short and use only resume facts.
