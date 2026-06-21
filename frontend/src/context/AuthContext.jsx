import React, { createContext, useState, useEffect, useContext } from 'react';
import { jwtDecode } from 'jwt-decode';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const decoded = jwtDecode(token);
        // Ensure token is not expired
        if (decoded.exp * 1000 > Date.now()) {
          const storedPic = localStorage.getItem('profilePic') || '';
          const gName = localStorage.getItem('guestName') || '';
          const gEmail = localStorage.getItem('guestEmail') || '';
          setUser({ username: decoded.sub, role: decoded.role, profilePic: storedPic, guestName: gName, guestEmail: gEmail });
        } else {
          localStorage.removeItem('token');
          localStorage.removeItem('profilePic');
          localStorage.removeItem('guestName');
          localStorage.removeItem('guestEmail');
        }
      } catch (e) {
        localStorage.removeItem('token');
        localStorage.removeItem('profilePic');
        localStorage.removeItem('guestName');
        localStorage.removeItem('guestEmail');
      }
    }
    setLoading(false);
  }, []);

  const login = (token, role, username, profilePic) => {
    localStorage.setItem('token', token);
    if (profilePic) localStorage.setItem('profilePic', profilePic);
    else localStorage.removeItem('profilePic');
    const gName = localStorage.getItem('guestName') || '';
    const gEmail = localStorage.getItem('guestEmail') || '';
    setUser({ username, role, profilePic: profilePic || '', guestName: gName, guestEmail: gEmail });
  };

  const updateProfilePic = (newPic) => {
    localStorage.setItem('profilePic', newPic);
    setUser(prev => prev ? { ...prev, profilePic: newPic } : null);
  };

  const updateGuestDetails = (name, email) => {
    localStorage.setItem('guestName', name);
    localStorage.setItem('guestEmail', email);
    setUser(prev => prev ? { ...prev, guestName: name, guestEmail: email } : null);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('profilePic');
    localStorage.removeItem('guestName');
    localStorage.removeItem('guestEmail');
    setUser(null);
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <AuthContext.Provider value={{ user, login, logout, updateProfilePic, updateGuestDetails }}>
      {children}
    </AuthContext.Provider>
  );
};
