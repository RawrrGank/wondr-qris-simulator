// Path SNAP backend (di-mount di /snap, di luar API prefix). Harus cocok dengan be-api-express.
export const TOKEN_PATH = '/snap/v1.0/access-token/b2b'; // webhook.routes.js:17
export const NOTIFY_PATH = '/snap/v1.0/qr-mpm-payment-notify'; // webhook.routes.js:19 (path yang ditandatangani)
export const INQUIRY_PATH = '/snap/v1.0/qr/qr-mpm-query'; // qris-provider.js:15 (backend -> simulator)

export const SNAP_STATUS_SUCCESS = '00';
