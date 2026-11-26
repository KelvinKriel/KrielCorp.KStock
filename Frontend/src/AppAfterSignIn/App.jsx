import React from 'react';
import { useAuth } from '../Auth/useAuth.js';
import KStock from '../KStock/KStock.jsx';
import Signin from '../signin/signin.jsx';

// Signed in -> the main window. Signed out -> the sign-in screen.
// The switch happens by itself when the login session changes.
function App() {
  const { user, loading } = useAuth();

  if (loading) return <p>Loading...</p>;

  return user ? <KStock /> : <Signin />;
}

export default App;
