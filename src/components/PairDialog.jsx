import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Copy, Check, Loader2, ExternalLink, WifiOff, Smartphone } from 'lucide-react';

function legacyCopy(text) {
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export default function PairDialog({ room, wsStatus, onClose }) {
  const [qr, setQr] = useState('');
  const [qrFailed, setQrFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  const pairUrl = room ? `${window.location.origin}/control?room=${room}` : '';
  const isLocalhost =
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1', '::1'].indexOf(window.location.hostname) !== -1;

  useEffect(() => {
    let cancelled = false;
    if (!pairUrl) {
      setQr('');
      return undefined;
    }
    setQrFailed(false);
    QRCode.toDataURL(pairUrl, {
      width: 440,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#123c30', light: '#fbf7ef' },
    })
      .then((url) => {
        if (!cancelled) setQr(url);
      })
      .catch(() => {
        if (!cancelled) setQrFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [pairUrl]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copyLink() {
    if (!pairUrl) return;
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(pairUrl);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) ok = legacyCopy(pairUrl);
    setCopied(ok);
  }

  const waiting = !room || wsStatus !== 'online';

  return (
    <div
      className="overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="pair-dialog" role="dialog" aria-modal="true" aria-labelledby="pair-title">
        <button type="button" className="icon-btn pair-close" onClick={onClose} aria-label="Close">
          <X size={22} />
        </button>

        <div className="pair-head">
          <span className="eyebrow dark">Remote control</span>
          <h2 id="pair-title">Control from another device</h2>
          <p>Use your phone or computer as a remote for this display. Pick surahs, pause, and change the volume.</p>
        </div>

        {waiting ? (
          <div className="pair-waiting">
            {wsStatus === 'offline' ? (
              <>
                <WifiOff size={32} />
                <h3>The display is offline</h3>
                <p>DisplayHub is trying to reconnect. The pairing code will appear here as soon as it is back online.</p>
              </>
            ) : (
              <>
                <Loader2 className="spin" size={32} />
                <h3>Getting your pairing code…</h3>
                <p>This takes a moment.</p>
              </>
            )}
          </div>
        ) : (
          <div className="pair-grid">
            <div className="pair-qr-wrap">
              <div className="pair-qr">
                {qr ? (
                  <img src={qr} alt={`QR code to open the control panel for room ${room}`} width="220" height="220" />
                ) : qrFailed ? (
                  <div className="qr-fallback">
                    <Smartphone size={34} />
                    <span>Scan is not available. Use the link or code instead.</span>
                  </div>
                ) : (
                  <div className="qr-fallback">
                    <Loader2 className="spin" size={26} />
                    <span>Making QR code…</span>
                  </div>
                )}
              </div>
              <span className="pair-qr-caption">Scan with your phone camera</span>
            </div>

            <div className="pair-steps">
              <div className="pair-step">
                <span className="step-num">1</span>
                <div className="step-body">
                  <h3>Open the control panel</h3>
                  <p>Scan the QR code, or open this address on a device connected to the same network:</p>
                  <div className="pair-url-row">
                    <code>{pairUrl}</code>
                    <button type="button" className="copy-btn" onClick={copyLink} aria-label="Copy control panel link">
                      {copied ? <Check size={17} /> : <Copy size={17} />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  {isLocalhost && (
                    <p className="pair-tip">
                      You are on localhost, so another device cannot open this address. Use this computer&apos;s
                      network address instead of localhost.
                    </p>
                  )}
                </div>
              </div>

              <div className="pair-step">
                <span className="step-num">2</span>
                <div className="step-body">
                  <h3>Or enter the pairing code</h3>
                  <p>
                    Go to <code>/control</code> and type:
                  </p>
                  <div className="pair-code" aria-label={`Pairing code ${room.split('').join(' ')}`}>
                    {room.split('').map((char, index) => (
                      <span key={`${char}-${index}`}>{char}</span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="pair-foot">
          <p>Keep this display open. You can pair more than one device, and the code stays the same after a reload.</p>
          {pairUrl && !waiting && (
            <a className="btn btn-primary pair-open" href={pairUrl} target="_blank" rel="noreferrer">
              <ExternalLink size={17} />
              Open control panel
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
