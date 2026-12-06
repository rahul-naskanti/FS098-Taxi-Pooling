import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Logo } from '@/components/common/Logo';

function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const token = sessionStorage.getItem('token');
  const role = sessionStorage.getItem('role');

  const handleSectionLink = (id) => {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
      return;
    }
    if (id === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleLogout = () => {
    setMobileOpen(false);
    sessionStorage.clear();
    window.location.reload();
  };

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b bg-card/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 lg:px-8">
        <Logo />

        <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
          <button
            type="button"
            onClick={() => handleSectionLink('top')}
            className="cursor-pointer text-foreground/80 transition-colors hover:text-primary"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('features')}
            className="cursor-pointer text-foreground/80 transition-colors hover:text-primary"
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('how-it-works')}
            className="cursor-pointer text-foreground/80 transition-colors hover:text-primary"
          >
            About
          </button>
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {token && role ? (
            <>
              <Button asChild size="sm">
                <Link to={`/${role}`}>Dashboard</Link>
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={handleLogout} className="text-destructive hover:text-destructive">
                Logout
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link to="/login">Login</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/signup">Sign Up</Link>
              </Button>
            </>
          )}
        </div>

        <div className="md:hidden">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Toggle navigation menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 p-6">
              <div className="mb-6">
                <Logo />
              </div>
              <nav className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => handleSectionLink('top')}
                  className="rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-accent"
                >
                  Home
                </button>
                <button
                  type="button"
                  onClick={() => handleSectionLink('features')}
                  className="rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-accent"
                >
                  Features
                </button>
                <button
                  type="button"
                  onClick={() => handleSectionLink('how-it-works')}
                  className="rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-accent"
                >
                  About
                </button>
              </nav>
              <div className="mt-6 flex flex-col gap-2 border-t pt-4">
                {token && role ? (
                  <>
                    <Button asChild onClick={() => setMobileOpen(false)}>
                      <Link to={`/${role}`}>Dashboard</Link>
                    </Button>
                    <Button type="button" variant="outline" onClick={handleLogout} className="text-destructive">
                      Logout
                    </Button>
                  </>
                ) : (
                  <>
                    <Button asChild variant="outline" onClick={() => setMobileOpen(false)}>
                      <Link to="/login">Login</Link>
                    </Button>
                    <Button asChild onClick={() => setMobileOpen(false)}>
                      <Link to="/signup">Sign Up</Link>
                    </Button>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

export default Header;
