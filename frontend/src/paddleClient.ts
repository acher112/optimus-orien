/**
 * Lightweight Paddle.js v2 loader & checkout overlay launcher.
 * Loads https://cdn.paddle.com/paddle/v2/paddle.js only when a PADDLE_CLIENT_TOKEN
 * is configured; otherwise checkout smoothly falls back to Paddle's hosted URL.
 */

export interface PaddleEventPayload {
  name?: string;
  data?: {
    transaction_id?: string;
    status?: string;
    [key: string]: unknown;
  };
}

interface PaddleGlobal {
  Environment?: {
    set: (env: 'sandbox' | 'production') => void;
  };
  Initialize: (options: {
    token: string;
    eventCallback?: (event: PaddleEventPayload) => void;
  }) => void;
  Checkout: {
    open: (options: {
      transactionId: string;
      settings?: {
        displayMode?: 'overlay' | 'inline';
        theme?: 'light' | 'dark';
        locale?: string;
        successUrl?: string;
      };
    }) => void;
  };
}

declare global {
  interface Window {
    Paddle?: PaddleGlobal;
  }
}

let scriptPromise: Promise<PaddleGlobal | null> | null = null;
let initializedToken: string | null = null;
let activeEventCallback: ((event: PaddleEventPayload) => void) | null = null;

export function loadPaddleScript(): Promise<PaddleGlobal | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.Paddle) return Promise.resolve(window.Paddle);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-paddle-v2="true"]') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Paddle || null));
      existing.addEventListener('error', () => reject(new Error('Failed to load Paddle.js')));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdn.paddle.com/paddle/v2/paddle.js';
    script.async = true;
    script.dataset.paddleV2 = 'true';
    script.onload = () => resolve(window.Paddle || null);
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Failed to load Paddle checkout script'));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export async function openPaddleOverlayCheckout(options: {
  clientToken: string;
  transactionId: string;
  sandbox?: boolean;
  successUrl?: string;
  onCompleted?: (transactionId: string) => void;
  onClosed?: () => void;
}): Promise<boolean> {
  const { clientToken, transactionId, sandbox = true, successUrl, onCompleted, onClosed } = options;
  if (!clientToken || !transactionId) return false;

  const paddle = await loadPaddleScript();
  if (!paddle) return false;

  activeEventCallback = (event: PaddleEventPayload) => {
    if (event.name === 'checkout.completed') {
      const completedTxnId = String(event.data?.transaction_id || transactionId);
      onCompleted?.(completedTxnId);
    } else if (event.name === 'checkout.closed') {
      onClosed?.();
    }
  };

  if (initializedToken !== clientToken) {
    if (sandbox && paddle.Environment) {
      paddle.Environment.set('sandbox');
    }
    paddle.Initialize({
      token: clientToken,
      eventCallback: (evt) => activeEventCallback?.(evt),
    });
    initializedToken = clientToken;
  }

  const isLocalSuccessUrl = Boolean(
    successUrl && (/\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(successUrl))
  );

  paddle.Checkout.open({
    transactionId,
    settings: {
      displayMode: 'overlay',
      theme: 'light',
      ...(successUrl && !isLocalSuccessUrl ? { successUrl } : {}),
    },
  });
  return true;
}
