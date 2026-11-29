import "server-only";
import { TM_BASE_URLS } from "@glade/shared";
import { createTmClient } from "@glade/tm-client";

let client: ReturnType<typeof createTmClient> | undefined;

/** Public (unauthenticated) True Markets reads: prices, history, catalog. Always production market data. One per process. */
export function tmPublic() {
  return (client ??= createTmClient({ restBase: TM_BASE_URLS.prod.rest }));
}
