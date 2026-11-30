import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth, homeFor } from '../context/AuthContext.jsx';
import { BLOOD_GROUPS, todayISO } from '../constants.js';

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    role: 'donor',
    name: '',
    email: '',
    password: '',
    phone: '',
    city: '',
    bloodGroup: '',
    lastDonationDate: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const isDonor = form.role === 'donor';
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      // Send only the fields that belong to the chosen role
      const payload = {
        role: form.role,
        name: form.name,
        email: form.email,
        password: form.password,
        phone: form.phone,
        city: form.city,
        ...(isDonor ? { bloodGroup: form.bloodGroup, lastDonationDate: form.lastDonationDate } : {}),
      };
      const created = await register(payload);
      navigate(homeFor(created.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card narrow">
      <h1>Create your account</h1>

      <form onSubmit={handleSubmit}>
        <div className="segmented" role="radiogroup" aria-label="Account type">
          {['donor', 'hospital'].map((role) => (
            <label key={role} className={form.role === role ? 'selected' : ''}>
              <input
                type="radio"
                name="role"
                value={role}
                checked={form.role === role}
                onChange={handleChange}
              />
              {role === 'donor' ? 'I am a donor' : 'I am a hospital'}
            </label>
          ))}
        </div>

        <label>
          {isDonor ? 'Full name' : 'Hospital name'}
          <input name="name" value={form.name} onChange={handleChange} required minLength={2} />
        </label>
        <label>
          Email
          <input type="email" name="email" value={form.email} onChange={handleChange} required autoComplete="email" />
        </label>
        <label>
          Password (min 8 characters)
          <input
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            required
            minLength={8}
            autoComplete="new-password"
          />
        </label>
        <label>
          Phone {isDonor && <span className="muted">(optional)</span>}
          <input name="phone" value={form.phone} onChange={handleChange} required={!isDonor} placeholder="+91 98765 43210" />
        </label>
        <label>
          City
          <input name="city" value={form.city} onChange={handleChange} required placeholder="e.g. Gurugram" />
        </label>

        {isDonor && (
          <>
            <label>
              Blood group
              <select name="bloodGroup" value={form.bloodGroup} onChange={handleChange} required>
                <option value="">Select...</option>
                {BLOOD_GROUPS.map((group) => (
                  <option key={group} value={group}>
                    {group}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Last donation date <span className="muted">(leave empty if you have never donated)</span>
              <input
                type="date"
                name="lastDonationDate"
                value={form.lastDonationDate}
                onChange={handleChange}
                max={todayISO()}
              />
            </label>
          </>
        )}

        {error && <p className="error">{error}</p>}

        <button className="btn" disabled={busy}>
          {busy ? 'Creating account...' : 'Register'}
        </button>
      </form>

      <p className="muted">
        Already registered? <Link to="/login">Log in</Link>
      </p>
    </div>
  );
}
