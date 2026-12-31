import { z } from 'zod';

export const apiEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:3001'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECURE: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === 'true')
    .default(false),
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  LOCAL_UPLOAD_DIR: z.string().default('uploads'),
  PUBLIC_API_BASE_URL: z.string().default('http://localhost:4000'),
  S3_BUCKET: z.string().optional().default(''),
  S3_REGION: z.string().default('eu-north-1'),
  S3_ENDPOINT: z.string().optional().default(''),
  S3_ACCESS_KEY_ID: z.string().optional().default(''),
  S3_SECRET_ACCESS_KEY: z.string().optional().default(''),
  S3_PUBLIC_BASE_URL: z.string().optional().default(''),
  // Swagger docs (disabled by default in production; set SWAGGER_ENABLED=true explicitly to override)
  SWAGGER_ENABLED: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined;
      return v === true || v === 'true';
    }),
  // Public coupons allowlist for storefront /offers
  STOREFRONT_COUPONS: z.string().optional().default(''),
  // OTP HMAC secret (defaults to JWT_SECRET in code if unset)
  OTP_HMAC_SECRET: z.string().optional().default(''),
  // SMS Provider Config (server-side only)
  SMS_PROVIDER: z.enum(['mock', 'msg91', '2factor', 'twilio']).default('mock'),
  SMS_API_KEY: z.string().optional().default(''),
  SMS_SENDER_ID: z.string().optional().default(''),
  SMS_LOGIN_TEMPLATE_ID: z.string().optional().default(''),
  SMS_SIGNUP_TEMPLATE_ID: z.string().optional().default(''),
  SMS_RESET_TEMPLATE_ID: z.string().optional().default(''),
  SMS_TWILIO_ACCOUNT_SID: z.string().optional().default(''),
  SMS_TWILIO_AUTH_TOKEN: z.string().optional().default(''),
  SMS_TWILIO_FROM: z.string().optional().default(''),
  // Email Provider Config (server-side only)
  EMAIL_PROVIDER: z.enum(['mock', 'smtp', 'resend']).default('mock'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().optional().default(587),
  SMTP_SECURE: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === 'true')
    .default(false),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASSWORD: z.string().optional().default(''),
  RESEND_API_KEY: z.string().optional().default(''),
  EMAIL_FROM: z.string().optional().default(''),
  EMAIL_FROM_NAME: z.string().optional().default('Swipto'),
  EMAIL_FROM_ADDRESS: z.string().optional().default(''),
  ENABLE_EMAIL_OTP: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === 'true')
    .default(true),
  EMAIL_OTP_EXPIRY_MINUTES: z.coerce.number().int().min(1).max(15).default(5),
  // Geocoding & Maps Config (server-side only; interchangeable providers)
  GEOCODING_PROVIDER: z.enum(['geoapify', 'photon', 'nominatim', 'none']).default('geoapify'),
  GEOAPIFY_API_KEY: z.string().optional().default(''),
  PHOTON_BASE_URL: z.string().optional().default(''),
  NOMINATIM_BASE_URL: z.string().optional().default(''),
});

export type ApiEnvConfig = z.infer<typeof apiEnvSchema>;

export function parseApiEnv(env: Record<string, string | undefined>): ApiEnvConfig {
  const parsed = apiEnvSchema
    .superRefine((data, ctx) => {
      if (data.STORAGE_DRIVER === 's3') {
        if (!data.S3_BUCKET?.trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['S3_BUCKET'],
            message: 'S3_BUCKET is required when STORAGE_DRIVER=s3',
          });
        }
        if (!data.S3_REGION?.trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['S3_REGION'],
            message: 'S3_REGION is required when STORAGE_DRIVER=s3',
          });
        }
      }
      const hasKey = Boolean(data.S3_ACCESS_KEY_ID?.trim());
      const hasSecret = Boolean(data.S3_SECRET_ACCESS_KEY?.trim());
      if (hasKey !== hasSecret) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [hasKey ? 'S3_SECRET_ACCESS_KEY' : 'S3_ACCESS_KEY_ID'],
          message:
            'Both S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY must be provided together, or both omitted to use IAM role credentials',
        });
      }
      if (data.NODE_ENV === 'production') {
        const otpSecret = (data.OTP_HMAC_SECRET || '').trim();
        if (otpSecret.length < 16) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['OTP_HMAC_SECRET'],
            message: 'OTP_HMAC_SECRET must be at least 16 characters in production',
          });
        } else if (otpSecret === data.JWT_SECRET) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['OTP_HMAC_SECRET'],
            message: 'OTP_HMAC_SECRET must be distinct from JWT_SECRET in production',
          });
        }
      }
    })
    .safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid API environment configuration: ${details}`);
  }
  return parsed.data;
}

export const webEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z.string().url().default('http://localhost:4000/api/v1'),
  NEXT_PUBLIC_SOCKET_URL: z.string().url().default('http://localhost:4000'),
  NEXT_PUBLIC_RAZORPAY_KEY_ID: z.string().optional().default(''),
});

export function parseWebEnv(env: Record<string, string | undefined>) {
  return webEnvSchema.parse(env);
}
