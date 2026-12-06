import React from 'react';
import { Link } from 'react-router-dom';
import { Car } from 'lucide-react';

export function Logo({ inverted = false }) {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5 font-bold tracking-tight">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
        <Car className="h-5 w-5" />
      </span>
      <span className={`font-display text-lg ${inverted ? 'text-sidebar-foreground' : 'text-foreground'}`}>
        FS098 <span className="text-primary">TaxiPool</span>
      </span>
    </Link>
  );
}

export default Logo;
