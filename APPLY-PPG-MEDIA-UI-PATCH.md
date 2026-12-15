# Apply the PPG Media & UI Refinement Patch

1. Back up the current project folder.
2. Extract `PPG-Media-UI-Visibility-Contrast-Responsive-Patch.zip` into the project root, preserving folder paths and allowing changed files to be overwritten.
3. From the project root, run:

   ```bash
   npm run cms:audit
   npm run typecheck
   npm run build
   ```

4. Start the development server with `npm run dev` and verify a CMS-uploaded image in Media Library, Page Builder preview, homepage and an internal page.

The patch updates application code, media URL compatibility, styling and audit scripts. It does not alter or delete MySQL records and does not require AWS/S3 credentials. Existing database uploads remain in MySQL.

A successful static audit does not replace a full typecheck or production build; resolve any environment-specific build output before deployment.
