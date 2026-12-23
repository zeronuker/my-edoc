# eDoc

## Brand rulebook (mandatory)

- Before any change that touches the screen, read `brand-kit/DESIGN.md` and build to it. If the folder is empty,
  run `git submodule update --init brand-kit`. If it still cannot be read, stop and tell the user.
- After a screen change, run only `npm run check:brand` (about a second), then say "Full test not run".
- **Run the full test only when the user asks** ("run the full test"): browser checks, screenshots, every device
  size, dark and light, and the pass / fail table in DESIGN.md section 10. Never claim something was checked
  when it was not.

## Design language (mandatory)

Every UI change (new screen, feature, fix, dialog, toast, animation) follows `brand-kit/DESIGN.md`:

- Use brand tokens (`--cb-*`, or eDoc's `--ed-*` aliases) and the kit components (`@brand/Select`,
  `@brand/DatePicker`, `AccentSwatches`, `FontPicker`, `SizeSlider`, `DrawnLoader`, `SettingsWindow`,
  `ChamferFrame`, `motion.js`). No hard-coded colours or font names, 4px corners, no browser-native controls.
- Buttons are keycaps: add the button's class to the keycap rules in `src/oxygen.css`.
- Anything that appears gets a matching enter and exit animation (`motion.css`); every close runs at exactly 1x;
  it still works with animations off.
- Design for phone, iPad and desktop, portrait and landscape, dark and light (DESIGN.md section 9). Test them
  when the user asks for the full test.
- Never rename or remove a class, id, `data-*` or `aria-*` attribute. Annotated copies (exports) never follow the
  theme.
- Something the kit lacks goes into the kit (`C:\Users\Amir Rashid\my-brandkit`), not only here (DESIGN.md
  section 11). Never run a brand sync while the kit has unpushed commits.
