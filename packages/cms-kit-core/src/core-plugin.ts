import { route, type CmsPlugin } from './plugin.js'
import { migrations } from './migrations.generated.js'
import * as login from './api/admin-login.js'
import * as session from './api/admin-session.js'
import * as users from './api/admin-users.js'
import * as upload from './api/admin-media-upload.js'
import * as mediaId from './api/media-id.js'
import * as mediaByKey from './api/media-by-key.js'
import * as typography from './api/admin-theme-typography.js'
import * as theme from './api/theme.js'
import * as dataProvider from './api/admin-data-provider.js'

/** Core routes: authentication, CMS users, media storage, theme typography. Always register first. */
export function corePlugin(): CmsPlugin {
  return {
    id: 'core',
    name: 'Core',
    version: '0.1.0',
    migrations,
    requiredColumns: {},
    api: [
      route('admin/login', login), route('admin/session', session), route('admin/users', users),
      route('admin/media/upload', upload), route('media/by-key/*key', mediaByKey), route('media/:id', mediaId),
      route('admin/theme/typography', typography), route('theme', theme), route('admin/data-provider', dataProvider),
    ],
  }
}
