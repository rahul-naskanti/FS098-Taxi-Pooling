import React from 'react';
import Header from '@/components/common/Header/Header.jsx';
import HeroSection from './components/HeroSection.jsx';
import CostCalculatorSection from './components/CostCalculatorSection.jsx';
import ServicesSection from './components/ServicesSection.jsx';
import SafetyFeaturesSection from './components/SafetyFeaturesSection.jsx';
import AboutSection from './components/AboutSection.jsx';
import TestimonialsSection from './components/TestimonialsSection.jsx';
import FAQsSection from './components/FAQsSection.jsx';
import CallToActionSection from './components/CallToActionSection.jsx';
import Footer from '@/components/common/Footer/Footer.jsx';

function HomePage() {
  return (
    <div className="flex min-h-screen flex-col justify-between overflow-x-hidden bg-background text-foreground">
      <Header />
      <main className="flex-grow">
        <HeroSection />
        <CostCalculatorSection />
        <ServicesSection />
        <SafetyFeaturesSection />
        <AboutSection />
        <TestimonialsSection />
        <FAQsSection />
        <CallToActionSection />
      </main>
      <Footer />
    </div>
  );
}

export default HomePage;
