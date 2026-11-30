import { Link, useNavigate } from 'react-router-dom';
import { useAuth, homeFor } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { connected } = useSocket();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <Link to={user ? homeFor(user.role) : '/'} className="brand">
        <span className="drop" aria-hidden="true">&#9829;</span> LifeLink
      </Link>

      <nav className="nav-right">
        {user ? (
          <>
            <span className={`live ${connected ? 'on' : ''}`} title="Live alerts connection">
              {connected ? 'Live' : 'Offline'}
            </span>
            <span className="who">
              {user.name} <span className="badge role">{user.role}</span>
            </span>
            <button className="btn small ghost" onClick={handleLogout}>
              Log out
            </button>
          </>
        ) : (
          <>
            <Link to="/login">Log in</Link>
            <Link to="/register" className="btn small">
              Register
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
