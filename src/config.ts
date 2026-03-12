import 'dotenv/config';

const config = {
  port: Number(process.env['PORT']) || 3000,
  secret: process.env['SECRET'] ?? 'supersecretkey',
  allowedOrigin: process.env['ALLOWED_ORIGIN'] ?? 'http://localhost:4200',
  pool: {
    host: process.env['DB_HOST'] ?? 'localhost',
    user: process.env['DB_USER'] ?? 'root',
    password: process.env['DB_PASSWORD'] ?? 'root',
    database: process.env['DB_NAME'] ?? 'chapterlink',
  },
} as const;

export default config;
