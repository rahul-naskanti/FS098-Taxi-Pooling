import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '@/components/common/Logo';

function Footer() {
  return (
    <footer className="border-t bg-card py-8">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-sm text-muted-foreground sm:flex-row lg:px-8">
        <Logo />
        <p className="text-center sm:text-left">
          &copy; {new Date().getFullYear()} FS098 TaxiPool. Shared Commute Platform.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <a href="/#features" className="transition-colors hover:text-foreground">Features</a>
          <a href="/#how-it-works" className="transition-colors hover:text-foreground">About</a>
          <Link to="/login" className="transition-colors hover:text-foreground">Login</Link>
          <Link to="/signup" className="transition-colors hover:text-foreground">Sign Up</Link>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
