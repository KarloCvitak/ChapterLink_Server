import 'dotenv/config';

const secret = process.env['SECRET'];
if (
  !secret ||
  secret !== secret.trim() ||
  Buffer.byteLength(secret, 'utf8') < 32 ||
  secret === 'change_this_to_a_long_random_string'
) {
  throw new Error(
    'SECRET must be a unique random value of at least 32 bytes. Generate one with: openssl rand -base64 32'
  );
}

const config = {
  port: Number(process.env['PORT']) || 3000,
  secret,
  allowedOrigin: process.env['ALLOWED_ORIGIN'] ?? 'http://localhost:4200',
  pool: {
    host: process.env['DB_HOST'] ?? 'localhost',
    user: process.env['DB_USER'] ?? 'root',
    password: process.env['DB_PASSWORD'] ?? 'root',
    database: process.env['DB_NAME'] ?? 'chapterlink',
  },
} as const;

export default config;
