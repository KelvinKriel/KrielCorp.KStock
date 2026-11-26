import { createContext, useContext } from "react";

// What every screen and hook gets from useAuth().
// The real values are filled in by AuthProvider.jsx.
export const AuthContext = createContext({
  user: null,
  session: null,
  loading: true,
  error: "",
  signIn: async () => false,
  signUp: async () => null,
  signOut: async () => {}
});

export const useAuth = () => useContext(AuthContext);
