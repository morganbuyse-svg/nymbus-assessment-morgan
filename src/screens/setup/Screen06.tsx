import { useState } from "react";
import type { Purchase, ReviewState } from "../../domain/types";
import { categoryToken } from "../../domain/categories";
import { SPENDING_TYPES, canAdvance, togglePick } from "../../setup/picks";
import { applySpendingTypes } from "../../setup/settings";
import { CategoryShape } from "../../ui/CategoryShape";
import { BackIcon, CheckIcon, CrossIcon } from "../../ui/icons";
import { MenuRow } from "../../ui/MenuRow";
import { Tag } from "../../ui/Tag";
import { softSheen, tintVar } from "../../ui/color";
import "../../styles/components.css";
import "../../styles/setup-screen06.css";
import type { SetupScreenProps } from "./types";

/** Edit_Mode: Settings opens screen 06 with a draft, a "Save" button and a close button. */
export interface Screen06Edit {
  /** The review state `applySpendingTypes` may start the first review in. */
  review: ReviewState;
  purchases: readonly Purchase[];
  /** Called on Save with the review state to keep. The setup record is saved through `updateRecord`. */
  onSaved(review: ReviewState): void;
  /** Close drops the draft. */
  onClose(): void;
}
export type Screen06Props = SetupScreenProps & { edit?: Screen06Edit };

/** Pale tint for an unpicked card, and the lighter full color of a picked one (ink text stays above 5 to 1). */
const UNPICKED_TINT = 0.8;
const PICKED_TINT = 0.35;

/** Screen 06: which spending feels like a choice. */
export function Screen06({ record, updateRecord, navigate, edit }: Screen06Props) {
  const [draft, setDraft] = useState<string[]>(record.spendingTypes);
  const picked = edit ? draft : record.spendingTypes;

  const toggle = (id: string) => {
    if (edit) setDraft((d) => togglePick(d, id, null));
    else updateRecord((r) => ({ ...r, spendingTypes: togglePick(r.spendingTypes, id, null) }));
  };

  const save = () => {
    if (!edit) return;
    const result = applySpendingTypes(record, edit.review, draft, edit.purchases);
    updateRecord(() => result.rec);
    edit.onSaved(result.review);
    navigate("dashboard");
  };

  return (
    <section data-testid="setup-screen-2.1" className="setup-screen screen06">
      <MenuRow
        left={
          edit ? undefined : (
            <button type="button" className="icon-button" aria-label="Back" onClick={() => navigate("1.3")}>
              <BackIcon size={20} />
            </button>
          )
        }
        right={
          edit ? (
            <button type="button" className="icon-button" aria-label="Close" onClick={edit.onClose}>
              <CrossIcon size={20} />
            </button>
          ) : undefined
        }
      />
      <div className="screen06__head">
        {edit ? (
          <span role="status" aria-live="polite">
            <Tag>{picked.length} picked</Tag>
          </span>
        ) : (
          <Tag>Step 2 of 3</Tag>
        )}
        <h1 className="screen06__heading">Which of these feel like a choice?</h1>
        <p className="screen06__support">You&apos;ll only review the ones you pick. Rent stays out of it.</p>
      </div>
      <ul className="screen06__list" aria-label="Spending types">
        {SPENDING_TYPES.map(({ id, label }) => {
          const on = picked.includes(id);
          const swatch = categoryToken(id);
          return (
            <li key={id}>
              <button
                type="button"
                className={on ? "spend-card spend-card--picked" : "spend-card"}
                aria-pressed={on}
                onClick={() => toggle(id)}
                style={{
                  background: `${softSheen(0.26)}, ${tintVar(swatch, on ? PICKED_TINT : UNPICKED_TINT)}`,
                }}
              >
                <span className="spend-card__shape">
                  <CategoryShape category={id} size={48} />
                </span>
                <span className="spend-card__label">{label}</span>
                <span className="spend-card__mark" aria-hidden="true">
                  {on ? <CheckIcon size={20} /> : <span className="spend-card__plus">+</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="screen06__foot">
        {edit ? (
          <button type="button" className="button-primary" disabled={!canAdvance(picked)} onClick={save}>
            Save
          </button>
        ) : (
          <button type="button" className="button-primary" disabled={!canAdvance(picked)} onClick={() => navigate("2.2")}>
            Next, bring in purchases
          </button>
        )}
      </div>
    </section>
  );
}
