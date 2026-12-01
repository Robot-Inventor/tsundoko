import { httpStatus } from "./httpStatus";
import { tagClient } from "./tagClient";

type TagMutationFailure = "invalid" | "notFound" | "rateLimit" | "save";

type TagMutationResult = { failure: TagMutationFailure } | { ok: true };

const failureByStatus: Partial<Record<number, TagMutationFailure>> = {
    [httpStatus.badRequest]: "invalid",
    [httpStatus.notFound]: "notFound",
    [httpStatus.tooManyRequests]: "rateLimit"
};

interface TagUpdateInput {
    color: string | null;
    id: string;
    name: string;
}

const requestTagMutation = async (request: () => Promise<Response>): Promise<TagMutationResult> => {
    try {
        const response = await request();

        return response.ok
            ? {
                  ok: true
              }
            : {
                  failure: failureByStatus[response.status] ?? "save"
              };
    } catch {
        return {
            failure: "save"
        };
    }
};

const requestTagUpdate = ({ color, id, name }: TagUpdateInput): Promise<TagMutationResult> =>
    requestTagMutation(() =>
        tagClient.api.tags[":id"].$patch({
            json: {
                color,
                name
            },
            param: {
                id
            }
        })
    );

const requestTagDelete = (id: string): Promise<TagMutationResult> =>
    requestTagMutation(() =>
        tagClient.api.tags[":id"].$delete({
            param: {
                id
            }
        })
    );

export { type TagMutationFailure, type TagMutationResult, type TagUpdateInput, requestTagDelete, requestTagUpdate };
