import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

function CallToActionSection() {
  return (
    <section className="bg-sidebar py-14 text-sidebar-foreground">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-6 px-4 text-center md:flex-row md:text-left lg:px-8">
        <div>
          <h2 className="text-3xl font-bold">Ready for a smarter commute?</h2>
          <p className="mt-1 text-sm text-sidebar-foreground/75">
            Join passengers and verified drivers on FS098 TaxiPool today.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Button asChild size="lg">
            <Link to="/signup">
              Sign Up Free <ArrowRight className="ml-1.5 h-4 w-4" />
            </Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="outline"
            className="border-sidebar-border bg-sidebar-accent text-sidebar-foreground hover:bg-sidebar-accent/80 hover:text-sidebar-foreground"
          >
            <Link to="/login">Login</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

export default CallToActionSection;
