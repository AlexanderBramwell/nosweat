# Keyboard and modal accessibility pass

Plan step V6. Checked on 23 December 2026 against the shared modal and the visitor, member and owner journeys.

## What was tested

- Shared `Modal`: focus trap, Escape close, `role="dialog"`, `aria-modal="true"`, accessible title, and focus return.
- Core modals that use it: AuthModal, DayPassModal, TrialModal, FeatureDisableModal, and the other screens that already open through `Modal`.
- ServiceBookingModal, which previously used its own overlay.
- Keyboard reachability of the visitor gym home Sign In control, member dashboard tabs, owner area tabs, Workouts tabs, and the gym user menu.
- Tab, Shift+Tab, Escape, and arrow keys on those tabs.

## What was fixed

- The shared modal now traps Tab and Shift+Tab, closes on Escape, exposes dialog semantics, names itself from its heading, moves focus inside on open, and returns focus to the control that opened it.
- ServiceBookingModal now uses the shared modal, so it gets the same focus trap, Escape close and focus return.
- Member, owner and Workouts tabs are a tab list. Arrow keys, Home and End move between tabs.
- The gym user menu button exposes `aria-expanded` and closes on Escape.

## Remaining follow-ups

- A screen-reader pass on VoiceOver or NVDA is still needed. This step checked keyboard behaviour and accessible names, not spoken output.
- Workout drawers are inline panels, not modal dialogs. They were left as panels.
- InfoTooltip already used dialog semantics. It was not changed.
- Stripe card fields sit in an iframe. Keyboard use inside that frame still depends on Stripe.
- Manual check on a phone-sized viewport is still useful for the mobile gym menu.
