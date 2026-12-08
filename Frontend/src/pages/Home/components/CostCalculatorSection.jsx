import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Leaf, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';

const RATES = {
  cab: 22,
  car: 14,
  bike: 4,
};
const POOL_RATE = 7;
const WORKING_DAYS = 22;

function CostCalculatorSection() {
  const [distance, setDistance] = useState([25]);
  const [mode, setMode] = useState('cab');

  const km = distance[0] ?? 25;
  const dailySoloCost = km * 2 * RATES[mode];
  const dailyPoolCost = km * 2 * POOL_RATE;
  const monthlySaving = Math.max(0, Math.round((dailySoloCost - dailyPoolCost) * WORKING_DAYS));
  const yearlySaving = monthlySaving * 12;
  const monthlyCo2 = mode !== 'bike' ? Math.round(km * 2 * 0.12 * WORKING_DAYS) : 0;

  return (
    <section className="border-y bg-card py-16">
      <div className="mx-auto max-w-5xl px-4 lg:px-8">
        <div className="grid items-center gap-8 md:grid-cols-2">
          <div className="space-y-4">
            <h2 className="text-3xl font-bold">Commute Savings Calculator</h2>
            <p className="text-sm text-muted-foreground">
              Choose your current travel mode and daily round-trip distance to estimate your monthly TaxiPool savings.
            </p>

            <div className="inline-flex rounded-lg bg-muted p-1 text-xs font-medium">
              {[
                { id: 'cab', label: 'Solo Cab' },
                { id: 'car', label: 'Solo Car' },
                { id: 'bike', label: 'Two Wheeler' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`cursor-pointer rounded-md px-3 py-1.5 transition-colors ${
                    mode === m.id ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="space-y-4 pt-2">
              <div>
                <div className="mb-2 flex justify-between text-sm font-medium">
                  <span>Daily round-trip distance</span>
                  <span>{km * 2} km</span>
                </div>
                <Slider value={distance} onValueChange={setDistance} min={5} max={100} step={5} />
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border bg-accent/50 p-6 text-center">
            <p className="text-sm font-medium text-muted-foreground">
              Estimated Monthly Savings (Calculator Estimate)
            </p>
            <p className="text-5xl font-bold text-foreground">
              ₹{monthlySaving.toLocaleString('en-IN')}
            </p>
            <div className="grid grid-cols-2 gap-3 border-t pt-4 text-sm">
              <div className="flex flex-col items-center">
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Wallet className="h-3.5 w-3.5 text-primary" /> Est. Yearly Savings
                </span>
                <span className="font-semibold">₹{yearlySaving.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Leaf className="h-3.5 w-3.5 text-teal" /> Est. CO₂ Offset
                </span>
                <span className="font-semibold">{monthlyCo2} kg / mo</span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Illustrative estimates based on your inputs ({km * 2} km/day, 22 commuting days/month,
              estimated ₹{POOL_RATE}/km pool rate vs ₹{RATES[mode]}/km solo rate).
            </p>
            <Button asChild className="mt-1">
              <Link to="/signup">Start Saving Now</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

export default CostCalculatorSection;
