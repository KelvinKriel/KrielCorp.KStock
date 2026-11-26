import React, { useState } from 'react';
import { useAuth } from '../Auth/useAuth.js';
import './signin.css';

function Signin() {
  const { signIn, signUp, error } = useAuth();

  // state
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: localStorage.getItem('userEmail') || '',
    password: ''
  });

  // handlers
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
  };

  const handleSignUpSubmit = async (e) => {
    e.preventDefault();
    setNotice('');
    setFormError('');

    if (!form.email || !form.password) {
      setFormError('Please provide both email and password.');
      return;
    }
    if (form.password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    const result = await signUp(form);
    setLoading(false);

    if (result === 'already-registered') {
      setFormError('That email is already registered. Please sign in instead.');
      setIsSignUp(false);
    } else if (result === 'confirm-email') {
      setNotice('Account created. Check your email to confirm it, then sign in.');
      setForm({ ...form, password: '' });
      setIsSignUp(false);
    }
    // "signed-in": nothing to do here, the app switches to the main window by itself
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotice('');
    setFormError('');
    if (!form.email || !form.password) return;

    setLoading(true);
    await signIn(form.email, form.password);
    setLoading(false);
  };

  const shownError = formError || error;

  return (
    <div className="main-frame">
      <h2>{isSignUp ? 'Create Account' : 'Sign In'}</h2>
      <p className="subtitle">{isSignUp ? 'Sign up for KrielStock' : 'Sign in to KrielStock'}</p>

      {shownError && <p role="alert" className="form-error">{shownError}</p>}
      {notice && <p className="form-notice">{notice}</p>}

      <form className="signup-frame" onSubmit={isSignUp ? handleSignUpSubmit : handleSubmit}>
        <div className="form-grid">
          {isSignUp && (
            <input
              type="text"
              name="name"
              value={form.name}
              placeholder="Username"
              onChange={handleInputChange}
              required
            />
          )}

          <input
            type="email"
            name="email"
            value={form.email}
            placeholder="Enter Email"
            onChange={handleInputChange}
            required
          />

          <input
            type="password"
            name="password"
            value={form.password}
            placeholder="Enter Password"
            onChange={handleInputChange}
            required
          />

          <button type="submit" className="primary-btn" disabled={loading}>
            {loading ? 'Please wait...' : isSignUp ? 'Sign Up' : 'Login'}
          </button>
        </div>
      </form>

      <div style={{ marginTop: '1rem', textAlign: 'center' }}>
        <button
          type="button"
          onClick={() => setIsSignUp(!isSignUp)}
          style={{ background: 'none', border: 'none', color: '#007bff', cursor: 'pointer', textDecoration: 'underline' }}
        >
          {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
        </button>
      </div>
    </div>
  );
}

export default Signin;
