import React from 'react';

const STEPS = [
  {
    step: '1. Create your account',
    desc: 'Sign up as a passenger or verified driver with your vehicle details in under two minutes.',
  },
  {
    step: '2. Search or publish a pool',
    desc: 'Enter your pickup, drop-off, and departure time to match with commuters along the same corridor.',
  },
  {
    step: '3. Ride & split the fare',
    desc: 'Confirm your seat, commute together, and track your monthly savings and CO₂ offset.',
  },
];

function AboutSection() {
  return (
    <section id="how-it-works" className="border-b bg-card pb-16">
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <div className="mb-8 space-y-2">
          <h2 className="text-3xl font-bold">How It Works</h2>
          <p className="text-sm text-muted-foreground">
            Set your destinations, match with verified commuters, and start saving on every trip.
          </p>
        </div>
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map((item) => (
            <li key={item.step} className="rounded-xl border bg-background p-5">
              <p className="font-semibold text-foreground">{item.step}</p>
              <p className="mt-1.5 text-sm text-muted-foreground">{item.desc}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default AboutSection;
