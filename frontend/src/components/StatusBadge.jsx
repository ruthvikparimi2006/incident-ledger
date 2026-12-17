/**
 * Renders color-coded pill badges for incident severity, status, environment, or service tier.
 */
export default function StatusBadge({ type = "neutral", value }) {
  if (!value) return null;

  let className = "badge badge-neutral";

  if (type === "severity") {
    className = `badge badge-${value.toLowerCase()}`;
  } else if (type === "status") {
    className = `badge badge-status-${value.toLowerCase()}`;
  } else if (type === "tier") {
    className = `badge badge-tier-${value.toLowerCase()}`;
  }

  return <span className={className}>{value}</span>;
}
