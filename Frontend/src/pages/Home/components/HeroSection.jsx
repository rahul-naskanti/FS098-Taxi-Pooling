import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function HeroSection() {
  const navigate = useNavigate();
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');

  function handleSearch(event) {
    event.preventDefault();
    if (!pickup.trim() || !dropoff.trim()) return;
    const query = new URLSearchParams({ pickup: pickup.trim(), drop: dropoff.trim() });
    navigate(`/passenger/find-rides?${query}`);
  }

  return (
    <section id="home" className="mx-auto grid max-w-7xl items-center gap-10 px-6 pb-16 pt-28 lg:grid-cols-2">
      <div className="space-y-5">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Share your daily commute
        </h1>
        <p className="text-lg text-muted-foreground">
          Find a ride along your route or publish a pool for other commuters.
        </p>
        <Button asChild variant="outline"><Link to="/signup">Create an account</Link></Button>
      </div>
      <Card>
        <CardHeader><CardTitle>Find a Ride</CardTitle></CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSearch}>
            <div className="space-y-2">
              <Label htmlFor="home-pickup">Pickup</Label>
              <Input id="home-pickup" required value={pickup} onChange={(event) => setPickup(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="home-dropoff">Drop-off</Label>
              <Input id="home-dropoff" required value={dropoff} onChange={(event) => setDropoff(event.target.value)} />
            </div>
            <Button type="submit" className="w-full">Search rides</Button>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}
