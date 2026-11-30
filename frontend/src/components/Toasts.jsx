import { Link } from 'react-router-dom';
import { useSocket } from '../context/SocketContext.jsx';

// Pop-up notifications for live Socket.IO events
export default function Toasts() {
  const { notifications, dismiss } = useSocket();
  if (notifications.length === 0) return null;

  return (
    <div className="toasts" role="status" aria-live="polite">
      {notifications.map((n) => (
        <div key={n.id} className={`toast ${n.type}`}>
          <p>{n.message}</p>
          <div className="toast-actions">
            {n.link && (
              <Link to={n.link} onClick={() => dismiss(n.id)}>
                View
              </Link>
            )}
            <button className="link-btn" onClick={() => dismiss(n.id)}>
              Dismiss
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
