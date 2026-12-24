import type { SetupScreenProps } from "./types";

/** Placeholder. Task 11.8 fills this in. Keep the `SetupScreenProps` contract. */
export function SettingsScreen(_props: SetupScreenProps) {
  return (
    <section data-testid="setup-screen-settings" className="setup-screen">
      <div data-part="menu-row" />
      <h1>Screen settings</h1>
    </section>
  );
}
