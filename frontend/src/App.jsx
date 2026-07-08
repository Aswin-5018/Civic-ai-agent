import React, { useState, useEffect } from 'react';
import Login from './pages/Login';
import Register from './pages/Register';
import CitizenDashboard from './pages/CitizenDashboard';
import OfficerDashboard from './pages/OfficerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import Profile from './pages/Profile';
import ResetPassword from './pages/ResetPassword';
import { request, notificationAPI } from './services/api';
import { Shield, User, LogOut, CheckCircle, Bell, CheckSquare } from 'lucide-react';

function App() {
  const [page, setPage] = useState('login');
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [resetToken, setResetToken] = useState(null);

  // Notification states
  const [notifications, setNotifications] = useState([]);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);

  const fetchNotifications = async () => {
    try {
      const data = await notificationAPI.getAll();
      setNotifications(data);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    }
  };

  useEffect(() => {
    // Detect password reset route from browser URL
    const path = window.location.pathname;
    if (path.startsWith('/reset-password/')) {
      const token = path.replace('/reset-password/', '');
      setResetToken(token);
      setPage('reset-password');
      setCheckingAuth(false);
      return;
    }

    const token = localStorage.getItem('token');
    if (token) {
      request('/auth/me')
        .then((userData) => {
          setUser(userData);
          setPage('dashboard');
        })
        .catch((err) => {
          console.error('Auto-login failed:', err);
          localStorage.removeItem('token');
          localStorage.removeItem('role');
          localStorage.removeItem('user');
        })
        .finally(() => {
          setCheckingAuth(false);
        });
    } else {
      setCheckingAuth(false);
    }
  }, []);

  // Poll for notifications when user is logged in
  useEffect(() => {
    if (user) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 10000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    setPage('dashboard');
  };

  const handleRegisterSuccess = (userData) => {
    setUser(userData);
    setPage('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('user');
    setUser(null);
    setNotifications([]);
    setShowNotifDropdown(false);
    setPage('login');
  };

  const handleMarkAsRead = async (id, e) => {
    e.stopPropagation();
    try {
      await notificationAPI.markAsRead(id);
      fetchNotifications();
    } catch (err) {
      console.error('Failed to mark read:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationAPI.markAllAsRead();
      fetchNotifications();
    } catch (err) {
      console.error('Failed to mark all read:', err);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#030712] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-violet-500/20 border-t-violet-500 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400 text-sm">Authenticating session...</p>
        </div>
      </div>
    );
  }

  if (page === 'reset-password') {
    return (
      <ResetPassword
        token={resetToken}
        navigateToLogin={() => {
          window.history.pushState({}, '', '/');
          setPage('login');
        }}
      />
    );
  }

  if (page === 'login') {
    return (
      <Login
        onLoginSuccess={handleLoginSuccess}
        navigateToRegister={() => setPage('register')}
      />
    );
  }

  if (page === 'register') {
    return (
      <Register
        onRegisterSuccess={handleRegisterSuccess}
        navigateToLogin={() => setPage('login')}
      />
    );
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  // Header navbar elements rendering
  const renderNavbarRight = () => (
    <div className="flex items-center gap-4 relative">
      
      {/* Notification Bell Icon & dropdown toggle */}
      <div className="relative">
        <button
          onClick={() => setShowNotifDropdown(!showNotifDropdown)}
          className="p-2.5 text-gray-400 hover:text-white bg-white/5 border border-white/10 rounded-full hover:bg-white/10 transition-colors relative"
          title="Notifications"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute top-0.5 right-0.5 w-4 h-4 bg-rose-600 rounded-full text-[9px] font-extrabold text-white flex items-center justify-center border border-[#030712]">
              {unreadCount}
            </span>
          )}
        </button>

        {/* Notifications Dropdown Panel */}
        {showNotifDropdown && (
          <div className="absolute right-0 mt-3 w-80 glass-panel rounded-2xl border border-white/10 shadow-2xl z-50 p-4 max-h-[400px] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-white/5 mb-3">
              <span className="text-xs font-bold text-white">Notifications</span>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  className="text-[10px] text-violet-400 hover:text-violet-300 font-semibold"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="space-y-2">
              {notifications.length === 0 ? (
                <p className="text-center text-xs text-gray-500 py-6">No notifications found.</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n._id}
                    className={`p-2.5 rounded-lg border text-xs transition-colors relative group ${
                      n.isRead ? 'bg-white/[0.01] border-white/5 opacity-60' : 
                      n.type === 'escalation' ? 'bg-rose-500/5 border-rose-500/20' :
                      n.type === 'assignment' ? 'bg-blue-500/5 border-blue-500/20' :
                      'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <span className={`font-bold text-[11px] ${
                        n.type === 'escalation' ? 'text-rose-400' :
                        n.type === 'assignment' ? 'text-blue-400' :
                        'text-white'
                      }`}>{n.title}</span>
                      
                      {!n.isRead && (
                        <button
                          onClick={(e) => handleMarkAsRead(n._id, e)}
                          className="text-gray-500 hover:text-white p-0.5"
                          title="Mark read"
                        >
                          <CheckSquare className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-gray-300 mt-1 leading-relaxed text-[11px]">{n.message}</p>
                    <span className="text-[9px] text-gray-500 block mt-2">
                      {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      <button
        onClick={() => {
          setShowNotifDropdown(false);
          setPage('profile');
        }}
        className="flex items-center gap-2 bg-white/5 border border-white/10 px-3.5 py-1.5 rounded-full hover:bg-white/10 hover:border-violet-500/30 transition-all group"
        title="View Profile Details"
      >
        <User className="w-4 h-4 text-violet-400 group-hover:scale-105 transition-transform" />
        <span className="text-xs text-gray-300 font-medium">{user?.name}</span>
        <span className="bg-violet-600/20 border border-violet-500/30 text-violet-400 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full">
          {user?.role}
        </span>
      </button>

      <button
        onClick={handleLogout}
        className="p-2 text-gray-400 hover:text-white bg-white/5 border border-white/10 rounded-full hover:bg-white/10 transition-colors"
        title="Sign Out"
      >
        <LogOut className="w-4 h-4" />
      </button>
    </div>
  );

  if (page === 'profile') {
    return (
      <div className="min-h-screen bg-[#030712] relative overflow-hidden flex flex-col">
        {/* Background glow */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-purple-600/5 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-indigo-600/5 rounded-full blur-3xl"></div>

        {/* Top Navbar */}
        <header className="border-b border-white/5 bg-black/30 backdrop-blur-md relative z-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => setPage('dashboard')}>
              <Shield className="w-6 h-6 text-violet-400 animate-pulse" />
              <span className="text-xl font-bold tracking-tight text-white">CivicPulse</span>
            </div>
            {renderNavbarRight()}
          </div>
        </header>

        <main className="flex-1 py-6 relative z-10">
          <Profile
            onBack={() => setPage('dashboard')}
            onProfileUpdate={(updated) => setUser(updated)}
          />
        </main>
      </div>
    );
  }

  if (page === 'dashboard') {
    return (
      <div className="min-h-screen bg-[#030712] relative overflow-hidden flex flex-col">
        {/* Background glow */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-purple-600/5 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-indigo-600/5 rounded-full blur-3xl"></div>

        {/* Top Navbar */}
        <header className="border-b border-white/5 bg-black/30 backdrop-blur-md relative z-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => setPage('dashboard')}>
              <Shield className="w-6 h-6 text-violet-400 animate-pulse" />
              <span className="text-xl font-bold tracking-tight text-white">CivicPulse</span>
            </div>
            {renderNavbarRight()}
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto relative z-10">
          {user?.role === 'citizen' ? (
            <CitizenDashboard />
          ) : user?.role === 'officer' ? (
            <OfficerDashboard />
          ) : user?.role === 'admin' ? (
            <AdminDashboard />
          ) : (
            <div className="flex items-center justify-center min-h-[calc(100vh-4rem)] p-6">
              <div className="max-w-xl w-full glass-panel p-8 rounded-2xl border border-white/10 text-center shadow-2xl relative">
                <div className="w-16 h-16 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-6">
                  <CheckCircle className="w-8 h-8" />
                </div>
                <h1 className="text-4xl font-extrabold text-white mb-2">Welcome to CivicPulse</h1>
                <p className="text-gray-400 text-sm mb-8">
                  Your platform access is verified. (Role: {user?.role})
                </p>

                <div className="bg-white/5 border border-white/5 rounded-xl p-4 text-left space-y-2 mb-6">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Account Name:</span>
                    <span className="text-white font-medium">{user?.name}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Email Address:</span>
                    <span className="text-white font-medium">{user?.email}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Access Privilege:</span>
                    <span className="text-violet-400 font-bold capitalize">{user?.role}</span>
                  </div>
                </div>

                <button
                  onClick={handleLogout}
                  className="py-2.5 px-6 bg-white/5 hover:bg-white/10 text-white font-medium rounded-xl border border-white/10 transition-all text-sm"
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }
}

export default App;
