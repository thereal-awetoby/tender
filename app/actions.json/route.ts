import { actionJson, actionOptions } from '@/lib/actions';
import { BASE_PATH } from '@/lib/config';

/** Tells Blink clients that /pay/<id> links have a Solana Action behind them. */
export function GET() {
  return actionJson({
    rules: [
      { pathPattern: `${BASE_PATH}/pay/*`, apiPath: `${BASE_PATH}/api/actions/pay/*` },
      { pathPattern: `${BASE_PATH}/api/actions/**`, apiPath: `${BASE_PATH}/api/actions/**` },
    ],
  });
}

export const OPTIONS = actionOptions;
