-- Міста більше не редагуються (проєкт лише у Львові), тож і права на це немає.
DELETE FROM "role_permissions" WHERE "permission" = 'cities:manage';
