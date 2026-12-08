import React from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Search } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

function SavedRoutes({
  savedRoutes = [],
  setSearchPickup,
  setSearchDropoff,
  setActiveTab,
}) {
  const navigate = useNavigate();

  const handleSearchRoute = (route) => {
    setSearchPickup(route.pickup);
    setSearchDropoff(route.dropoff);
    navigate(
      `/passenger/find-rides?pickup=${encodeURIComponent(route.pickup || '')}&drop=${encodeURIComponent(route.dropoff || '')}`
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Saved Routes</h2>
        <p className="text-sm text-muted-foreground">
          Launch Find Rides with your saved pickup and drop-off locations prefilled.
        </p>
      </div>

      {savedRoutes.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm text-muted-foreground">
              No saved routes yet. Bookmark ride pools during search to save shortcuts here.
            </p>
            <Button onClick={() => setActiveTab('findRides')}>Find Rides Now</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {savedRoutes.map((route) => (
            <Card key={route.id}>
              <CardContent className="space-y-4 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold">{route.name}</h3>
                  <Badge variant="secondary">{route.matches ?? 0} active</Badge>
                </div>
                <div className="space-y-1.5 text-sm text-muted-foreground">
                  <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-teal" />
                    {route.pickup}
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-primary" />
                    {route.dropoff}
                  </p>
                </div>
                <Button size="sm" className="w-full" onClick={() => handleSearchRoute(route)}>
                  <Search className="mr-1.5 h-4 w-4" />
                  Search Rides
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default SavedRoutes;
