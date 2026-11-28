import { useEffect, useRef, useState } from 'react';

export type TradingViewWidgetStatus = 'loading' | 'error' | 'ready';

// TradingView's embed widgets mount by injecting a <script> tag with a JSON config as its text
// content into a container div -- React can't execute a <script> tag via JSX or
// dangerouslySetInnerHTML, so the DOM node has to be built imperatively. Shared by
// TradingViewChart and TradingViewTickerTape, which both follow this exact mount/cleanup shape.
//
// `script.onload` only confirms the outer bootstrap script executed, not that the (cross-origin,
// so unobservable from here) iframe finished rendering -- that's the best readiness signal these
// widgets expose short of polling their internal state, and it's enough to distinguish "blocked
// by an ad blocker / offline" (onerror) from "loading" from "probably fine".
export function useTradingViewWidget<T extends object>(scriptSrc: string, config: T) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<TradingViewWidgetStatus>('loading');
  const [retryCount, setRetryCount] = useState(0);
  const configJson = JSON.stringify(config);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    setStatus('loading');
    let active = true;

    // Each mount builds its own wrapper (widget div + bootstrap script). On cleanup the wrapper is
    // detached as a unit rather than emptying the container: TradingView's async bootstrap looks up
    // its siblings via the script's parent when it finishes loading, and an emptied container left
    // the script parentless — "Cannot read properties of null (reading 'querySelector')" whenever a
    // mount was torn down mid-load (StrictMode's dev double-invoke, fast navigation, theme toggle).
    // Detached, the script still has its wrapper as parent and its late work is harmless.
    const wrapper = document.createElement('div');
    wrapper.className = 'tradingview-widget-container';
    wrapper.style.height = '100%';

    const widgetDiv = document.createElement('div');
    widgetDiv.className = 'tradingview-widget-container__widget';
    widgetDiv.style.height = '100%';
    wrapper.appendChild(widgetDiv);

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = scriptSrc;
    script.async = true;
    script.text = configJson;
    // A superseded mount's script can still finish loading; don't let it overwrite the live status.
    script.onload = () => active && setStatus('ready');
    script.onerror = () => active && setStatus('error');
    wrapper.appendChild(script);

    container.appendChild(wrapper);

    return () => {
      active = false;
      wrapper.remove();
    };
  }, [scriptSrc, configJson, retryCount]);

  const retry = () => setRetryCount((n) => n + 1);

  return { containerRef, status, retry };
}
