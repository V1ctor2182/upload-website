export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
}

export interface OAuthProvider {
  authorize(userId: string): string;
  handleCallback(code: string, state: string): Promise<OAuthTokens>;
  refreshToken(refreshToken: string): Promise<OAuthTokens>;
  fetchData(userId: string, sourceId: string): Promise<void>;
}

export type ProviderType = 'fitbit' | 'oura' | 'whoop' | 'googlefit';

export interface DataSource {
  id: string;
  userId: string;
  type: string;
  connectionMethod: string;
  connectionStatus: string;
  lastSyncAt?: Date;
  oauthAccessToken?: string;
  oauthRefreshToken?: string;
  oauthTokenExpiresAt?: Date;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}
