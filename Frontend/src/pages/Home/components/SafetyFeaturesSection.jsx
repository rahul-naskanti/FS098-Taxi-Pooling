import React from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const SAFETY_ITEMS = [
  'Admin-reviewed driving license and RC verification before publishing pools',
  'Emergency SOS contact stored right inside your commuter profile',
  'Mutual passenger and driver ratings after every completed trip',
  'Verified commuter and corporate affiliation profiles',
];

function SafetyFeaturesSection() {
  return (
    <section className="border-t bg-card py-16">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 lg:grid-cols-12 lg:px-8">
        <div className="space-y-4 lg:col-span-7">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal">
            <ShieldCheck className="h-4 w-4" /> Safety First
          </div>
          <h2 className="text-3xl font-bold">Safety at Every Kilometer</h2>
          <p className="text-muted-foreground">
            FS098 TaxiPool verifies every driver document before they can publish a pool, and lets passengers store emergency contacts right in their profile.
          </p>
          <ul className="space-y-2.5 text-sm">
            {SAFETY_ITEMS.map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-teal" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-5">
          <Card className="border-border/80 bg-background shadow-md">
            <CardContent className="space-y-4 p-6">
              <div className="flex items-center justify-between border-b pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal/15 text-teal">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Safety Shield</p>
                    <p className="text-xs text-muted-foreground">Active trip verification</p>
                  </div>
                </div>
                <Badge variant="secondary">Verified</Badge>
              </div>
              <div className="rounded-lg border bg-card p-3 text-sm">
                <p className="text-xs text-muted-foreground">Driver Document Check</p>
                <p className="mt-1 font-medium">License & Vehicle RC Approved</p>
              </div>
              <div className="rounded-lg border bg-card p-3 text-sm">
                <p className="text-xs text-muted-foreground">Emergency Dispatch</p>
                <p className="mt-1 font-medium">Primary SOS contact linked to profile</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

export default SafetyFeaturesSection;
