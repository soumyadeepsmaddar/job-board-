import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from './api.js';

// GET a URL, ignore stale responses, and allow a reload after changes.
export default function useFetch(url) {
  const [state, setState] = useState({ url: null, data: null, error: '' });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api.get(url, { signal: controller.signal })
      .then((r) => setState({ url, data: r.data, error: '' }))
      .catch((e) => { if (!controller.signal.aborted) setState({ url, data: null, error: errorMessage(e) }); });
    return () => controller.abort();
  }, [url, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = state.url === url;
  return { data: current ? state.data : null, error: current ? state.error : '', loading: !current, reload };
}
