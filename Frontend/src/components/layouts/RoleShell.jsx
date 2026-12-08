import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Search,
  Ticket,
  History,
  MapPin,
  User,
  PlusCircle,
  Car,
  Inbox,
  Wallet,
  Users,
  ShieldCheck,
  BarChart3,
  Route as RouteIcon,
  Menu,
  LogOut,
  ChevronDown,
  Bell,
  CheckCheck,
  Flag,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Logo } from '@/components/common/Logo';
import { notificationService } from '@/services/notificationService';

const NAV_BY_ROLE = {
  passenger: [
    { label: 'Dashboard', to: '/passenger/dashboard', icon: LayoutDashboard },
    {
      label: 'Find Rides',
      to: '/passenger/find-rides',
      icon: Search,
      matchPaths: ['/passenger/find-rides', '/passenger/routes'],
    },
    {
      label: 'My Trips',
      to: '/passenger/bookings',
      icon: Ticket,
      badgeKey: 'bookings',
      matchPaths: ['/passenger/bookings', '/passenger/history'],
    },
  ],
  driver: [
    { label: 'Dashboard', to: '/driver/dashboard', icon: LayoutDashboard },
    {
      label: 'My Rides',
      to: '/driver/active-rides',
      icon: Car,
      badgeKey: 'activeRides',
      matchPaths: ['/driver/active-rides', '/driver/history', '/driver/requests'],
    },
    { label: 'Earnings', to: '/driver/earnings', icon: Wallet },
  ],
  admin: [
    { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Passengers', to: '/admin/users', icon: Users },
    { label: 'Drivers', to: '/admin/drivers', icon: Car },
    { label: 'Verifications', to: '/admin/verifications', icon: ShieldCheck },
    { label: 'Revenue Analytics', to: '/admin/revenue', icon: BarChart3 },
    { label: 'Ride Pools Ledger', to: '/admin/rides', icon: RouteIcon },
    { label: 'Support Reports', to: '/admin/reports', icon: Flag },
    { label: 'Profile', to: '/admin/profile', icon: User },
  ],
};

const TITLE_BY_PATH = {
  '/passenger/dashboard': 'Passenger Dashboard',
  '/passenger/find-rides': 'Find Rides',
  '/passenger/bookings': 'My Trips',
  '/passenger/history': 'My Trips',
  '/passenger/routes': 'Find Rides',
  '/passenger/profile': 'Profile',
  '/driver/dashboard': 'Driver Dashboard',
  '/driver/create-ride': 'Publish Ride',
  '/driver/active-rides': 'My Rides',
  '/driver/requests': 'My Rides',
  '/driver/earnings': 'Earnings',
  '/driver/history': 'My Rides',
  '/driver/profile': 'Profile & Verification',
  '/admin/dashboard': 'Admin Dashboard',
  '/admin/users': 'Passenger Management',
  '/admin/drivers': 'Driver Management',
  '/admin/verifications': 'Driver Verifications',
  '/admin/revenue': 'Revenue Analytics',
  '/admin/rides': 'Ride Pools Ledger',
  '/admin/reports': 'Support Reports Queue',
  '/admin/profile': 'Admin Profile',
};

export function RoleShell({ role, title, user, badges = {}, children }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = async () => {
    if (!sessionStorage.getItem('token')) return;
    try {
      const res = await notificationService.getNotifications();
      if (res.success) {
        setNotifications(res.notifications || []);
        setUnreadCount(res.unreadCount || 0);
      }
    } catch {
      // ignore background poll errors
    }
  };

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 25000);
    return () => clearInterval(timer);
  }, [pathname]);

  const handleNotificationClick = async (notif) => {
    if (!notif.isRead) {
      try {
        await notificationService.markAsRead(notif._id);
        setNotifications((prev) =>
          prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // ignore read update failure
      }
    }
    if (notif.link) {
      navigate(notif.link);
    }
  };

  const handleMarkAllRead = async (e) => {
    e.preventDefault();
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const navItems = NAV_BY_ROLE[role] || [];
  const resolvedTitle = title || TITLE_BY_PATH[pathname] || 'Dashboard';
  const displayName =
    user?.fullName || (role === 'admin' ? 'Admin' : role === 'driver' ? 'Driver' : 'Passenger');
  const displaySubtitle =
    role === 'driver' && user?.vehicleName
      ? `${user.vehicleName}${user.vehicleNumber ? ` · ${user.vehicleNumber}` : ''}`
      : user?.company || `${role} account`;

  const handleLogout = () => {
    sessionStorage.clear();
    navigate('/login', { replace: true });
  };

  const renderNav = (onSelect) => (
    <nav className="flex flex-1 flex-col gap-1 px-3 py-4">
      {navItems.map((item) => {
        const active =
          pathname === item.to ||
          (Array.isArray(item.matchPaths) && item.matchPaths.includes(pathname));
        const badgeCount = item.badgeKey ? badges[item.badgeKey] : 0;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onSelect}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              active
                ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
            }`}
          >
            <item.icon className="h-4 w-4 shrink-0" />
            <span className="flex-1 truncate">{item.label}</span>
            {badgeCount > 0 && (
              <Badge
                variant={active ? 'secondary' : 'default'}
                className="h-5 min-w-5 justify-center rounded-full px-1.5 text-[11px] font-bold"
              >
                {badgeCount}
              </Badge>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="flex h-16 items-center border-b border-sidebar-border px-5">
          <Logo inverted />
        </div>
        {renderNav()}
        {role !== 'passenger' && (
          <div className="border-t border-sidebar-border p-3">
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-card px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="flex w-64 flex-col border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
              >
                <div className="flex h-16 items-center border-b border-sidebar-border px-5">
                  <Logo inverted />
                </div>
                {renderNav(() => setDrawerOpen(false))}
                {role !== 'passenger' && (
                  <div className="border-t border-sidebar-border p-3">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        handleLogout();
                      }}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </SheetContent>
            </Sheet>
            <h1 className="text-lg font-semibold tracking-tight text-foreground">{resolvedTitle}</h1>
          </div>

          <div className="flex items-center gap-2">
            {/* In-App Notification Inbox */}
            <DropdownMenu onOpenChange={(open) => open && loadNotifications()}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative"
                  aria-label="Open notifications inbox"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-xs font-semibold">Notifications ({unreadCount} unread)</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="flex items-center gap-1 text-[11px] font-medium text-teal hover:underline"
                    >
                      <CheckCheck className="h-3 w-3" />
                      Mark all read
                    </button>
                  )}
                </div>
                <DropdownMenuSeparator />
                <div className="max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                      No notifications yet.
                    </p>
                  ) : (
                    notifications.slice(0, 15).map((notif) => (
                      <DropdownMenuItem
                        key={notif._id}
                        onClick={() => handleNotificationClick(notif)}
                        className={`flex cursor-pointer flex-col items-start gap-1 px-3 py-2.5 ${
                          !notif.isRead ? 'bg-accent/50' : ''
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground">{notif.title}</span>
                          {!notif.isRead && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground leading-snug">{notif.message}</p>
                        <span className="text-[10px] text-muted-foreground">
                          {notif.createdAt ? new Date(notif.createdAt).toLocaleString() : ''}
                        </span>
                      </DropdownMenuItem>
                    ))
                  )}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {displayName.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden sm:inline">{displayName}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2 py-1.5">
                  <p className="truncate text-xs font-semibold text-foreground">{displayName}</p>
                  <p className="truncate text-xs text-muted-foreground capitalize">{displaySubtitle}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to={`/${role}/profile`}>
                    {role === 'driver'
                      ? 'Profile & Verification'
                      : role === 'passenger'
                        ? 'Profile'
                        : 'Profile Settings'}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/">Public Home</Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" /> Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

export default RoleShell;
