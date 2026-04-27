# Security Specification - Food Safety App

## Data Invariants
1. A **User** profile must always have an email and a role.
2. Only the user with email `061albert@gmail.com` is considered the system owner (Global Admin) initially, or any user with `role: 'admin'`.
3. **Recipes** belong to a specific user and cannot be modified by others unless they have global write permissions.
4. **Permissions** are defined per module: dashboard, recipes, foods, maintenance, users, settings.
5. Permission levels are: `none`, `read`, `write`.

## The "Dirty Dozen" Payloads (Test Scenarios)

1. **Anonymous Write**: Attempt to create a user profile without being signed in. (PERMISSION_DENIED)
2. **Self-Promotion**: An authenticated user attempting to change their own role to 'admin'. (PERMISSION_DENIED)
3. **Ghost Permission**: An authenticated user attempting to update their permissions field directly. (PERMISSION_DENIED)
4. **Unverified Email Access**: An authenticated but unverified user attempting to write data. (PERMISSION_DENIED)
5. **ID Poisoning**: Creating a recipe with an ID larger than 128 characters or containing illegal characters. (PERMISSION_DENIED)
6. **Shadow Update**: Updating a food item with extra fields not defined in the schema (e.g., `isVerified: true`). (PERMISSION_DENIED)
7. **Resource Grabbing**: A user attempting to delete a recipe they do not own. (PERMISSION_DENIED)
8. **PII Leak**: A signed-in user attempting to read another user's private profile details. (PERMISSION_DENIED)
9. **Relational Bypass**: Creating a recipe referencing a non-existent `cooking_factor_id`. (PERMISSION_DENIED - via relational rules)
10. **Terminal State Break**: Attempting to update a "System" generated food item (source USDA/ISR) directly. (PERMISSION_DENIED - only imports or admins)
11. **Massive Payload**: Attempting to write a 2MB JSON object to a field. (PERMISSION_DENIED - size constraints)
12. **Query Scrape**: Attempting to list all users in the system without admin role. (PERMISSION_DENIED)

## Red Team Evaluation Strategy
- Ensure `hasOnly()` is used on all updates to prevent "Ghost Field" injections.
- Enforce `request.auth.token.email_verified == true`.
- Use `get()` to verify if the user has `write` permission for the specific module being modified.
