import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

import { ApiError } from "./client";
import { queryKeys } from "./hooks";

/** The app's query cache, with the error handling every request shares. */
export function createQueryClient(): QueryClient {
  // A 403 usually means the session expired. Checking who's logged in again
  // sends the user to the login page, and back to where they were afterwards.
  const onError = (error: Error) => {
    if (error instanceof ApiError && error.status === 403) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.me });
    }
  };

  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        // Retry lost connections and server errors once, but not a 404 or 403.
        retry: (failures, error) =>
          failures < 1 && !(error instanceof ApiError && error.status < 500),
        refetchOnWindowFocus: false,
      },
    },
  });
  return queryClient;
}
