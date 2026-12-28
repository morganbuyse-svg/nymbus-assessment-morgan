import type { IntroScreenId } from "../../setup/introReducer";

export interface IntroCopy {
  heading: string;
  button: string;
  /** Spoken label of the Back button. Null on 1.1, which has no Back. */
  backLabel: string | null;
}

/** Words for the three introduction screens. Apostrophes are the typographic ’. */
export const INTRO_COPY: Record<IntroScreenId, IntroCopy> = {
  "1.1": {
    heading: "There’s so much in the world. What matters is what’s worth it to you.",
    button: "Get started",
    backLabel: null,
  },
  "1.2": {
    heading: "Sort last week’s purchases by what was worth it to you.",
    button: "Show me how",
    backLabel: "Back to welcome",
  },
  "1.3": {
    heading: "Knowing what you value can change how you spend and live.",
    button: "Let’s go",
    backLabel: "Back to intro",
  },
};
