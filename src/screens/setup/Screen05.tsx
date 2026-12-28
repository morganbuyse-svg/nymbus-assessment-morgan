import { useState } from "react";
import { MenuRow } from "../../ui/MenuRow";
import { Tag } from "../../ui/Tag";
import { CheckIcon, CrossIcon } from "../../ui/icons";
import { MAX_VALUES, VALUE_TILES, canAdvance, togglePick } from "../../setup/picks";
import "../../styles/components.css";
import "./screen05.css";
import type { SetupScreenProps } from "./types";

export interface Screen05Props extends SetupScreenProps {
  /** Opened from Settings. Edits a draft; Save persists, close discards. */
  editMode?: boolean;
}

/** Screen 05: pick up to five values. */
export function Screen05({ record, updateRecord, navigate, editMode = false }: Screen05Props) {
  const [draft, setDraft] = useState<string[]>(record.values);
  const picked = editMode ? draft : record.values;
  const full = picked.length >= MAX_VALUES;
  const count = `${picked.length} of ${MAX_VALUES} picked`;

  function toggle(id: string) {
    if (editMode) {
      setDraft((d) => togglePick(d, id, MAX_VALUES));
    } else {
      updateRecord((r) => ({ ...r, values: togglePick(r.values, id, MAX_VALUES) }));
    }
  }

  function save() {
    updateRecord((r) => ({ ...r, values: draft }));
    navigate("dashboard");
  }

  return (
    <section data-testid="setup-screen-2.2" className="setup-screen picks-screen">
      <MenuRow
        right={
          editMode ? (
            <button type="button" className="icon-button" aria-label="Close" onClick={() => navigate("dashboard")}>
              <CrossIcon />
            </button>
          ) : undefined
        }
      />
      <div className="picks-screen__head">
        {editMode ? null : <Tag>Step 1 of 3</Tag>}
        <span className="picks-screen__count" data-testid="picks-count">
          {count}
        </span>
      </div>
      <h1 className="picks-screen__heading">What do you value most?</h1>
      <p className="picks-screen__support">
        First, take a moment to identify what matters to you. Choose up to five categories; you can change these later.
      </p>
      <span className="visually-hidden" role="status" aria-live="polite">
        {count}
      </span>
      <ul className="picks-screen__tiles">
        {VALUE_TILES.map((tile) => {
          const on = picked.includes(tile.id);
          const faded = full && !on;
          return (
            <li key={tile.id}>
              <button
                type="button"
                className={`value-tile${on ? " value-tile--picked" : ""}${faded ? " value-tile--faded" : ""}`}
                aria-pressed={on}
                disabled={faded}
                onClick={() => toggle(tile.id)}
              >
                <span>{tile.label}</span>
                {on ? <CheckIcon /> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="picks-screen__action">
        {editMode ? (
          <button type="button" className="button-primary" disabled={!canAdvance(draft)} onClick={save}>
            Save
          </button>
        ) : (
          <button
            type="button"
            className="button-primary"
            disabled={!canAdvance(record.values)}
            onClick={() => navigate("07")}
          >
            Next, pick spending
          </button>
        )}
      </div>
    </section>
  );
}
