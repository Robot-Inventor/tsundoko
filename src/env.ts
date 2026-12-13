import { type } from "arktype";

const envSchema = type({
    "+": "delete",
    BETTER_AUTH_SECRET: "string >= 32",
    BETTER_AUTH_URL: "string.url",
    DATABASE_URL: "string.url",
    "EMBEDDING_API_KEY?": "string",
    EMBEDDING_BASE_URL: 'string.url = "https://api.openai.com/v1"',
    EMBEDDING_MODEL: 'string = "text-embedding-3-small"',
    ENABLE_SIGNUP: "string.boolean.parse = 'false'"
});

// 空文字の環境変数は未設定として扱う。
const env = envSchema.assert(Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== "")));

export { env };
