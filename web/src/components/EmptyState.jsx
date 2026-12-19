import { IconFile } from './Icons';

export function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="loading-screen" role="status">
      <div className="spinner" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function EmptyState({ icon, title = 'No records yet', description = '', action = null }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon || <IconFile size={24} />}</div>
      <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>{title}</div>
      {description ? <p className="text-sm" style={{ maxWidth: 380 }}>{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
