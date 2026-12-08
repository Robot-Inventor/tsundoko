import { type } from "arktype";
import { validator } from "hono/validator";

const bookmarkId = type("string.uuid");

const bookmarkIdParam = validator("param", (value): { id: string } => {
    const id = value["id"]?.trim() ?? "";

    return {
        id: bookmarkId(id) instanceof type.errors ? "" : id
    };
});

export { bookmarkIdParam };
