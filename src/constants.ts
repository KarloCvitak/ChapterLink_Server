/** Reading/library status IDs — must match the `statusi` table. */
export const STATUS = {
  READING: 1,
  READ: 2,
  WANT_TO_READ: 3,
  FAVORITED: 4,
} as const;

/** bcrypt work factor used for all password hashing throughout the app. */
export const BCRYPT_ROUNDS = 12;
