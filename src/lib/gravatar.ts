const avatarSize = 64;
const hexRadix = 16;
const byteHexDigits = 2;

const hashEmail = async (email: string): Promise<string> => {
    const bytes = new TextEncoder().encode(email.trim().toLowerCase());
    const digest = await crypto.subtle.digest("SHA-256", bytes);

    return Array.from(new Uint8Array(digest), (byte) => byte.toString(hexRadix).padStart(byteHexDigits, "0")).join("");
};

const getGravatarUrl = async (email: string): Promise<string> =>
    `https://gravatar.com/avatar/${await hashEmail(email)}?d=404&s=${String(avatarSize)}`;

export { getGravatarUrl };
