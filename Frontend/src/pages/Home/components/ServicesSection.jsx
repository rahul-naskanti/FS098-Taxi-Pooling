import React from 'react';
import { Wallet, Users, Clock, ShieldCheck } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

const FEATURES = [
  {
    icon: Wallet,
    title: 'Transparent Seat Fares',
    desc: 'Split fuel costs directly and transparently. Know your exact per-seat price before booking with zero surge multipliers.',
  },
  {
    icon: Users,
    title: 'Real-Time Ride Matching',
    desc: 'Our routing matches you with drivers traveling in your direction and lets you save recurring home-to-office routes.',
  },
  {
    icon: Clock,
    title: 'On-Time Departures',
    desc: 'Fixed departure windows and real-time route visibility keep every shared commute predictable.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified Drivers',
    desc: "Every driver's license and vehicle registration is reviewed by our admin team before publishing ride pools.",
  },
];

function ServicesSection() {
  return (
    <section id="features" className="mx-auto max-w-7xl px-4 py-16 lg:px-8">
      <div className="max-w-2xl space-y-2">
        <h2 className="text-3xl font-bold">Built for Daily Commuters & Drivers</h2>
        <p className="text-sm text-muted-foreground">
          No more high fuel rates, empty seats, or solo traffic stress. Share your rides and pool together.
        </p>
      </div>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f) => (
          <Card key={f.title}>
            <CardContent className="space-y-3 p-5">
              <f.icon className="h-6 w-6 text-primary" />
              <h3 className="font-semibold">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

export default ServicesSection;
