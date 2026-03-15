import 'dotenv/config';

const secret = process.env['SECRET'];
if (!secret) {
  if (process.env['NODE_ENV'] === 'production') {
    throw new Error('SECRET environment variable is required in production. Set it in your .env file.');
  }
  console.warn('[WARNING] SECRET env var not set — using insecure default. Set SECRET in your .env file before deploying.');
}

const config = {
  port: Number(process.env['PORT']) || 3000,
  secret: secret ?? 'supersecretkey',
  allowedOrigin: process.env['ALLOWED_ORIGIN'] ?? 'http://localhost:4200',
  pool: {
    host: process.env['DB_HOST'] ?? 'localhost',
    user: process.env['DB_USER'] ?? 'root',
    password: process.env['DB_PASSWORD'] ?? 'root',
    database: process.env['DB_NAME'] ?? 'chapterlink',
  },
} as const;

export default config;
