
export interface AppConfig {
  authServerUrl: string;
  realm: string;
  resource: string;
}
export const globalConfigUrl = "/config/keycloak-config.json";