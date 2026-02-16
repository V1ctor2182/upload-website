import { TerraClient, TerraError } from 'terra-api';
import crypto from 'crypto';
import pool from '../config/database';
import dotenv from 'dotenv';

dotenv.config();

// Initialize Terra client (lazy initialization to handle missing env vars gracefully)
let terraClient: TerraClient | null = null;

function getTerraClient(): TerraClient {
  if (!terraClient) {
    if (!process.env.TERRA_API_KEY || !process.env.TERRA_DEV_ID) {
      throw new Error('Terra API credentials not configured. Set TERRA_API_KEY and TERRA_DEV_ID.');
    }
    terraClient = new TerraClient({
      apiKey: process.env.TERRA_API_KEY,
      devId: process.env.TERRA_DEV_ID,
    });
  }
  return terraClient;
}

// Map Terra provider names to our data_sources.type enum values
const PROVIDER_MAP: Record<string, string> = {
  'GARMIN': 'garmin',
  'FITBIT': 'fitbit',
  'OURA': 'oura',
  'WITHINGS': 'polar',  // Map Withings to polar (no withings type in schema)
  'GOOGLE': 'googlefit',
  'WHOOP': 'whoop',
  'POLAR': 'polar',
  'SUUNTO': 'suunto',
  'SAMSUNG': 'samsung',
  'XIAOMI': 'xiaomi',
};

// Terra providers available for custom UI authentication (resource name → frontend device ID)
export const TERRA_PROVIDERS: Record<string, string> = {
  'GARMIN': 'garmin',
  'POLAR': 'polar',
  'WITHINGS': 'withings',
  'SUUNTO': 'suunto',
  'SAMSUNG': 'samsung',
  'XIAOMI': 'xiaomi',
};

/**
 * @deprecated Use generateAuthUrl() for per-provider custom UI flow instead.
 * Generate a Terra widget session URL for user connection
 * @param userId - Our internal user ID (will be passed as reference_id)
 * @returns Widget URL for user to connect their wearable
 */
export async function generateWidgetSession(userId: string): Promise<string> {
  const client = getTerraClient();
  const frontendUrl = process.env.CORS_ORIGIN || 'http://localhost:3000';

  console.log('[Terra] Generating widget session for user:', userId);
  console.log('[Terra] Success redirect URL:', `${frontendUrl}/devices?connected=terra&status=success`);

  try {
    const response = await client.authentication.generatewidgetsession({
      reference_id: userId,
      auth_success_redirect_url: `${frontendUrl}/devices?connected=terra&status=success`,
      auth_failure_redirect_url: `${frontendUrl}/devices?connected=terra&status=error`,
    });

    console.log('[Terra] Widget session response:', JSON.stringify(response, null, 2));

    // The response includes the widget URL directly
    const url = (response as any).url || (response as any).data?.url;
    if (!url) {
      console.error('[Terra] No URL in response. Full response:', response);
      throw new Error('Failed to get widget URL from Terra response');
    }

    console.log('[Terra] Widget URL generated successfully');
    return url;
  } catch (error: unknown) {
    if (error instanceof TerraError) {
      console.error('[Terra] API Error:', error.statusCode, error.message);
      console.error('[Terra] Error body:', JSON.stringify(error.body, null, 2));
    } else if (error instanceof Error) {
      console.error('[Terra] Error:', error.message);
    } else {
      console.error('[Terra] Unknown error:', error);
    }
    throw error;
  }
}

/**
 * Generate a direct OAuth URL for a specific Terra provider (custom UI flow).
 * Uses Terra's authenticateUser endpoint instead of the widget.
 * @param userId - Our internal user ID (passed as reference_id)
 * @param terraProvider - Terra resource name (e.g., 'GARMIN', 'POLAR')
 * @returns Direct OAuth URL for the provider
 */
