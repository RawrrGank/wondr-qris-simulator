// Path SNAP backend (di-mount di /snap, di luar API prefix). Harus cocok dengan be-api-express.
export const TOKEN_PATH = '/snap/v1.0/access-token/b2b'; // webhook.routes.js:17
export const NOTIFY_PATH = '/snap/v1.0/qr-mpm-payment-notify'; // webhook.routes.js:19 (path yang ditandatangani)
export const INQUIRY_PATH = '/snap/v1.0/qr/qr-mpm-query'; // qris-provider.js:15 (backend -> simulator)
// CPM (QR-16): backend -> simulator, sinkron. Harus cocok dengan be-api-express/src/lib/qris-provider.js:19-20.
export const CPM_PAYMENT_PATH = '/snap/v1.0/qr/qr-cpm-payment';
export const CPM_QUERY_PATH = '/snap/v1.0/qr/qr-cpm-query';

export const SNAP_STATUS_SUCCESS = '00';
export const SNAP_STATUS_PENDING = '03'; // CPM menunggu konfirmasi (payments.constants.js:8)
export const SNAP_STATUS_FAILED = '06'; // CPM gagal → backend FAILED (payments.constants.js:9)
