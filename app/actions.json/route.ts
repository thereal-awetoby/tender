import { actionJson, actionOptions } from '@/lib/actions';

/** Tells Blink clients that /pay/<id> links have a Solana Action behind them. */
export function GET() {
  return actionJson({
    rules: [
      { pathPattern: '/pay/*', apiPath: '/api/actions/pay/*' },
      { pathPattern: '/api/actions/**', apiPath: '/api/actions/**' },
    ],
  });
}

export const OPTIONS = actionOptions;
