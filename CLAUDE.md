# eDoc

## Brand rulebook: before and after every change (mandatory)

- Before any change that touches the screen, read `brand-kit/DESIGN.md` in full. If the folder is empty, run
  `git submodule update --init brand-kit`. If it still cannot be read, stop and tell the user.
- Before saying the work is done, run `npm run check:brand` and report DESIGN.md section 10 as a short table:
  pass / fail / not tested for each line, in plain English. List each thing that appears or closes and how it
  animates in, out, and with animations off. Never mark something passed that was not checked.

## Design language (mandatory)

Every UI change (new screen, feature, fix, dialog, toast, animation) follows `brand-kit/DESIGN.md`:

- Use brand tokens (`--cb-*`, or eDoc's `--ed-*` aliases) and the kit components (`@brand/Select`,
  `@brand/DatePicker`, `AccentSwatches`, `FontPicker`, `SizeSlider`, `DrawnLoader`, `SettingsWindow`,
  `ChamferFrame`, `motion.js`). No hard-coded colours or font names, 4px corners, no browser-native controls.
- Buttons are keycaps: add the button's class to the keycap rules in `src/oxygen.css`.
- Anything that appears gets a matching enter and exit animation (`motion.css`); every close runs at exactly 1x;
  it still works with animations off.
- Check phone, iPad and desktop, portrait and landscape, dark and light (DESIGN.md section 9) before calling it
  done.
- Never rename or remove a class, id, `data-*` or `aria-*` attribute. Annotated copies (exports) never follow the
  theme.
- Something the kit lacks goes into the kit (`C:\Users\Amir Rashid\my-brandkit`), not only here (DESIGN.md
  section 11). Never run a brand sync while the kit has unpushed commits.