export async function generateAuthUrl(userId: string, terraProvider: string): Promise<string> {
  if (!process.env.TERRA_API_KEY || !process.env.TERRA_DEV_ID) {
    throw new Error('Terra API credentials not configured. Set TERRA_API_KEY and TERRA_DEV_ID.');
  }

  const provider = terraProvider.toUpperCase();
  const deviceId = TERRA_PROVIDERS[provider];
  if (!deviceId) {
    throw new Error(`Unsupported Terra provider: ${terraProvider}`);
  }

  const frontendUrl = process.env.CORS_ORIGIN || 'http://localhost:3000';

  console.log(`[Terra] Generating auth URL for provider ${provider}, user: ${userId}`);

  const response = await fetch(
    `https://api.tryterra.co/v2/auth/authenticateUser?resource=${provider}`,
    {
      method: 'POST',
      headers: {
        'dev-id': process.env.TERRA_DEV_ID,
        'x-api-key': process.env.TERRA_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reference_id: userId,
        auth_success_redirect_url: `${frontendUrl}/devices?connected=${deviceId}&status=success`,
        auth_failure_redirect_url: `${frontendUrl}/devices?connected=${deviceId}&status=error`,
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[Terra] authenticateUser failed (${response.status}):`, errorText);
    throw new Error(`Terra authentication service unavailable (${response.status})`);
  }

  const data = await response.json() as { auth_url?: string; status?: string };
  const authUrl = data.auth_url;

  if (!authUrl) {
    console.error('[Terra] No auth_url in response:', data);
    throw new Error('Failed to get authentication URL from Terra');
  }

  console.log(`[Terra] Auth URL generated for ${provider}`);
  return authUrl;
}

/**
 * Verify Terra webhook signature
 * Format: t=timestamp,v1=signature
 * @param payload - Raw request body as string
 * @param signature - terra-signature header value
 * @returns true if signature is valid
 */
export function verifyWebhookSignature(payload: string, signature: string): boolean {
  if (!process.env.TERRA_SIGNING_SECRET) {
    console.error('TERRA_SIGNING_SECRET not configured');
    return false;
  }

  // Parse signature header: t=timestamp,v1=signature
  const parts = signature.split(',');
  const timestampPart = parts.find(p => p.startsWith('t='));
  const sigPart = parts.find(p => p.startsWith('v1='));

  if (!timestampPart || !sigPart) {
    console.error('Invalid Terra signature format');
    return false;
  }

  const timestamp = timestampPart.split('=')[1];
  const sig = sigPart.split('=')[1];

  if (!timestamp || !sig) {
    return false;
  }

  // Check timestamp freshness (5 minute window to prevent replay attacks)
  const age = Math.abs(Date.now() / 1000 - parseInt(timestamp, 10));
  if (age > 300) {
    console.error('Terra webhook timestamp too old:', age, 'seconds');
    return false;
  }

  // Compute expected signature: HMAC-SHA256(timestamp + '.' + payload)
  const signedPayload = `${timestamp}.${payload}`;
  const expected = crypto
    .createHmac('sha256', process.env.TERRA_SIGNING_SECRET)
    .update(signedPayload)
    .digest('hex');

  // Use timing-safe comparison
  try {
    return crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    // If lengths don't match, timingSafeEqual throws
    return false;
  }
}

/**
 * Check if a webhook has already been processed (idempotency)
 * @param payloadHash - SHA256 hash of the webhook payload
 */
export async function isWebhookProcessed(payloadHash: string): Promise<boolean> {
  const result = await pool.query(
    'SELECT id FROM terra_webhook_events WHERE payload_hash = $1',
    [payloadHash]
  );
  return result.rows.length > 0;
}

/**
 * Record a processed webhook event
 */
export async function recordWebhookEvent(
  eventType: string,
  terraUserId: string | null,
  payloadHash: string
): Promise<void> {
  await pool.query(
    `INSERT INTO terra_webhook_events (event_type, terra_user_id, payload_hash)
     VALUES ($1, $2, $3)
     ON CONFLICT (payload_hash) DO NOTHING`,
    [eventType, terraUserId, payloadHash]
  );
}

/**
 * Create or update user mapping when user connects via Terra widget
 * @param userId - Our internal user ID (from reference_id)
 * @param terraUserId - Terra's user ID
 * @param terraProvider - Provider name from Terra (e.g., 'GARMIN', 'FITBIT')
 * @returns data_source ID
 */
export async function createUserMapping(
  userId: string,
  terraUserId: string,
  terraProvider: string
): Promise<string> {
  // Map Terra provider name to our type enum
  const ourType = PROVIDER_MAP[terraProvider.toUpperCase()] || terraProvider.toLowerCase();

  // Create or update data_source entry
  const dsResult = await pool.query(
    `INSERT INTO data_sources (user_id, type, connection_method, connection_status)
     VALUES ($1, $2, 'terra', 'connected')
     ON CONFLICT (user_id, type) DO UPDATE SET
       connection_method = 'terra',
       connection_status = 'connected',
       updated_at = NOW()
     RETURNING id`,
    [userId, ourType]
  );
  const dataSourceId = dsResult.rows[0].id;

  // Create or update terra mapping
  await pool.query(
    `INSERT INTO terra_user_mappings (user_id, terra_user_id, terra_provider, data_source_id)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, terra_provider) DO UPDATE SET
       terra_user_id = $2,
       data_source_id = $4,
       updated_at = NOW()`,
    [userId, terraUserId, terraProvider, dataSourceId]
  );

  console.log(`Created Terra mapping: user=${userId}, terraUser=${terraUserId}, provider=${terraProvider}`);
  return dataSourceId;
}

/**
 * Lookup our internal user from Terra's user_id
 */
export async function getUserFromTerraId(
  terraUserId: string
): Promise<{ userId: string; dataSourceId: string } | null> {
  const result = await pool.query(
    `SELECT user_id, data_source_id FROM terra_user_mappings WHERE terra_user_id = $1`,
    [terraUserId]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return {
    userId: result.rows[0].user_id,
    dataSourceId: result.rows[0].data_source_id,
  };
}

/**
 * Mark a Terra connection as disconnected (called on deauth webhook)
 */
export async function handleDeauth(terraUserId: string): Promise<void> {
  await pool.query(
    `UPDATE data_sources ds
     SET connection_status = 'disconnected', updated_at = NOW()
     FROM terra_user_mappings tm
     WHERE tm.data_source_id = ds.id AND tm.terra_user_id = $1`,
    [terraUserId]
  );

  console.log(`Deauthorized Terra user: ${terraUserId}`);
}

/**
 * Fetch historical data via Terra REST API (initial backfill after connection)
 * This avoids cold-start data gaps by pulling last 30 days of data
 */
export async function fetchHistoricalData(
  terraUserId: string,
  dataSourceId: string
): Promise<void> {
  const client = getTerraClient();

  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - 30);  // Last 30 days

  const startDateStr = startDate.toISOString().split('T')[0];
  const endDateStr = endDate.toISOString().split('T')[0];

  console.log(`Fetching historical data for Terra user ${terraUserId} from ${startDateStr} to ${endDateStr}`);

  try {
    // Fetch activity, sleep, and body data in parallel
    const [activityResponse, sleepResponse, bodyResponse] = await Promise.all([
      client.activity.fetch({
        user_id: terraUserId,
        start_date: startDateStr,
        end_date: endDateStr,
        to_webhook: false,
      }).catch((err: unknown) => {
        console.error('Error fetching activity:', err instanceof Error ? err.message : err);
        return null;
      }),
      client.sleep.fetch({
        user_id: terraUserId,
        start_date: startDateStr,
        end_date: endDateStr,
        to_webhook: false,
      }).catch((err: unknown) => {
        console.error('Error fetching sleep:', err instanceof Error ? err.message : err);
        return null;
      }),
      client.body.fetch({
        user_id: terraUserId,
        start_date: startDateStr,
        end_date: endDateStr,
        to_webhook: false,
      }).catch((err: unknown) => {
        console.error('Error fetching body:', err instanceof Error ? err.message : err);
        return null;
      }),
    ]);

    // Import the terra mapper to process the data
    const terraMapper = await import('../providers/terra');

    // Log what we received for debugging
    console.log('[Terra Historical] Activity response:', activityResponse ? 'received' : 'null');
    console.log('[Terra Historical] Sleep response:', sleepResponse ? 'received' : 'null');
    console.log('[Terra Historical] Body response:', bodyResponse ? 'received' : 'null');

    // Process activity data
    if (activityResponse) {
      const activityData = (activityResponse as any).data || (activityResponse as any);
      const records = activityData?.data || [];
      console.log(`[Terra Historical] Activity records: ${records.length}`);
      if (records.length > 0) {
        await terraMapper.processActivityData(records, dataSourceId);
      }
    }

    // Process sleep data
    if (sleepResponse) {
      const sleepData = (sleepResponse as any).data || (sleepResponse as any);
      const records = sleepData?.data || [];
      console.log(`[Terra Historical] Sleep records: ${records.length}`);
      if (records.length > 0) {
        await terraMapper.processSleepData(records, dataSourceId);
      }
    }

    // Process body data
    if (bodyResponse) {
      const bodyData = (bodyResponse as any).data || (bodyResponse as any);
      const records = bodyData?.data || [];
      console.log(`[Terra Historical] Body records: ${records.length}`);
      if (records.length > 0) {
        await terraMapper.processBodyData(records, dataSourceId);
      }
    }

    // Update last_sync_at
    await pool.query(
      'UPDATE data_sources SET last_sync_at = NOW() WHERE id = $1',
      [dataSourceId]
    );

    console.log(`Historical data fetch complete for Terra user ${terraUserId}`);
  } catch (error) {
    console.error('Error fetching historical Terra data:', error);
  }
}
