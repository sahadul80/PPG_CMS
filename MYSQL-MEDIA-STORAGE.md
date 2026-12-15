# MySQL-backed CMS media storage

New CMS uploads no longer require AWS or an S3-compatible service. The upload API stores media metadata in `media_items` and the binary bytes in `media_blobs.blob_data` (`LONGBLOB`). Keeping the bytes in a separate table prevents content-list queries from loading image data.

## Apply the migration

The core migration `0002_mysql_blob_media` creates the `media_blobs` table. Apply it with the normal database seed/migration command:

```bash
npm run db:seed
```

The migration is additive and does not remove existing `media_items` rows.

## Upload and delivery

- Admin/editor image uploads are stored in MySQL and returned as `/api/media/{id}` URLs.
- Uploaded images are public; uploaded PDF documents are private by default unless the API explicitly marks them public.
- Applicant resumes are stored as private MySQL media and accessed through the recruitment workflow.
- Media retrieval checks the active site and enforces public/private access before returning the blob.
- The current upload limit is 4 MB per file. Keep MySQL `max_allowed_packet` above the upload limit, include `media_blobs` in backups, and monitor database size.

## Existing external media

The migration does not copy files from an old private S3/object-storage bucket because that requires access to the external objects. Existing public HTTPS assets remain usable while their URLs work. Any old private media whose bytes are not already in MySQL must be re-uploaded through the CMS Media field; new uploads do not need AWS keys.
