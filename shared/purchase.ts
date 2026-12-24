/** A purchase as the browser sees it. These are the approved fields and nothing else. */
export interface Purchase {
  id: string;
  store: string;
  amount: number;
  date: string;
  /** The app's category, or "" if none. */
  category: string;
  isRefund: boolean;
  needsCategory: boolean;
  pending: boolean;
  /** "••" and two digits, such as "••42". */
  account: string;
}
