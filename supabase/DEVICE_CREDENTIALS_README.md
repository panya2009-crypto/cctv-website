# Admin-only device credentials

- Separate table, encrypted fields (AES-GCM), no direct anon/authenticated access.
- Edge Function checks Admin email and a verified OTP from the past 30 minutes.
- Credentials never enter the warranties table, customer lookup RPC, or warranty PDF.

## Required Supabase Secrets
Set:
- SUPABASE_URL (normally provided to Edge Functions)
- SUPABASE_SERVICE_ROLE_KEY (normally provided to Edge Functions)
- ADMIN_EMAIL (same Admin email used for OTP)
- DEVICE_CREDENTIALS_ENCRYPTION_KEY (generate 32 random bytes; encode as 64 hexadecimal characters)

Example key generation locally (do not paste the key into GitHub):
```bash
openssl rand -hex 32
```

## Deploy
1. Run admin_device_credentials_setup.sql in Supabase SQL Editor.
2. Set DEVICE_CREDENTIALS_ENCRYPTION_KEY in Supabase Edge Function Secrets.
3. Deploy function admin-device-credentials.
4. Review and deploy the staged Admin Warranty HTML update.

Back up and verify database before applying. The SQL creates a separate table and does not modify warranties.
