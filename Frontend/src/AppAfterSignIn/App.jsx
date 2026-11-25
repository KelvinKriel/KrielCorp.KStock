import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import KStock from '../KStock/KStock.jsx';
import Signin from '../signin/signin.jsx';

function App() {
  const [account, setAccount] = useState(null);
  const [accountEmail, setAccountEmail] = useState('');
  const [checking, setChecking] = useState(true);

  // Keep the user logged in after a page refresh
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setAccountEmail(data.session.user.email);
        setAccount({ id: data.session.user.id });
      }
      setChecking(false);
    });
  }, []);

  if (checking) return <p>Loading...</p>;

  if (!account) {
    return (
      <Signin
        onSigninSuccess={(acc) => setAccount(acc || { email: accountEmail })}
        setAccountEmail={setAccountEmail}
      />
    );
  }

  return <KStock accountEmail={accountEmail} />;
}

export default App;