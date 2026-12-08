import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { RoleShell } from '@/components/layouts/RoleShell';
import { userService } from '@/services/userService';
import { isTokenExpired } from '@/utils/auth';

function PassengerLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [isLoadingUser, setIsLoadingUser] = useState(true);

  useEffect(() => {
    const validateSession = async () => {
      const token = sessionStorage.getItem('token');
      const role = sessionStorage.getItem('role');

      const loginTarget = location.pathname.startsWith('/passenger')
        ? `/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`
        : '/login';

      if (!token || isTokenExpired(token)) {
        sessionStorage.clear();
        navigate(loginTarget, { replace: true });
        return;
      }

      if (role !== 'passenger') {
        navigate(role === 'driver' ? '/driver/dashboard' : '/admin', { replace: true });
        return;
      }

      try {
        const data = await userService.getCurrentUser();
        if (data.success && data.user) {
          setUser(data.user);
          if (data.user.role !== 'passenger') {
            sessionStorage.setItem('role', data.user.role);
            navigate(data.user.role === 'driver' ? '/driver/dashboard' : '/admin', { replace: true });
          }
        } else {
          throw new Error('User data verification failed');
        }
      } catch (err) {
        console.error('Session validation failed:', err);
        sessionStorage.clear();
        navigate(loginTarget, { replace: true });
      } finally {
        setIsLoadingUser(false);
      }
    };
    validateSession();
  }, [navigate, location.pathname]);

  if (isLoadingUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-xs font-medium text-muted-foreground">Verifying passenger session...</p>
        </div>
      </div>
    );
  }

  return (
    <RoleShell role="passenger" user={user}>
      <Outlet context={{ user, setUser }} />
    </RoleShell>
  );
}

export default PassengerLayout;
