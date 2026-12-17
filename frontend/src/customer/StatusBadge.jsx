const CLASS_BY_STATUS = {
  Pending: "cp-badge cp-badge-pending",
  Confirmed: "cp-badge cp-badge-confirmed",
  "In Progress": "cp-badge cp-badge-progress",
  Completed: "cp-badge cp-badge-completed",
  Cancelled: "cp-badge cp-badge-cancelled",
};

export default function StatusBadge({ status }) {
  return <span className={CLASS_BY_STATUS[status] || "cp-badge"}>{status}</span>;
}
