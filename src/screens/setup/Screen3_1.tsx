import { useEffect, useRef, useState } from "react";
import { PrimaryButton, TertiaryButton } from "../../ui/Buttons";
import { BackIcon } from "../../ui/icons";
import { MenuRow } from "../../ui/MenuRow";
import { ProgressBar } from "../../ui/ProgressBar";
import "../../styles/components.css";
import "../../styles/connect.css";
import { ConnectPicture } from "./ConnectPicture";
import type { SetupScreenProps } from "./types";

export const NO_BANK_NOTICE =
  "Bank connection isn't set up in this copy of the app. Try sample data to look around.";

/** Screen 3.1: bring in purchases with Plaid, or try sample data. Plaid's window opens elsewhere. */
export function Screen3_1({ navigate, dispatchImport, bankAvailable, notice }: SetupScreenProps) {
  const [noBank, setNoBank] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const showSample = notice?.showSample ?? true;

  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  useEffect(() => {
    if (noBank) actionsRef.current?.querySelector<HTMLButtonElement>(".button-tertiary")?.focus();
  }, [noBank]);

  function chooseBank() {
    if (!bankAvailable) {
      setNoBank(true);
      return;
    }
    dispatchImport({ t: "choose-bank" });
  }

  return (
    <section data-testid="setup-screen-3.1" className="setup-screen connect">
      <MenuRow
        left={
          <button type="button" className="icon-button" aria-label="Back to step 2" onClick={() => navigate("2.2")}>
            <BackIcon size={20} />
          </button>
        }
      >
        <ProgressBar steps={3} current={3} words="3 of 3" />
      </MenuRow>
      <h1 ref={headingRef} tabIndex={-1}>
        Connect with Plaid
      </h1>
      <p className="connect__text">
        See what you bought and decide what was worth it. Plaid links your bank securely, and we never see your login.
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
      <ConnectPicture />
      <div className="connect__actions" ref={actionsRef}>
        <PrimaryButton onClick={chooseBank}>Choose my bank</PrimaryButton>
        {showSample && (
          <TertiaryButton onClick={() => dispatchImport({ t: "choose-sample" })}>
            Try sample data
          </TertiaryButton>
        )}
      </div>
    </section>
  );
}
