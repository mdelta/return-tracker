/** Opens external HTTP(S) URLs (carrier tracking pages) in the system browser or Custom Tab (ADR-0004). */
export interface ExternalLauncher {
  openUrl(url: string): Promise<void>;
}
