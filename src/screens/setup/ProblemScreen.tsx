import { useEffect, useRef, useState } from "react";
import { ProblemPicture } from "./ProblemPictures";
import { PrimaryButton, SecondaryButton, TertiaryButton } from "../../ui/Buttons";
import { BackIcon } from "../../ui/icons";
import { MenuRow } from "../../ui/MenuRow";
import { problemContent, type ProblemButtonId } from "../../setup/problems";
import type { ProblemKind } from "../../setup/importMachine";
import "../../styles/components.css";
import "../../styles/problem-screen.css";
import type { SetupScreenProps } from "./types";

const BUTTON = { primary: PrimaryButton, secondary: SecondaryButton, tertiary: TertiaryButton } as const;

/** One screen for every setup problem (20, 21, 22, 25, 26). Words come from the fixed table, never from an error. */
export function ProblemScreen({
  kind,
  navigate,
  dispatchImport,
}: Pick<SetupScreenProps, "navigate" | "dispatchImport"> & { kind: ProblemKind }) {
  const content = problemContent(kind);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [announce, setAnnounce] = useState("");
  useEffect(() => {
    headingRef.current?.focus();
    setAnnounce(content.heading);
  }, [content.heading]);

  function press(id: ProblemButtonId) {
    if (id === "try-again") dispatchImport({ t: "retry" });
    else if (id === "connect-different") dispatchImport({ t: "choose-bank" });
    else dispatchImport({ t: "choose-sample" });
  }

  return (
    <section data-testid={`setup-screen-${content.screen}`} className="setup-screen problem">
      <div className="problem__picture" data-part="picture-standard" data-problem={kind}>
        <span aria-hidden="true" className="problem__streak" />
        <ProblemPicture kind={kind} />
        <MenuRow
          overPicture
          left={
            content.back ? (
              <button type="button" className="icon-button" aria-label="Back to connect" onClick={() => navigate("3.1")}>
                <BackIcon />
              </button>
            ) : undefined
          }
        />
      </div>
      <div className="problem__body">
        <h1 ref={headingRef} tabIndex={-1}>
          {content.heading}
        </h1>
        <p>{content.body}</p>
        <div className="problem__actions">
          {content.buttons.map((b) => {
            const Button = BUTTON[b.style];
            return (
              <Button key={b.id} onClick={() => press(b.id)}>
                {b.label}
              </Button>
            );
          })}
        </div>
      </div>
      <div role="status" aria-live="polite" className="problem__announce">
        {announce}
      </div>
    </section>
  );
}
