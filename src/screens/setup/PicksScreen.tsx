import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  SPENDING_TYPES,
  REWARDS,
  mainButton,
  pickLine,
  startingPicks,
  togglePicks,
  writePicks,
  type OnboardingScreenId,
} from "../../setup/onboardingPicks";
import { clearArrival, peekArrivalFromLaunch } from "../../setup/arrival";
import { getVisitPicks, setVisitPicks } from "../../setup/visitPicks";
import { ChoiceTile } from "../../ui/ChoiceTile";
import { PrimaryButton } from "../../ui/Buttons";
import { BackIcon } from "../../ui/icons";
import { MenuRow } from "../../ui/MenuRow";
import { ProgressBar } from "../../ui/ProgressBar";
import { prefersReducedMotion } from "../../ui/useReducedMotion";
import "../../styles/components.css";
import "./onboarding.css";
import { ONBOARDING_SCREENS, PICK_MESSAGE } from "./onboardingCopy";
import { REWARD_LOOKS } from "./rewardLook";
import type { SetupScreenProps } from "./types";
export interface PicksScreenProps extends SetupScreenProps {
  screen: OnboardingScreenId;
}
/**
 * Screens 2.1 (spending types) and 2.2 (rewards). Taps are held for the visit only.
 * The record is written once, when "Next" is pressed with at least one tile picked.
 */
export function PicksScreen({ screen, record, updateRecord, navigate }: PicksScreenProps) {
  const copy = ONBOARDING_SCREENS[screen];
  const tiles = screen === "2.1" ? SPENDING_TYPES : REWARDS;
  const [picks, setPicks] = useState<string[]>(() => startingPicks(record, screen, getVisitPicks(screen)));
  const [showMessage, setShowMessage] = useState(false);
  // The opening motion plays only when the introduction's Launch set the flag, and motion is allowed.
  const [arriving] = useState(() => screen === "2.1" && peekArrivalFromLaunch() && !prefersReducedMotion());
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
    if (screen === "2.1") clearArrival();
  }, [screen]);
  const toggle = (id: string) => {
    const next = togglePicks(picks, id);
    setPicks(next);
    setVisitPicks(screen, next);
    setShowMessage(false);
  };
  const onMain = () => {
    const result = mainButton(picks);
    if (result.kind === "stay") {
      setShowMessage(true);
      return;
    }
    updateRecord((r) => writePicks(r, screen, result.picks));
    navigate(copy.next);
  };
  return (
    <section
      data-testid={`setup-screen-${screen}`}
      className={`setup-screen onboarding${arriving ? " is-arriving" : ""}`}
    >
      <MenuRow
        left={
          <button type="button" className="icon-button" aria-label="Back" onClick={() => navigate(copy.back)}>
            <BackIcon size={20} />
          </button>
        }
      >
        <ProgressBar steps={3} current={copy.step} words={copy.words} />
      </MenuRow>
      <h1 ref={headingRef} tabIndex={-1} className="onboarding__heading">
        {copy.heading}
      </h1>
      <p className="onboarding__text">{copy.text}</p>
      <ul className="onboarding__list" aria-label={copy.listLabel}>
        {tiles.map((tile, i) => (
          <li key={tile.id} style={{ "--tile-index": i } as CSSProperties}>
            {screen === "2.1" ? (
              <ChoiceTile
                label={tile.label}
                category={tile.id}
                picked={picks.includes(tile.id)}
                onToggle={() => toggle(tile.id)}
              />
            ) : (
              <ChoiceTile
                label={tile.label}
                look={REWARD_LOOKS[tile.id]}
                picked={picks.includes(tile.id)}
                onToggle={() => toggle(tile.id)}
              />
            )}
          </li>
        ))}
      </ul>
      {showMessage ? (
        <p role="alert" className="onboarding__message">
          {PICK_MESSAGE}
        </p>
      ) : screen === "2.2" ? (
        <p role="status" className="onboarding__line">
          {pickLine(picks.length)}
        </p>
      ) : null}
      <PrimaryButton onClick={onMain}>Next</PrimaryButton>
    </section>
  );
}
/** Screen 2.1: choose spending types. */
export function SpendingTypesScreen(props: SetupScreenProps) {
  return <PicksScreen {...props} screen="2.1" />;
}
/** Screen 2.2: choose what feels rewarding. */
export function RewardsScreen(props: SetupScreenProps) {
  return <PicksScreen {...props} screen="2.2" />;
}
