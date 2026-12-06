import React from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

const FAQ_ITEMS = [
  {
    id: 'q1',
    question: 'How are drivers verified on FS098 TaxiPool?',
    answer:
      'Every driver submits their driving license and vehicle details during signup. Our admin team reviews and approves documents before full verification.',
  },
  {
    id: 'q2',
    question: 'How do route match calculations and fares work?',
    answer:
      'When a passenger searches for a route, our platform matches them with drivers traveling a similar path. Per-seat fares are displayed transparently up front.',
  },
  {
    id: 'q3',
    question: 'Can I cancel a booked seat?',
    answer:
      'Yes. Open My Bookings in your passenger dashboard to cancel any upcoming confirmed seat and immediately release it back to the pool.',
  },
  {
    id: 'q4',
    question: 'How do drivers receive earnings?',
    answer:
      'Drivers track completed rides and weekly payouts in their Earnings dashboard, with transparent platform commission breakdowns.',
  },
];

function FAQsSection() {
  return (
    <section className="mx-auto max-w-3xl px-4 pb-16 lg:px-8">
      <h2 className="mb-6 text-center text-3xl font-bold">Frequently Asked Questions</h2>
      <Accordion type="single" collapsible className="w-full">
        {FAQ_ITEMS.map((item) => (
          <AccordionItem key={item.id} value={item.id}>
            <AccordionTrigger>{item.question}</AccordionTrigger>
            <AccordionContent className="text-muted-foreground">{item.answer}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}

export default FAQsSection;
