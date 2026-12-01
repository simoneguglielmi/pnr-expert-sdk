import 'dotenv/config';
import { describe, it, expect, beforeAll } from 'vitest';
import { PnrClient } from '../src/client.js';
import type { PnrResponse } from '../src/types.js';

describe('PNR Expert SDK Integration Tests', () => {
  let apiKey: string | undefined;
  let client: PnrClient;
  const errorMessage =
    'API_KEY environment variable is required for integration tests. Please create a .env file with API_KEY=your-api-key';

  beforeAll(() => {
    // Check for API_KEY environment variable
    apiKey = process.env.API_KEY;

    if (!apiKey) {
      throw new Error(errorMessage);
    }

    // Initialize the client with the API key
    client = new PnrClient({ token: apiKey });
  });

  it('should fetch PNR and return valid response', async () => {
    const pnrString = `1 FR 8317 Y 11JUL 6 MXPSTN HK1 1540 1645 /DCFR /E
2 FR  330 Y 11JUL 6 STNGLA HK1 1935 2110 /DCFR /E
3 U2  411 Y 19JUL 7 GLASTN HK1 1555 1715 /DCU2 /E
4 FR 8719 Y 19JUL 7 STNMXP HK1 2015 2310 /DCFR /E`;

    const response: PnrResponse = await client.fetchPnr(pnrString);

    console.dir(response.data, { depth: null });

    expect(response).toBeDefined();
    expect(typeof response.success).toBe('boolean');
    expect(response.data).toBeDefined();
    expect(response.remaining).toBeDefined();
    expect(Array.isArray(response.data.passengers)).toBe(true);
    expect(Array.isArray(response.data.flights)).toBe(true);
  }, 60000);
});
