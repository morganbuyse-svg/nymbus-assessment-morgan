import "../styles/purchase-list.css";
export interface DetailRow {
  label: string;
  value: string;
}
/** Label on the left, value on the right, a line between rows. */
export function DetailRows({ rows }: { rows: readonly DetailRow[] }) {
  return (
    <dl className="detail-rows">
      {rows.map((r) => (
        <div className="detail-rows__row" key={r.label}>
          <dt className="detail-rows__label">{r.label}</dt>
          <dd className="detail-rows__value">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}
