import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

function ErrorAlert({ message, onRetry }) {
  return (
    <Alert variant="destructive" className="my-4 bg-destructive/5">
      <AlertTriangle className="h-4 w-4" />
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <AlertTitle className="text-xs font-semibold uppercase tracking-wider">
            Unable to Load Data
          </AlertTitle>
          <AlertDescription className="text-xs">
            {message || 'Unable to sync updates with server database pools.'}
          </AlertDescription>
        </div>
        {onRetry && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onRetry}
            className="shrink-0 border-destructive/30 text-destructive hover:bg-destructive/10"
          >
            <RotateCw className="mr-1.5 h-3.5 w-3.5" />
            Retry
          </Button>
        )}
      </div>
    </Alert>
  );
}

export default ErrorAlert;
