import React from 'react';
import { Star } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

const REVIEWS = [
  {
    name: 'Vivek K.',
    role: 'Software Engineer · Ameerpet → Madhapur',
    quote:
      'Travelling to office was costing me ₹300+ a day on solo cabs. TaxiPool matched me on the same route and cut my bill in half.',
  },
  {
    name: 'Rahul S.',
    role: 'Verified Driver · Ameerpet → Hitech City',
    quote:
      'Publishing my morning and evening pools keeps my empty seats filled, covers my monthly fuel costs, and relieves traffic.',
  },
  {
    name: 'Priya M.',
    role: 'Data Analyst · Secunderabad → Gachibowli',
    quote:
      'Knowing that drivers are vetted and verified makes daily commuting predictable, safe, and effortless.',
  },
];

function TestimonialsSection() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 lg:px-8">
      <h2 className="text-3xl font-bold">What Commuters Say</h2>
      <div className="mt-8 grid gap-6 md:grid-cols-3">
        {REVIEWS.map((t) => (
          <Card key={t.name}>
            <CardContent className="space-y-3 p-5">
              <div className="flex gap-1 text-primary">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-current" />
                ))}
              </div>
              <p className="text-sm text-muted-foreground">“{t.quote}”</p>
              <p className="text-sm font-semibold">
                {t.name}{' '}
                <span className="font-normal text-muted-foreground">· {t.role}</span>
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

export default TestimonialsSection;
