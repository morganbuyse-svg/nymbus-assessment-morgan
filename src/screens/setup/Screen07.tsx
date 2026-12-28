import { useEffect, useRef, useState } from "react";
import { BackIcon } from "../../ui/icons";
import { MenuRow } from "../../ui/MenuRow";
import { Tag } from "../../ui/Tag";
import "../../styles/components.css";
import "../../styles/screen-07.css";
import type { SetupScreenProps } from "./types";

export const NO_BANK_NOTICE =
  "Bank connection isn't set up in this copy of the app. Try sample data to look around.";

const POINTS = ["Read-only", "Masked accounts", "Yours to delete"];

/** Screen 07: bring in purchases with Plaid, or try sample data. Plaid's window opens elsewhere. */
export function Screen07({ navigate, dispatchImport, bankAvailable, notice }: SetupScreenProps) {
  const [noBank, setNoBank] = useState(false);
  const sampleRef = useRef<HTMLButtonElement>(null);
  const showSample = notice?.showSample ?? true;

  useEffect(() => {
    if (noBank) sampleRef.current?.focus();
  }, [noBank]);

  function chooseBank() {
    if (!bankAvailable) {
      setNoBank(true);
      return;
    }
    dispatchImport({ t: "choose-bank" });
  }

  return (
    <section data-testid="setup-screen-07" className="setup-screen connect">
      <div className="connect__picture" aria-hidden={false}>
        <MenuRow
          overPicture
          left={
            <button type="button" className="icon-button" aria-label="Back" onClick={() => navigate("2.2")}>
              <BackIcon />
            </button>
          }
        />
        <ul className="connect__points" aria-label="What to know">
          {POINTS.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </div>
      <div className="connect__body">
        <Tag>Step 3 of 3</Tag>
        <h1>Connect with Plaid</h1>
        <p>
          Bring in your week, history and transactions, using our secure integration partner, Plaid. Your bank login
          never reaches this app.
        </p>
        {notice && (
          <p role="status" className="connect__notice" data-testid="connect-notice">
            {notice.text}
          </p>
        )}
        {noBank && (
          <p role="status" className="connect__notice" data-testid="no-bank-notice">
            {NO_BANK_NOTICE}
          </p>
        )}
        <div className="connect__actions">
          <button type="button" className="button-primary" onClick={chooseBank}>
            Choose my bank
          </button>
          {showSample && (
            <button
              type="button"
              ref={sampleRef}
              className="button-tertiary"
              onClick={() => dispatchImport({ t: "choose-sample" })}
            >
              Try sample data
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
