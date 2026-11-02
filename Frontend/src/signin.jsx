import React, { useState } from 'react';
import { supabase } from '../supabaseClient'; // Adjust path if needed
import './Signin.css';

function Signin({ onSigninSuccess, setAccountEmail }) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [newAccount, setNewAccount] = useState({
    name: '',
    email: localStorage.getItem('userEmail') || '',
    password: ''
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewAccount({ ...newAccount, [name]: value });
  };

  const finishLogin = async (user) => {
    // The account row is created by a database trigger on sign-up
    const { data: account, error } = await supabase
      .from('account')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (error) throw error;

    if (setAccountEmail) setAccountEmail(user.email);
    localStorage.setItem('userEmail', user.email);
    if (onSigninSuccess) onSigninSuccess(account);
  };

  // ---------------- SIGN UP ----------------
  const handleSignUpSubmit = async (e) => {
    e.preventDefault();

    if (!newAccount.email || !newAccount.password) {
      alert('Please provide both email and password.');
      return;
    }
    if (newAccount.password.length < 6) {
      alert('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      // The name travels as metadata; the database trigger copies it into the account table
      const { data, error } = await supabase.auth.signUp({
        email: newAccount.email,
        password: newAccount.password,
        options: { data: { name: newAccount.name || 'User' } }
      });
      if (error) throw error;

      // Supabase returns a user with no identities when the email is already registered
      if (data.user && data.user.identities && data.user.identities.length === 0) {
        alert('That email is already registered. Please sign in instead.');
        setIsSignUp(false);
        return;
      }

      // Email confirmation is on: there is no session until the link is clicked
      if (!data.session) {
        localStorage.setItem('userEmail', newAccount.email);
        alert('Account created. Check your email to confirm it, then sign in.');
        setNewAccount({ ...newAccount, password: '' });
        setIsSignUp(false);
        return;
      }

      alert('Sign-up successful!');
      await finishLogin(data.user);
    } catch (err) {
      console.error('Error during sign-up:', err);
      alert('Could not complete sign-up: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // ---------------- SIGN IN ----------------
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newAccount.email || !newAccount.password) return;

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: newAccount.email,
        password: newAccount.password
      });
      if (error) throw error;

      await finishLogin(data.user);
    } catch (err) {
      console.error('Error during sign-in:', err);
      if (err.message && err.message.toLowerCase().includes('not confirmed')) {
        alert('Please confirm your email first. Check your inbox for the confirmation link.');
      } else {
        alert('Failed to sign in: ' + err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="main-frame">
      <h2>{isSignUp ? 'Create Account' : 'Sign In'}</h2>
      <p className="subtitle">{isSignUp ? 'Sign up for KrielStock' : 'Sign in to KrielStock'}</p>

      <form className="signup-frame" onSubmit={isSignUp ? handleSignUpSubmit : handleSubmit}>
        <div className="form-grid">
          {isSignUp && (
            <input
              type="text"
              name="name"
              value={newAccount.name}
              placeholder="Username"
              onChange={handleInputChange}
              required
            />
          )}

          <input
            type="email"
            name="email"
            value={newAccount.email}
            placeholder="Enter Email"
            onChange={handleInputChange}
            required
          />

          <input
            type="password"
            name="password"
            value={newAccount.password}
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
