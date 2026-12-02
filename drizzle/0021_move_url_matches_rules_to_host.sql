-- 「URLがドメインに一致する」だった既存ルールを、分割後の「ホスト名が一致する」へ移す。
UPDATE "tag_rules" SET "field" = 'host' WHERE "field" = 'url' AND "operator" = 'matches';
