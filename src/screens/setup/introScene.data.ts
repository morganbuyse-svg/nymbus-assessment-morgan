/**
 * The 35 cards of the 1.1 ring, copied from design-reference/screens/1.1-welcome-opening-screen.html.
 * x and y are the place in px from the ring's centre, angle is in degrees, scale is the card's size
 * (the card box is 92 by 124px), delay is the card-deal start in seconds, floatTime is the card-float length in seconds.
 * Colors are tokens. No card is plain white.
 */
export interface IntroRingCard {
  x: number;
  y: number;
  angle: number;
  scale: number;
  delay: number;
  floatTime: number;
  color: string;
  icon: string;
}

export const INTRO_RING_CARDS: readonly IntroRingCard[] = [
  { x: -22, y: -12, angle: -60, scale: 0.12, delay: 0, floatTime: 3.3, color: "var(--category-coffee)", icon: "coffee" },
  { x: -13, y: -23, angle: -30, scale: 0.13, delay: 0.03, floatTime: 4.6, color: "var(--category-shopping)", icon: "shopping" },
  { x: 0, y: -29, angle: 0, scale: 0.14, delay: 0.06, floatTime: 5.8, color: "var(--card-blue)", icon: "music" },
  { x: 15, y: -27, angle: 30, scale: 0.15, delay: 0.08, floatTime: 4.2, color: "var(--category-going-out)", icon: "going-out" },
  { x: 28, y: -16, angle: 60, scale: 0.16, delay: 0.11, floatTime: 5.4, color: "var(--category-dining)", icon: "dining" },
  { x: 35, y: 0, angle: 90, scale: 0.18, delay: 0.14, floatTime: 3.8, color: "var(--card-lavender)", icon: "gift" },
  { x: 32, y: 19, angle: 120, scale: 0.19, delay: 0.17, floatTime: 5.0, color: "var(--category-rides)", icon: "rides" },
  { x: 20, y: 35, angle: 150, scale: 0.2, delay: 0.2, floatTime: 3.3, color: "var(--category-coffee)", icon: "star" },
  { x: 0, y: 43, angle: 180, scale: 0.21, delay: 0.22, floatTime: 4.6, color: "var(--worth-it)", icon: "fitness" },
  { x: -23, y: 40, angle: 210, scale: 0.23, delay: 0.25, floatTime: 5.8, color: "var(--card-green)", icon: "subscriptions" },
  { x: -43, y: 25, angle: 240, scale: 0.25, delay: 0.28, floatTime: 4.2, color: "var(--category-rides)", icon: "health" },
  { x: -53, y: 0, angle: 270, scale: 0.26, delay: 0.31, floatTime: 5.4, color: "var(--category-coffee)", icon: "coffee" },
  { x: -49, y: -28, angle: 300, scale: 0.28, delay: 0.34, floatTime: 3.8, color: "var(--category-shopping)", icon: "shopping" },
  { x: -30, y: -52, angle: 330, scale: 0.3, delay: 0.36, floatTime: 5.0, color: "var(--card-blue)", icon: "music" },
  { x: 0, y: -64, angle: 360, scale: 0.32, delay: 0.39, floatTime: 3.3, color: "var(--category-going-out)", icon: "going-out" },
  { x: 34, y: -60, angle: 390, scale: 0.34, delay: 0.42, floatTime: 4.6, color: "var(--category-dining)", icon: "dining" },
  { x: 64, y: -37, angle: 420, scale: 0.37, delay: 0.45, floatTime: 5.8, color: "var(--card-lavender)", icon: "gift" },
  { x: 79, y: 0, angle: 450, scale: 0.39, delay: 0.48, floatTime: 4.2, color: "var(--category-rides)", icon: "rides" },
  { x: 73, y: 42, angle: 480, scale: 0.42, delay: 0.5, floatTime: 5.4, color: "var(--category-coffee)", icon: "star" },
  { x: 45, y: 78, angle: 510, scale: 0.45, delay: 0.53, floatTime: 3.8, color: "var(--worth-it)", icon: "fitness" },
  { x: 0, y: 96, angle: 540, scale: 0.48, delay: 0.56, floatTime: 5.0, color: "var(--card-green)", icon: "subscriptions" },
  { x: -52, y: 89, angle: 570, scale: 0.52, delay: 0.59, floatTime: 3.3, color: "var(--category-rides)", icon: "health" },
  { x: -96, y: 55, angle: 600, scale: 0.55, delay: 0.62, floatTime: 4.6, color: "var(--category-coffee)", icon: "coffee" },
  { x: -118, y: 0, angle: 630, scale: 0.59, delay: 0.64, floatTime: 5.8, color: "var(--category-shopping)", icon: "shopping" },
  { x: -109, y: -63, angle: 660, scale: 0.63, delay: 0.67, floatTime: 4.2, color: "var(--card-blue)", icon: "music" },
  { x: -68, y: -117, angle: 690, scale: 0.68, delay: 0.7, floatTime: 5.4, color: "var(--category-going-out)", icon: "going-out" },
  { x: 0, y: -145, angle: 720, scale: 0.72, delay: 0.73, floatTime: 3.8, color: "var(--category-dining)", icon: "dining" },
  { x: 77, y: -134, angle: 750, scale: 0.77, delay: 0.76, floatTime: 5.0, color: "var(--card-lavender)", icon: "gift" },
  { x: 143, y: -83, angle: 780, scale: 0.83, delay: 0.78, floatTime: 3.3, color: "var(--category-rides)", icon: "rides" },
  { x: 177, y: 0, angle: 810, scale: 0.89, delay: 0.81, floatTime: 4.6, color: "var(--category-coffee)", icon: "star" },
  { x: 164, y: 95, angle: 840, scale: 0.95, delay: 0.84, floatTime: 5.8, color: "var(--worth-it)", icon: "fitness" },
  { x: 101, y: 175, angle: 870, scale: 1.01, delay: 0.87, floatTime: 4.2, color: "var(--card-green)", icon: "subscriptions" },
  { x: 0, y: 217, angle: 900, scale: 1.08, delay: 0.9, floatTime: 5.4, color: "var(--category-rides)", icon: "health" },
  { x: -116, y: 201, angle: 930, scale: 1.16, delay: 0.91, floatTime: 3.8, color: "var(--category-coffee)", icon: "coffee" },
  { x: -215, y: 124, angle: 960, scale: 1.24, delay: 0.95, floatTime: 5.0, color: "var(--category-shopping)", icon: "shopping" },
];
