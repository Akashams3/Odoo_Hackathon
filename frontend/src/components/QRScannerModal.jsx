import React, { useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

export default function QRScannerModal({ onClose, onScanSuccess }) {
  const onScanSuccessRef = useRef(onScanSuccess);
  const isMounted = useRef(true);

  useEffect(() => {
    onScanSuccessRef.current = onScanSuccess;
  }, [onScanSuccess]);

  useEffect(() => {
    isMounted.current = true;
    let html5QrCode;

    const startScanner = async () => {
      try {
        html5QrCode = new Html5Qrcode("qr-reader");
        await html5QrCode.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText) => {
            // Success callback
            if (html5QrCode && html5QrCode.isScanning) {
              html5QrCode.stop().then(() => {
                if (onScanSuccessRef.current) {
                  onScanSuccessRef.current(decodedText);
                }
              }).catch(console.error);
            }
          },
          (errorMessage) => {
            // Ignore normal scan errors
          }
        );
      } catch (err) {
        console.error("Failed to start QR scanner:", err);
      }
    };

    startScanner();

    return () => {
      isMounted.current = false;
      if (html5QrCode && html5QrCode.isScanning) {
        html5QrCode.stop().catch(console.error);
      }
    };
  }, []);

  return (
    <div className="modal-overlay" style={{ zIndex: 1200 }}>
      <div className="modal-content" style={{ maxWidth: '400px', padding: '20px', textAlign: 'center' }}>
        <div className="modal-header">
          <h3>Scan Table QR Code</h3>
          <button className="modal-close" onClick={() => {
            onClose();
          }}>×</button>
        </div>
        <div className="modal-body">
          <p style={{ marginBottom: '15px', color: 'var(--text-secondary)', fontSize: '14px' }}>
            Show the table QR code to the camera.
          </p>
          {/* Container for the UI-less scanner */}
          <div id="qr-reader" style={{ width: '100%', minHeight: '300px', background: '#000', borderRadius: '8px', overflow: 'hidden' }}></div>
        </div>
      </div>
    </div>
  );
}
