const expiryOptions = ["1", "7", "30", "90", "custom", "never"] as const;
const minimumExpiryDays = 1;
const maximumExpiryDays = 365;
const defaultExpiry: ExpiryOption = "90";

type ExpiryOption = (typeof expiryOptions)[number];

export { defaultExpiry, type ExpiryOption, expiryOptions, maximumExpiryDays, minimumExpiryDays };
