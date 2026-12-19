import { getStatusTone } from '../lib/format';

export default function Badge({ status, children, tone = null }) {
  const resolved = tone || getStatusTone(status);
  const label = children ?? String(status || '').replace(/([a-z])([A-Z])/g, '$1 $2');
  return <span className={`badge badge-${resolved}`}>{label}</span>;
}
