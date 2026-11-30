import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, tokens, SOCKET_URL } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

const SocketContext = createContext(null);

export const useSocket = () => useContext(SocketContext);

const TOAST_LIFETIME_MS = 15000;

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);
  // Increases on every live event; pages put it in their effect deps to refetch data
  const [tick, setTick] = useState(0);
  const counter = useRef(0);

  const dismiss = (id) => setNotifications((list) => list.filter((n) => n.id !== id));

  useEffect(() => {
    if (!user) return undefined;

    const push = (type, message, link) => {
      counter.current += 1;
      const id = counter.current;
      setNotifications((list) => [{ id, type, message, link }, ...list].slice(0, 4));
      setTick((t) => t + 1);
      setTimeout(() => setNotifications((list) => list.filter((n) => n.id !== id)), TOAST_LIFETIME_MS);
    };

    // `auth` as a function is re-evaluated on every connection attempt,
    // so a refreshed access token is picked up automatically.
    const socket = io(SOCKET_URL, { auth: (cb) => cb({ token: tokens.access }) });
    let retries = 0;

    socket.on('connect', () => {
      retries = 0;
      setConnected(true);
    });
    socket.on('disconnect', () => setConnected(false));

    // The server rejects expired tokens. Refresh through a normal API call, then reconnect.
    socket.on('connect_error', async (error) => {
      if (error.message === 'Unauthorized' && retries < 3) {
        retries += 1;
        try {
          await api('/auth/me');
          socket.connect();
        } catch {
          /* the API client signs the user out if the session is really gone */
        }
      }
    });

    socket.on('request:new', (r) =>
      push(
        'alert',
        `${r.urgency.toUpperCase()}: ${r.hospitalName} needs ${r.units} unit(s) of ${r.bloodGroup} in ${r.city}`,
        '/donor'
      )
    );
    socket.on('response:new', (r) =>
      push('info', `${r.donorName} ${r.status} your ${r.bloodGroup} request`, `/hospital/requests/${r.requestId}`)
    );
    socket.on('donation:completed', (r) =>
      push('success', `Thank you! Your ${r.bloodGroup} donation was recorded.`, '/donor')
    );

    return () => {
      socket.disconnect();
      setConnected(false);
    };
  }, [user]);

  const value = useMemo(() => ({ connected, notifications, dismiss, tick }), [connected, notifications, tick]);

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}
